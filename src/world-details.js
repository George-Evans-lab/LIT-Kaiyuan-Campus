import * as T from 'three'
import { buildings, roads, fields, isFree, onRoad, pois } from './atlas.js'
import { nearGate } from './gates.js'
import { onStreet } from './street.js'
import { random, texture, tau, lambert, patch } from './world-kit.js'

// The crown faces the viewer in the colour pass and the sun in the shadow pass.
// This also gives overhead cameras a continuous silhouette and a small draw cost.
function crownTexture(conifer) {
  const rnd = random(103)
  return texture(512, 512, (c) => {
    const dot = (x, y, r, w, v) => {
      c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'
      c.beginPath()
      c.ellipse(x, y, r, w, rnd() * Math.PI, 0, tau)
      c.fill()
    }
    function cluster(x, y, w, h, brightness) {
      dot(x, y, w * 0.55, h * 0.55, brightness * 0.76)
      for (let j = 0; j < 320; j++) {
        const a = tau * rnd(),
          rad = Math.sqrt(rnd())
        const jx = Math.cos(a) * rad,
          jy = Math.sin(a) * rad
        const value = Math.min(255, brightness - jy * 29 + jx * 14 + rnd() * 47 - 24)
        dot(x + jx * w, y + jy * h, 2 + rnd() * 5, 2 + rnd() * 8, value)
      }
    }
    if (conifer) {
      for (let i = 0; i < 18; i++) {
        const radius = 176 - i * 9
        const y = 368 - i * 19
        for (let j = -2; j <= 2; j++)
          cluster(
            256 + radius * j * 0.48,
            y + 46 * Math.abs(j) + 16 * rnd(),
            radius * 0.21 + 11,
            26,
            157 + i * 4,
          )
      }
    } else {
      for (let i = 0; i < 82; i++) {
        const a = tau * rnd(),
          d = Math.sqrt(rnd()),
          x = 256 + 183 * d * Math.sin(a),
          y = 248 + 174 * d * Math.cos(a)
        cluster(x, y, 40 + rnd() * 29, 44 + rnd() * 25, 120 + (472 - y) * 0.185 + rnd() * 26)
      }
      for (let i = 0; i < 25; i++)
        cluster(140 + rnd() * 232, 120 + rnd() * 189, 35 + rnd() * 45, 51, 195 + rnd() * 48)
    }
  })
}

function trees(kit) {
  const { put, post, shade, callbacks } = kit
  const rnd = random(19)
  const seasonColors = [
    [0x79b464, 0x82bd52, 0xa9d349, 0xf2c3cf, 0xffd5e0],
    [0x408643, 0x589345, 0x80b74a, 0x74a944, 0x50894e],
    [0xd08433, 0xecac3e, 0xecc85b, 0xbe632f, 0x95ab47],
    [0x927c5b, 0xa19170, 0xb2a285, 0x948574, 0x938872],
  ]
  const cards = new T.PlaneGeometry(1, 1, 1, 3)
  const evergreen = crownTexture(true),
    broadleaf = crownTexture(false)
  const materials = []
  const breeze = { value: 0 }
  for (let i = 0; i < 6; i++) {
    const material = lambert(i === 5 ? evergreen : broadleaf, { side: T.DoubleSide, alphaTest: 0.39 })
    material.userData.canopy = true
    patch(
      material,
      { breeze },
      'transformed.x += (position.y+.54)*.018*sin(breeze*1.52+instanceMatrix[3].x*.12+instanceMatrix[3].z*.18);' +
        'vec2 size = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));' +
        'mat3 inverseView = transpose(mat3(viewMatrix));' +
        'float viewHeight = abs(inverseView[2].y);' +
        'size.y = mix(size.y,size.x,viewHeight*viewHeight);' +
        'transformed = inverse(mat3(instanceMatrix)) * (inverseView * vec3(size*transformed.xy,0.));',
      '',
      'uniform float breeze;\n',
    )
    // Lighting on the wind-blown leaves is independent of billboard rotation.
    const modify = material.onBeforeCompile
    material.onBeforeCompile = (shader) => {
      modify(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal=normalize(viewMatrix[1].xyz);',
      )
    }
    materials.push(material)
  }
  const cluster = []
  const plant = (x, z, h, kind) => {
    const conifer = kind === 5
    const w = h * (conifer ? 0.75 : 0.93),
      crown = h * (conifer ? 0.91 : 0.74)
    const angle = rnd() * Math.PI
    const trunk = h * (conifer ? 0.32 : 0.48)
    post(x, trunk * 0.5, z, h * 0.045, trunk, 0x62503d)
    const tint = new T.Color().setScalar(0.64 + rnd() * 0.39)
    put(cards, materials[kind], tint, x, h - crown * 0.5, z, w, crown, 1, 0.97, true)
    shade(x, z, w * 1.38, w * 1.25, angle)
    cluster.push([x, z])
  }
  function clear(x, z) {
    if (nearGate(x, z) || onStreet(x, z) || (x < 75 && Math.abs(z - 1059) < 14)) return false
    if (Math.hypot(x - 785, z - 700) < 66 || (x > 850 && Math.abs(z - 700) < 25)) return false
    if (!isFree(x, z) || onRoad(x, z, 1.65)) return false
    if (buildings.some((b) => Math.abs(x - b.x) < b.w * 0.5 + 3.3 && Math.abs(z - b.z) < b.d * 0.5 + 3.3))
      return false
    if (fields.some((f) => Math.abs(x - f.x) < f.w * 0.5 + 1 && Math.abs(z - f.z) < f.d * 0.5 + 1))
      return false
    return !pois.some((p) => Math.hypot(x - p.x, z - p.z) < 8)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const x = 867 + i * 8.6,
        z = 700 + s * 22.4
      if (isFree(x, z) && !onRoad(x, z, 1)) plant(x, z, 13.8 + rnd() * 4, i % 3 === 2 ? 2 : 5)
    }
  }
  for (let i = 0; i < 65; i++) {
    const a = 1.09 + i * 0.064
    const x = 785 + Math.cos(a) * 115,
      z = 700 + Math.sin(a) * 115
    if (clear(x, z)) plant(x, z, 8 + rnd() * 4, i % 5)
  }
  for (let i = 0; i < 90; i++) {
    const a = 1.09 + i * 0.046
    if (Math.abs(Math.sin(a)) < 0.17) continue
    const radius = 81.15
    const x = 785 + Math.cos(a) * radius,
      z = 700 + Math.sin(a) * radius
    if (isFree(x, z) && !onRoad(x, z, 0.3, 'car')) plant(x, z, 9 + rnd() * 3, i % 8 < 3 ? 2 : 5)
  }
  for (let i = 0; i < 29; i++) {
    const angle = -1.42 + 0.099 * i
    if (Math.abs(Math.sin(angle)) < 0.33) continue
    const x = 785 + Math.cos(angle) * 84.9,
      z = 700 + Math.sin(angle) * 84.9
    if (clear(x, z)) plant(x, z, 11 + rnd() * 3, i % 5 === 1 ? 2 : 5)
  }
  // Dense boundary planting filters the silhouettes outside the campus.
  for (let i = 0; i < 180; i++) {
    const x = 32 + i * 5.31,
      z = 901 - i * 4.85
    if (clear(x, z)) plant(x, z, 10 + rnd() * 5, i % 6)
  }
  for (let z = 20; z < 1330; z += 11.7)
    for (let x = 28; x < 990; x += 11.7) {
      const px = x + rnd() * 7,
        pz = z + rnd() * 7
      if (rnd() < 0.29 || !clear(px, pz)) continue
      if (cluster.some(([sx, sz]) => Math.abs(px - sx) < 5 && Math.abs(pz - sz) < 5)) continue
      plant(px, pz, 7 + rnd() * 6, rnd() < 0.32 ? 5 : Math.floor(rnd() * 5))
    }
  const snowColor = new T.Color(0xe4eeed)
  callbacks.push(({ time, season, snow }) => {
    breeze.value = time
    materials.forEach((mat, i) => {
      mat.color.set(i === 5 ? 0x387a59 : seasonColors[season][i]).lerp(snowColor, snow * 0.74)
    })
  })
}

function streetFurniture(kit) {
  const { box, post, ball, shade, put, lamp, callbacks, ground } = kit
  function bench(x, z, a) {
    const dz = Math.cos(a),
      dx = Math.sin(a)
    box(x, 0.49, z, 2.52, 0.1, 0.56, 0x915a37, a)
    for (const s of [-1, 1]) {
      box(x + dz * 0.93 * s, 0.24, z - dx * 0.93 * s, 0.12, 0.48, 0.56, 0x3f4540, a)
      box(x + dz * 0.93 * s - 0.23 * dx, 0.71, z - dx * 0.93 * s - 0.23 * dz, 0.06, 0.47, 0.09, 0x3f4540, a)
    }
    for (const height of [0.74, 0.95])
      box(x - 0.23 * dx, height, z - 0.23 * dz, 2.52, 0.18, 0.09, 0x915a37, a)
    shade(x, z, 4.7, 1.4, a)
  }
  for (const [x, z, a] of [
    [844, 644, 0.9],
    [846, 756, -0.87],
    [708, 724, 1.6],
    [898, 784, 0],
    [900, 814, -1.3],
    [462, 886, 0],
    [882, 519, 0],
    [620, 722, 0.4],
  ]) {
    if (isFree(x, z) && !onRoad(x, z, 0.6, 'car')) bench(x, z, a)
  }
  const pool = lambert(
    texture(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      grad.addColorStop(0, 'rgba(255,196,98,1)')
      grad.addColorStop(0.4, 'rgba(255,176,81,.48)')
      grad.addColorStop(1, 'rgba(255,177,71,0)')
      c.fillStyle = grad
      c.fillRect(0, 0, 128, 128)
    }),
    {
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -10,
    },
  )
  pool.emissiveMap = pool.map
  pool.emissive.set(0xffdf8b)
  callbacks.push(({ night }) => {
    pool.opacity = night * 0.57
  })
  function light(x, z, elaborate) {
    const height = elaborate ? 7.3 : 5.7
    const color = elaborate ? 0x99703f : 0x465854
    post(x, 0.4, z, 0.45, 0.8, color)
    post(x, height * 0.5, z, 0.17, height, color)
    post(x, height - 0.27, z, 0.31, 0.16, 0xcfac62)
    ball(x, height + 0.37, z, 0.55, 0.72, 0.55, 0xfff9df, lamp)
    if (elaborate) {
      for (const s of [-1, 1]) {
        box(x + s * 0.36, height - 0.16, z, 0.77, 0.1, 0.12, color)
        post(x + s * 0.71, height - 0.04, z, 0.105, 0.28, color)
        ball(x + s * 0.71, height + 0.23, z, 0.42, 0.64, 0.42, 0xfff6df, lamp)
        ball(x, height + 0.1, z + s * 0.57, 0.4, 0.6, 0.4, 0xfff6df, lamp)
        box(x, height - 0.16, z + s * 0.24, 0.12, 0.11, 0.69, color)
      }
      box(x, 4.67, z + Math.sign(700 - z) * 0.61, 0.045, 2.22, 1.12, 0xc73125)
      box(x, 5.75, z + Math.sign(700 - z) * 0.61, 0.09, 0.07, 1.25, 0xe9c063)
    }
    put(ground, pool, 0xffedd7, x, 0.018, z, 15, 1, 15, 0, false)
  }
  for (const s of [-1, 1]) for (const x of [866, 886, 906, 926, 949]) light(x, 700 + s * 19.4, true)
  for (const road of roads) {
    if (road.street || road.type !== 'car' || road.name.includes('门') || road.name.includes('桥')) continue
    for (let i = 1; i < road.points.length; i++) {
      const [x, z] = road.points[i - 1],
        [x1, z1] = road.points[i]
      const len = Math.hypot(x1 - x, z1 - z),
        dx = (x1 - x) / len,
        dz = (z1 - z) / len
      for (let j = 11; j < len; j += 31) {
        const px = x + dx * j - (road.width * 0.5 + 0.66) * dz,
          pz = z + dz * j + (road.width * 0.5 + 0.66) * dx
        if (!nearGate(px,pz) && isFree(px, pz) && !onRoad(px, pz, 0.37)) light(px, pz, false)
      }
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28
    if (Math.sin(a) * Math.sin(a) > 0.032) light(785 + 64 * Math.cos(a), 700 + 64 * Math.sin(a), false)
  }
  for (let i = 0; i < 12; i++) {
    const a = 1.19 + i * 0.354
    if (Math.abs(Math.sin(a)) > 0.21) light(785 + 39.7 * Math.cos(a), 700 + 39.7 * Math.sin(a), false)
  }
  // The lakeside pavilion has a double roof, six vermilion columns and a finial.
  const roof = new T.CylinderGeometry(0.21, 5.55, 2.02, 6)
  for (let i = 0; i < 6; i++)
    post(
      876 + Math.sin((i * tau) / 6) * 3.65,
      2.18,
      539 + Math.cos((i * tau) / 6) * 3.65,
      0.3,
      4.36,
      0x983e2a,
    )
  for (const [h, scale] of [
    [5, 1],
    [6.06, 0.72],
  ])
    put(roof, kit.white, 0x3a6a67, 876, h, 539, scale, scale, scale)
  post(876, 6.94, 539, 0.21, 1.18, 0xd1a951)
  ball(876, 7.44, 539, 0.53, 0.42, 0.53, 0xc99d54)
}

export function details(kit) {
  trees(kit)
  streetFurniture(kit)
}
