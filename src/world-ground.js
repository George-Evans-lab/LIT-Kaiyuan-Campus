import * as T from 'three'
import { roads, fields, lakes, campus, buildings, inPolygon } from './atlas.js'
import { northPoint, northAngle, southX, southZ } from './gates.js'
import { random, texture, tau, halfPi, lambert, patch } from './world-kit.js'

function grain(seed, tiles, grass) {
  const r = random(seed)
  return texture(
    512,
    512,
    (c) => {
      c.fillStyle = '#eeeeee'
      c.fillRect(0, 0, 512, 512)
      if (tiles) {
        c.fillStyle = '#999999'
        c.fillRect(0, 0, 512, 512)
        for (let x = 0; x < 512; x += 64)
          for (let y = 0; y < 512; y += 64) {
            c.fillStyle = 'hsl(35 16% ' + (89 + r() * 10) + '%)'
            c.fillRect(x + 1.5, y + 1.5, 62.5, 62.5)
          }
      }
      const pixels = c.getImageData(0, 0, 512, 512)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const amt = (r() - 0.5) * (tiles ? 17 : 48)
        for (let j = 0; j < 3; j++) pixels.data[i + j] += amt
      }
      c.putImageData(pixels, 0, 0)
      if (grass) {
        for (let i = 0; i < 5000; i++) {
          c.fillStyle = i % 2 ? 'rgba(75,95,52,.16)' : 'rgba(250,254,175,.22)'
          c.fillRect(r() * 512, r() * 512, r() * 2, 2 + r() * 6)
        }
      }
    },
    true,
  )
}

// Project the lamp pools already placed in the scenery onto a single metre-grid
// texture. Sample its mirror image along the view ray on wet ground and water.
function lampField(group) {
  const width = 1152,
    height = 1408
  const pixels = new Uint8Array(width * height)
  for (const mesh of group.getObjectsByProperty('isInstancedMesh', true)) {
    if (mesh.material.blending !== T.AdditiveBlending) continue
    const transforms = mesh.instanceMatrix.array
    for (let i = 0; i < mesh.count; i++) {
      const x = transforms[16 * i + 12] + 96,
        z = transforms[16 * i + 14]
      for (let u = Math.floor(x) - 7; u <= x + 7; u++) {
        for (let v = Math.floor(z) - 7; v <= z + 7; v++) {
          if (u < 0 || v < 0 || u >= width || v >= height) continue
          const radius = (u + 0.5 - x) ** 2 + (v + 0.5 - z) ** 2
          const glow = 0.72 * Math.exp(-radius * 0.62) + 0.28 * Math.exp(-radius * 0.092)
          const index = v * width + u
          pixels[index] = Math.max(pixels[index], Math.round(255 * glow))
        }
      }
    }
  }
  const map = new T.DataTexture(pixels, width, height, T.RedFormat)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

function reflectionUniforms({ group, callbacks }) {
  const data = new Uint8Array(128 * 128)
  const r = random(524)
  for (let i = 0; i < data.length; i++) data[i] = Math.floor(r() * 256)
  const noise = new T.DataTexture(data, 128, 128, T.RedFormat)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  const uniforms = {
    lampGrid: { value: null },
    surfaceNoise: { value: noise },
    phase: { value: 0 },
    damp: { value: 0 },
    dark: { value: 0 },
    lampPower: { value: 0 },
    detail: { value: 0 },
  }
  callbacks.push(({ time, night, wet, quality, hour = 12 }) => {
    uniforms.phase.value = time
    uniforms.damp.value = wet
    uniforms.dark.value = night
    uniforms.detail.value = quality
    const dusk = T.MathUtils.smoothstep(hour, 16.7, 18.5)
    uniforms.lampPower.value = Math.max(dusk * 0.52, night)
    // The scenery batches are complete by the first frame.
    if (!uniforms.lampGrid.value) uniforms.lampGrid.value = lampField(group)
  })
  return uniforms
}

const reflectionHeader = /* glsl */ `
  varying vec2 groundPosition;
  uniform float phase, damp, dark, lampPower, detail;
  uniform sampler2D lampGrid, surfaceNoise;
  float reflectedLamp(vec2 p, vec2 ripple, float height){
    vec2 ray = (p-cameraPosition.xz)/max(.35,cameraPosition.y);
    vec2 projected = p + ray*height;
    vec2 warped = projected + ripple*(1.0+min(length(ray),12.)*.55);
    return texture2D(lampGrid,(warped+vec2(96.,0.))/vec2(1152.,1408.)).r;
  }
`

const wetPavement = /* glsl */ `
  if(damp > .20){
    vec2 p=groundPosition;
    float blend = smoothstep(.2,.98,damp);
    vec2 view = p-cameraPosition.xz;
    float distanceXZ=length(view);
    float grazing = distanceXZ/(cameraPosition.y+distanceXZ+.01);
    float rough = texture2D(surfaceNoise,p*.0033).r*.63 + texture2D(surfaceNoise,p*.009).r*.37;
    float puddle = smoothstep(.61-.16*blend,.73-.16*blend,rough);
    float gloss = blend*(.15+.85*puddle);
    float fine = texture2D(surfaceNoise,p*.094+vec2(phase*.021,-phase*.029)).r;
    float ripple = 0.;
    if(detail>.5 && distanceXZ<26.){
      vec2 cell = p*1.8;
      float seed = texture2D(surfaceNoise,(floor(cell)+.5)/128.).r;
      vec2 offset = vec2(seed,fract(seed*23.13))*.4+.3;
      float age=fract(phase*1.25+seed*6.0);
      float radius=length(fract(cell)-offset);
      ripple=(1.-smoothstep(.003,.049,abs(radius-age*.31)))*(1.-age)*smoothstep(0.,.1,age);
      ripple*=1.-smoothstep(11.,26.,distanceXZ);
    }
    vec2 waves=vec2(fine-.5+ripple,rough-.5-ripple);
    vec3 sky=mix(vec3(.31,.44,.57),vec3(.031,.060,.126),dark);
    float shimmer=.81+.42*fine+.45*ripple;
    diffuseColor.rgb *= 1.-.33*gloss;
    totalEmissiveRadiance += sky * gloss*(.16+.51*grazing*grazing)*shimmer;
    totalEmissiveRadiance += vec3(.58,.73,.84)*ripple*gloss*(.24-.12*dark);
    if(lampPower>.01){
      float warmth=reflectedLamp(p,waves*.92,6.3);
      totalEmissiveRadiance += vec3(1.,.49,.14)*warmth*lampPower*blend*(.48+.81*puddle)*shimmer;
    }
  }
`

// Use whole depth units so adjacent layers stay ordered even when viewed from above.
function groundLayer(layer) {
  return {
    polygonOffset: true,
    polygonOffsetFactor: -layer * 0.2,
    polygonOffsetUnits: -layer,
  }
}

// Planar UVs keep paving joints and asphalt grain aligned at intersections.
function surface(kit, map, scale, layer, reflections) {
  const mat = lambert(map, groundLayer(layer))
  const uniforms = { ...reflections, powder: { value: 0 } }
  patch(
    mat,
    uniforms,
    'vec2 worldXZ=(instanceMatrix * vec4(position,1.0)).xz; vMapUv = worldXZ * ' +
      scale.toFixed(5) +
      ';' +
      (reflections ? 'groundPosition=worldXZ;' : ''),
    'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.88,.92), powder);' +
      (reflections ? 'diffuseColor.rgb *= 1.-damp*.41;' + wetPavement : ''),
    'uniform float powder;\n' + (reflections ? reflectionHeader : ''),
  )
  kit.callbacks.push(({ snow }) => {
    uniforms.powder.value = snow * (reflections ? 0.58 : 0.93)
  })
  return mat
}

function lakeWater({ group, box, callbacks }, reflections) {
  const map = texture(
    512,
    512,
    (c) => {
      const r = random(55)
      c.fillStyle = '#35818b'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 3000; i++) {
        c.fillStyle = i % 5 ? 'rgba(10,55,78,.10)' : 'rgba(218,244,238,.32)'
        c.fillRect(r() * 512, r() * 512, 3 + r() * 26, 0.4 + r() * 1.8)
      }
    },
    true,
  )
  const mat = lambert(map, { side: T.DoubleSide })
  mat.map.repeat.set(0.07, 0.07)
  patch(
    mat,
    reflections,
    'groundPosition=position.xz;',
    /* glsl */ `
      float wave = sin(vMapUv.x*17. + phase*1.45 + cos(vMapUv.y*16.))
                 * sin(vMapUv.y*81. - phase*2.8 + sin(vMapUv.x*43. + phase));
      float fresnel = 1.0 - abs(normalize(vViewPosition).y);
      diffuseColor.rgb += .115*pow(max(0.,wave),5.) + .02*wave;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.39,.66,.72),fresnel*fresnel*.55);
      if(lampPower>.01){
        vec2 distortion=vec2(wave,texture2D(surfaceNoise,groundPosition*.021+phase*.013).r-.5);
        float glimmer=reflectedLamp(groundPosition,distortion*2.6,6.3);
        float glow=reflectedLamp(groundPosition,distortion*3.1,12.5);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.32,.47,.68),dark);
        totalEmissiveRadiance += lampPower * (vec3(1.,.58,.22)*(glimmer*.85+glow*.35)
           + vec3(.022,.043,.091)*(.61+.42*wave)*fresnel);
      }
    `,
    reflectionHeader,
  )
  for (const lake of lakes) {
    const shape = new T.Shape(lake.points.map(([x, z]) => new T.Vector2(x, z)))
    const geo = new T.ShapeGeometry(shape).rotateX(halfPi)
    const water = new T.Mesh(geo, mat)
    water.position.y = -0.038
    water.receiveShadow = true
    group.add(water)
    lake.points.forEach(([x, z], i) => {
      const [x2, z2] = lake.points[(i + 1) % lake.points.length]
      const angle = Math.atan2(z - z2, x2 - x)
      box((x + x2) / 2, -0.175, (z + z2) / 2, Math.hypot(x - x2, z - z2) + 0.18, 0.34, 0.58, 0xb7b4a1, angle)
    })
  }
  callbacks.push(({ time }) => {
    mat.map.offset.set(0.021 * time, 0.007 * time)
  })
}

function athletics({ flat, box, post, put, white }) {
  const grass = lambert(
    texture(512, 1024, (c, w, h) => {
      c.fillStyle = '#a94d39'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#518551'
      c.fillRect(18, 18, w - 36, h - 36)
      c.strokeStyle = '#eee4cb'
      for (let i = 0; i < 8; i++) {
        c.beginPath()
        const inset = i * 8 + 4
        c.roundRect(inset, inset, w - inset * 2, h - inset * 2, 256)
        if (i === 0) {
          c.fillStyle = '#c35542'
          c.fill()
        }
        if (i === 7) {
          c.fillStyle = '#367b53'
          c.fill()
        }
        c.lineWidth = 1.5
        c.stroke()
      }
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#418a52' : '#509a54'
        c.fillRect(86, 212 + i * 37.5, 340, 37.5)
      }
      c.lineWidth = 3
      c.strokeRect(86, 212, 340, 600)
      c.strokeRect(142, 212, 228, 98)
      c.strokeRect(142, 714, 228, 98)
      c.strokeRect(194, 212, 124, 39)
      c.strokeRect(194, 773, 124, 39)
      c.fillStyle = '#fff9de'
      c.fillRect(86, 511, 340, 2)
      c.beginPath()
      c.arc(256, 512, 58, 0, tau)
      c.stroke()
    }),
  )
  const hoops = lambert(
    texture(256, 512, (c) => {
      c.fillStyle = '#476b74'
      c.fillRect(0, 0, 256, 512)
      c.fillStyle = '#b86851'
      c.fillRect(12, 18, 232, 476)
      c.lineWidth = 2
      c.strokeStyle = '#fcf3df'
      c.strokeRect(12, 18, 232, 476)
      c.fillStyle = '#ebe3d0'
      c.fillRect(12, 255, 232, 2)
      c.beginPath()
      c.arc(128, 256, 28, 0, tau)
      c.stroke()
      for (const dir of [1, -1]) {
        const end = dir === 1 ? 18 : 494
        c.fillStyle = '#498898'
        c.fillRect(86, end, 84, 86 * dir)
        c.strokeRect(86, end, 84, 86 * dir)
        c.beginPath()
        c.arc(128, end + 86 * dir, 29, 0, tau)
        c.stroke()
        c.beginPath()
        c.arc(128, end, 110, dir === 1 ? 0 : Math.PI, dir === 1 ? Math.PI : tau)
        c.stroke()
      }
    }),
  )
  const tennis = lambert(
    texture(128, 256, (c) => {
      c.fillStyle = '#528873'
      c.fillRect(0, 0, 128, 256)
      c.fillStyle = '#558bad'
      c.fillRect(14, 32, 100, 192)
      c.strokeStyle = 'white'
      c.lineWidth = 1.6
      c.strokeRect(14, 32, 100, 192)
      c.strokeRect(26, 32, 76, 192)
      c.strokeRect(26, 73, 76, 110)
      c.strokeRect(64, 73, 1, 110)
    }),
  )
  const rim = new T.TorusGeometry(0.23, 0.026, 4, 14).rotateX(halfPi)
  for (const { x, z, type, w, d } of fields) {
    if (type === 'track') {
      flat(x, -0.004, z, w, d, 0xffffff, 0, grass)
      for (const s of [-1, 1]) {
        const goal = z + s * d * 0.294
        for (const t of [-1, 1]) box(x + t * 3.65, 1.205, goal, 0.15, 2.41, 0.15, 0xfefefa)
        box(x, 2.42, goal, 7.44, 0.15, 0.15, 0xfefefa)
        for (let i = -1; i <= 1; i++) {
          const lightZ = z + i * d * 0.36
          post(x + s * (w * 0.5 + 0.85), 9.5, lightZ, 0.22, 19, 0xcacdd6)
          box(x + s * (w * 0.5 + 0.85), 19, lightZ, 0.45, 1.8, 5.5, 0xe7ebe6)
        }
      }
    } else if (type === 'basketball') {
      flat(x, -0.003, z, w, d, 0xffffff, 0, hoops)
      for (const s of [-1, 1]) {
        const hoop = z + s * (d * 0.5 - 2)
        post(x, 1.68, hoop + s * 1.6, 0.15, 3.36, 0x296365)
        box(x, 3.34, hoop + s, 0.12, 0.12, 1.22, 0x296365)
        box(x, 3.44, hoop + s * 0.3, 1.76, 1.05, 0.11, 0xe6e6db)
        put(rim, white, 0xd9471b, x, 3.05, hoop, 1, 1, 1)
      }
    } else {
      flat(x, -0.003, z, w, d, 0xffffff, 0, tennis)
      box(x, 0.49, z, w * 0.82, 0.96, 0.04, 0x37484d)
      box(x, 0.98, z, w * 0.82, 0.05, 0.06, 0xffffff)
    }
  }
}

export function ground(kit) {
  const { flat, post, box, group, callbacks, put, white } = kit
  const reflections = reflectionUniforms(kit)
  const brickScale = 0.13
  const brick = surface(kit, grain(4, true), brickScale, 1, reflections)
  const cycleway = surface(kit, brick.map, brickScale, 2, reflections)
  const asphalt = surface(kit, grain(3), 0.15, 4, reflections)
  // Road segments and their round caps must agree on depth at crossings.
  const paving = {
    walk: { y: -0.012, mat: brick, color: 0xe0d4bc },
    bike: { y: -0.006, mat: cycleway, color: 0xb5aba2 },
    car: { y: 0, mat: asphalt, color: 0x686a70 },
  }
  const lawn = surface(kit, grain(5, false, true), 0.066, 0)
  const disk = new T.CircleGeometry(0.5, 32).rotateX(-halfPi)
  flat(490, -0.068, 655, 3900, 3900, 0xffffff, 0, lawn)
  const seasonTint = [0x88af54, 0x699848, 0x96a257, 0xaba180].map((v) => new T.Color(v))
  callbacks.push(({ season }) => lawn.color.copy(seasonTint[season]))
  lakeWater(kit, reflections)
  athletics(kit)
  for (const { x, z, w, d, door, type } of buildings) {
    const dx = Math.sign(door[0] - x),
      dz = Math.sign(door[1] - z)
    const width = type === 'guard' ? 6 : 11
    const length = type === 'guard' ? 3 : 10
    flat(
      x + dx * (w * 0.5 + length * 0.5),
      -0.025,
      z + dz * (d * 0.5 + length * 0.5),
      dx ? length : width,
      dx ? width : length,
      0xded7c6,
      0,
      brick,
    )
  }
  // Use stable polygon offsets between flat layers at grazing camera angles.
  const marking = new T.MeshLambertMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -7,
  })
  const stripe = (x, z, w, d, a = 0, tint = 0xfef3d7) => flat(x, 0.009, z, w, d, tint, a, marking)
  const [nx, nz] = northPoint(0, -8)
  flat(nx, -0.024, nz, 288, 48, 0xd5ccbd, northAngle, brick)
  flat(southX, -0.022, southZ + 4, 40, 35, 0xdacfbb, 0, brick)
  flat(southX, -0.007, southZ + 23, 39, 9.5, 0x7d7e81, 0, asphalt)
  flat(southX, -0.005, southZ + 4, 10.1, 30, 0xcdc6b8, 0, brick)
  for (const { points, width, type, name, street } of roads) {
    if (name === '南门车道') continue
    const car = type === 'car'
    const { y, mat, color } = paving[type]
    const bridge = name.endsWith('桥')
    for (let i = 1; i < points.length; i++) {
      const [x1, z1] = points[i - 1],
        [x2, z2] = points[i]
      const xc = (x1 + x2) * 0.5,
        zc = (z1 + z2) * 0.5
      const length = Math.hypot(x2 - x1, z2 - z1)
      const angle = Math.atan2(z1 - z2, x2 - x1)
      const dx = (x2 - x1) / length,
        dz = (z2 - z1) / length
      flat(xc, y, zc, length + 0.15, width, color, angle, mat)
      if (street || name.startsWith('北门')) continue
      let bridgeStart = Infinity,
        bridgeEnd = -Infinity
      if (bridge) {
        // Guardrails follow the water crossing, leaving the intersecting street clear.
        for (let meter = 0; meter <= length; meter++) {
          if (!lakes.some((lake) => inPolygon(x1 + meter * dx, z1 + meter * dz, lake.points))) continue
          bridgeStart = Math.min(bridgeStart, meter - 0.75)
          bridgeEnd = Math.max(bridgeEnd, meter + 0.75)
        }
      }
      for (const s of [-1, 1]) {
        const edge = s * (width / 2)
        const ex = xc - edge * dz,
          ez = zc + edge * dx
        if (bridgeEnd > bridgeStart) {
          const bridgeLength = bridgeEnd - bridgeStart
          const offset = (bridgeStart + bridgeEnd - length) * 0.5
          const mx = ex + dx * offset,
            mz = ez + dz * offset
          box(mx, 1, mz, bridgeLength, 0.13, 0.19, 0xe2d6c1, angle)
          box(mx, 0.37, mz, bridgeLength, 0.14, 0.18, 0xc8bba1, angle)
          const count = Math.ceil(bridgeLength / 2.5)
          for (let index = 0; index <= count; index++) {
            const dt = bridgeLength * (index / count - 0.5)
            box(mx + dt * dx, 0.57, mz + dt * dz, 0.32, 1.14, 0.32, 0xc8beb0, angle)
          }
        } else if (car) {
          stripe(xc - (edge - s * 0.5) * dz, zc + (edge - s * 0.5) * dx, length, 0.11, angle)
          box(ex, -0.09, ez, length, 0.22, 0.28, 0xc3bdb0, angle, white, false)
        }
      }
      if (car) {
        const count = Math.floor(length / 6)
        for (let j = 0; j < count; j++) {
          const t = (length * (j + 0.5)) / count
          stripe(x1 + t * dx, z1 + t * dz, 2.5, 0.15, angle, name.includes('东门') ? 0xfef5de : 0xf5c775)
        }
      }
    }
    for (const [x, z] of points) put(disk, mat, color, x, y, z, width, 1, width, 0, false)
  }
  flat(921.5, -0.009, 700, 137, 10.6, 0xe2d7c8, 0, brick)
  flat(595, -0.018, 700, 44, 55, 0xd2c3ad, 0, brick)
  for (const x of [864, 943])
    for (const z of [688, 712]) {
      for (let i = -5; i <= 5; i++) stripe(x, z + i * 1.14, 3.2, 0.46)
    }
  for (const offset of [-4.7, 4.7]) stripe(921.5, 700 + offset, 136, 0.24, 0, 0xfef0be)
  // Adjacent bands share their boundary vertices and one depth between paths and asphalt.
  const bands = [
    [130, 0xe4d6c1],
    [115, 0xd49a7b],
    [112, 0xe3c7ac],
    [91, 0xdbc0a3],
    [85, 0xab7059],
    [84, 0xebd4b8],
    [65, 0xd4a888],
    [64, 0xe6d1bc],
    [16, 0xba896f],
    [15, 0xe8c5a6],
  ]
  for (const [i, [diameter, color]] of bands.entries()) {
    const outerRadius = diameter * 0.5
    const innerRadius = (bands[i + 1]?.[0] ?? 0) * 0.5
    const paver = innerRadius
      ? new T.RingGeometry(innerRadius, outerRadius, 100)
      : new T.CircleGeometry(outerRadius, 100)
    paver.rotateX(-halfPi)
    const ring = new T.Mesh(paver, lambert(brick.map, { color, ...groundLayer(3) }))
    ring.position.set(785, -0.003, 700)
    const uv = paver.attributes.uv,
      pos = paver.attributes.position
    for (let j = 0; j < pos.count; j++) {
      uv.setXY(j, (pos.getX(j) + ring.position.x) * brickScale, (pos.getZ(j) + ring.position.z) * brickScale)
    }
    ring.receiveShadow = true
    patch(
      ring.material,
      reflections,
      'groundPosition=(modelMatrix*vec4(position,1.)).xz;',
      wetPavement,
      reflectionHeader,
    )
    ring.material.customProgramCacheKey = () => 'kaiyuan-plaza'
    group.add(ring)
    const dry = ring.material.color.clone(),
      white = new T.Color(0xe4e8ec)
    callbacks.push(({ wet, snow }) =>
      ring.material.color
        .copy(dry)
        .multiplyScalar(1 - 0.32 * wet)
        .lerp(white, snow * 0.62),
    )
  }
  // Low perimeter parapet. The four openings correspond to campus gateways.
  campus.forEach(([x, z], i) => {
    const [ex, ez] = campus[(i + 1) % campus.length]
    const len = Math.hypot(ex - x, ez - z),
      angle = Math.atan2(z - ez, ex - x)
    const num = Math.ceil(len / 8)
    for (let j = 0; j < num; j++) {
      const cx = x + ((ex - x) * (j + 0.5)) / num,
        cz = z + ((ez - z) * (j + 0.5)) / num
      if ((cx > 968 && Math.abs(cz - 700) < 34) || (Math.abs(cx - southX) < 24 && cz > 1220)) continue
      // Keep the west and south edge open beside Longxiang Street. A continuous
      // parapet here reads as a solid teal wall from the street approach.
      if (i >= 3) continue
      if (i===0 && Math.abs(cx - nx) < 15) continue
      box(cx, 0.32, cz, len / num, 0.68, 0.44, 0xb2a496, angle)
      box(cx, 1.22, cz, len / num, 0.08, 0.14, 0x4d635c, angle)
      post(cx, 0.94, cz, 0.32, 1.9, 0xcfc3a9)
    }
  })
}
