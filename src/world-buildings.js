import * as T from 'three'
import { southGate } from './world-south.js'
import { buildings, library, inPolygon, campus } from './atlas.js'
import { random, texture, tau, halfPi, lambert, patch } from './world-kit.js'

function facades(kit) {
  // Use one daylight texture and a matching illumination mask per wall style.
  const styles = new Map()
  return (style) => {
    if (styles.has(style)) return styles.get(style)
    const dorm = style === 'dorm',
      glazing = style === 'glass',
      tower = style === 'tower'
    const cols = tower ? 5 : 3,
      rows = tower ? 8 : 4
    function paint(mask) {
      const rand = random(1228)
      return texture(
        384,
        512,
        (c, w, h) => {
          const sw = w / cols,
            sh = h / rows
          c.fillStyle = mask ? 'black' : glazing ? '#5c6872' : '#eee7dd'
          c.fillRect(0, 0, w, h)
          for (let i = 0; i < cols; i++)
            for (let j = 0; j < rows; j++) {
              const x = sw * i,
                y = sh * j
              const shade = rand(),
                lit = rand() > 0.57
              if (!mask) {
                c.fillStyle = glazing ? '#373f45' : '#b8aea1'
                c.fillRect(x, y, sw, dorm ? sh * 0.19 : sh * 0.054)
                c.fillStyle = '#fffaee'
                c.fillRect(x, y, sw, 2)
                c.fillStyle = 'rgba(86,73,71,.16)'
                c.fillRect(x, y, 1, sh)
                c.fillRect(x, y + sh * 0.75, sw, 1)
                c.fillRect(x, y + sh * 0.5, sw, 1)
                if (dorm) {
                  c.fillStyle = '#c2b9ae'
                  c.fillRect(x + sw * 0.16, y + sh * 0.14, sw * 0.68, sh * 0.8)
                }
              }
              const ax = x + (glazing ? 0.025 : tower ? 0.19 : 0.14) * sw
              const ay = y + (glazing ? 0.04 : 0.16) * sh
              const aw = sw - 2 * (ax - x),
                ah = sh * (glazing ? 0.91 : 0.59)
              const reflection = c.createLinearGradient(0, ay, 0, ay + ah)
              reflection.addColorStop(0, shade < 0.5 ? '#90b4c6' : '#6793ae')
              reflection.addColorStop(0.6, '#486479')
              reflection.addColorStop(1, '#243444')
              if (!mask) {
                c.fillStyle = '#3c4552'
                c.fillRect(ax - 3, ay - 3, aw + 6, ah + 6)
              }
              c.fillStyle = mask ? (lit ? (shade < 0.32 ? '#ffe0ab' : '#ffb35a') : '#110e0a') : reflection
              c.fillRect(ax, ay, aw, ah)
              if (!mask && shade > 0.72) {
                c.fillStyle = '#c5c6b8'
                c.fillRect(ax, ay, aw, ah * shade * 0.7)
              }
              c.fillStyle = mask ? '#110d0b' : glazing ? '#dfe0de' : '#b5baba'
              c.fillRect(ax, ay + ah * 0.33, aw, 3)
              c.fillRect(ax + aw * 0.48, ay, 3, ah)
              if (!mask && dorm) {
                c.fillStyle = '#626970'
                c.fillRect(x + 2, ay + ah * 0.61, sw - 4, 2)
                for (let k = 1; k < 14; k++) c.fillRect(x + (k * sw) / 14, ay + ah * 0.61, 1.3, ah * 0.44)
                c.fillStyle = '#9f8c7d'
                c.fillRect(x + 1, y + sh * 0.76, sw - 1, sh * 0.18)
                c.fillStyle = '#f8eee2'
                c.fillRect(x, y + sh * 0.76, sw, 3)
              }
            }
        },
        true,
      )
    }
    const mat = lambert(paint(false), { emissiveMap: paint(true), emissive: 0xffffff })
    const tileSize = tower ? '16.,24.' : glazing ? '10.,16.' : '11.,15.'
    patch(
      mat,
      {},
      'vec2 size = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));' +
        'vec2 count = max(vec2(1.),floor(size/vec2(' +
        tileSize +
        ') + .5));' +
        'vec2 stack = vec2(' +
        cols +
        '.0,' +
        rows +
        '.0);' +
        'vec2 offset = floor(fract(instanceMatrix[3].xz*vec2(.739,.372))*stack)/stack;' +
        'vMapUv = uv * count + offset; vEmissiveMapUv=vMapUv;',
    )
    kit.callbacks.push(({ night }) => {
      mat.emissiveIntensity = night * 0.8
    })
    styles.set(style, mat)
    return mat
  }
}

function eastGate(kit) {
  const { group, callbacks, shade, box, post, rand } = kit
  const slab = new T.Shape()
  slab.moveTo(-6, 0)
  for (const [x, y] of [
    [-5.8, 1.15],
    [-5.25, 1.76],
    [-4.7, 2.1],
    [-3.4, 2.2],
    [-2.65, 2.12],
    [-2.38, 2.25],
    [-1.2, 2.15],
    [-0.6, 2.28],
    [0.4, 2.18],
    [1.3, 2.27],
    [1.9, 2.18],
    [3.6, 2.26],
    [4.4, 2.04],
    [5.16, 1.86],
    [5.8, 1.11],
    [6, 0],
  ])
    slab.lineTo(x, y)
  slab.closePath()
  const stoneGeo = new T.ExtrudeGeometry(slab, {
    depth: 1.75,
    bevelSegments: 2,
    bevelThickness: 0.36,
    bevelSize: 0.18,
    steps: 1,
  })
  const attr = stoneGeo.attributes.position,
    uv = stoneGeo.attributes.uv
  for (let i = 0; i < attr.count; i++) {
    const side = attr.getZ(i) > 0.85 ? 1 : -1
    uv.setXY(i, (side * attr.getX(i)) / 12 + 0.5, (attr.getY(i) + 0.08) / 2.37)
  }
  const stoneMat = lambert(
    texture(1536, 320, (c, w, h) => {
      const data = c.createImageData(w, h)
      for (let i = 0; i < w * h; i++) {
        const x = i % w,
          y = i / w
        const k =
          188 +
          29 * Math.sin(0.024 * x + 0.014 * y + Math.cos(0.04 * y)) +
          rand() * 44 -
          21 +
          9 * Math.sin(0.35 * y + 0.71 * x)
        data.data[i * 4] = k + 7
        data.data[i * 4 + 1] = k + 6
        data.data[i * 4 + 2] = k + 3
        data.data[i * 4 + 3] = 255
      }
      c.putImageData(data, 0, 0)
      c.shadowColor = '#432d22'
      c.shadowOffsetX = 4
      c.shadowOffsetY = 6
      c.shadowBlur = 6
      c.fillStyle = '#b22116'
      c.font = 'bold 174px KaiTi, STKaiti,serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      ;[...'洛阳理工学院'].forEach((letter, i) => c.fillText(letter, w / 2 + (i - 2.5) * 199, h / 2 + 12))
    }),
  )
  stoneMat.emissiveMap = stoneMat.map
  stoneMat.emissive.set(0xffdf8c)
  callbacks.push(({ night }) => {
    stoneMat.emissiveIntensity = night * 0.62
  })
  const slabMesh = new T.Mesh(stoneGeo, stoneMat)
  slabMesh.rotation.y = halfPi
  slabMesh.position.set(961.1, 0.68, 700)
  slabMesh.castShadow = slabMesh.receiveShadow = true
  group.add(slabMesh)
  box(962, 0.2, 700, 3.8, 0.4, 13.2, 0x775045)
  box(962, 0.51, 700, 3.4, 0.29, 12.6, 0xaa5944)
  shade(962, 700, 8, 24)
  for (const z of [695, 698.4, 701.6, 705]) {
    box(964, 0.17, z, 0.36, 0.33, 0.68, 0x53504b)
    box(963.88, 0.34, z, 0.15, 0.07, 0.63, 0xffddb5, 0, kit.lamp)
  }
  // The tripartite flag plinth is aligned with the main entrance.
  for (let i = 0; i < 3; i++) box(906, i * 0.24 + 0.13, 700, 5 - i * 0.76, 0.24, 8 - i * 0.8, 0xedece3)
  post(906, 10, 700, 0.19, 20, 0xd1d4d1)
  for (const s of [-1, 1]) post(906, 8.5, 700 + s * 1.72, 0.13, 17, 0xe5e8e5)
  const flag = texture(384, 256, (c) => {
    c.fillStyle = '#dd241b'
    c.fillRect(0, 0, 384, 256)
    c.fillStyle = '#ffde00'
    for (const [cx, cy, r] of [
      [64, 64, 37],
      [128, 25, 12.5],
      [154, 51, 12.5],
      [154, 89, 12.5],
      [128, 115, 12.5],
    ]) {
      c.beginPath()
      const rot = cx === 64 ? -halfPi : Math.atan2(64 - cy, 64 - cx)
      for (let j = 0; j < 10; j++) {
        const a = (tau * j) / 10 + rot,
          rad = j % 2 ? r * 0.382 : r
        c.lineTo(cx + rad * Math.cos(a), cy + rad * Math.sin(a))
      }
      c.fill()
    }
  })
  const flying = new T.Mesh(
    new T.PlaneGeometry(4.5, 3, 16, 6).translate(2.25, 0, 0),
    lambert(flag, { side: T.DoubleSide }),
  )
  flying.position.set(906, 18.42, 700)
  flying.rotation.y = 1.1
  group.add(flying)
  const p = flying.geometry.attributes.position
  callbacks.push(({ time }) => {
    for (let i = 0; i < p.count; i++)
      p.setZ(i, 0.085 * p.getX(i) * Math.sin(4 * time - 2.66 * p.getX(i) + p.getY(i) * 0.45))
    p.needsUpdate = true
  })
  for (const s of [-1, 1]) {
    const z = 700 + s * 15.3
    for (const x of [953, 969]) {
      box(x, 0.52, z, 0.58, 1.04, 0.58, 0xf5ebda)
      box(x, 0.82, z, 0.64, 0.14, 0.64, 0xbe4b42)
    }
    box(961, 0.9, z, 16, 0.1, 0.1, 0xcacfd2)
    for (let i = 0; i < 35; i++) box(953 + i * 0.47, 0.49, z, 0.056, 0.78, 0.08, 0xebebdf)
    box(962, 0.92, 700 + s * 6.8, 8, 1.9, 0.45, 0x888d91)
    box(962, 1.84, 700 + s * 6.8, 8, 0.1, 0.53, 0xe3e7e5)
  }
}

function libraryPlaza(kit, facade) {
  const { box, post, sign, shade, put, plane } = kit
  const { x, z, inner, outer, start, end } = library
  const panels = 44,
    step = (end - start) / panels,
    h = 22.3
  const glass = facade('glass'),
    wall = facade('stone')
  const cream = 0xf2e5d1,
    grey = 0x9e9c94,
    gold = 0xc6ac88
  for (let i = 0; i < panels; i++) {
    const a = start + step * (i + 0.5)
    const c = Math.cos(a),
      s = Math.sin(a),
      yaw = halfPi - a
    const pos = (r, y) => [x + r * c, y, z + r * s]
    const arcBox = (r, y, w, height, depth, color) => box(...pos(r, y), w, height, depth, color, yaw)
    const flank = i < 4 || i >= panels - 4
    const broad = i < 2 || i >= panels - 2 || i === 10 || i === 33
    const r = (inner + outer) / 2
    arcBox(r, h * 0.5, r * step + (i === 0 || i === panels - 1 ? 0.48 : 0.96), h, 14.4, cream)
    arcBox(outer - 1.6, h * 0.5, outer * step + 0.09, h, 3.1, cream)
    put(plane, wall, 0xf4e7d5, ...pos(outer + 0.005, h * 0.49), outer * step, h * 0.98, 1, yaw, false)
    arcBox(inner + 1.33, h * 0.5, inner * step + 0.21, h, 2.64, flank ? gold : cream)
    const frontYaw = yaw - Math.PI
    put(
      plane,
      flank ? wall : glass,
      flank ? 0xeed4b9 : 0xb1c3c6,
      ...pos(inner - 0.085, 10.48),
      inner * step + 0.014,
      20.33,
      1,
      frontYaw,
      false,
    )
    arcBox(r, h + 0.15, r * step + 1.32, 0.37, outer - inner + 0.7, grey)
    arcBox(inner, h + 0.37, inner * step + 0.08, 0.82, 0.59, cream)
    arcBox(outer, h + 0.37, outer * step + 0.16, 0.82, 0.59, cream)
    arcBox(inner - 0.33, 0.34, inner * step + 0.06, 0.68, 0.89, grey)
    if (flank) {
      for (let floor = 1; floor < 5; floor++)
        arcBox(inner - 0.11, 4.2 * floor, inner * step + 0.03, 0.87, 0.17, gold)
    } else {
      for (const level of [4.1, 8.3, 12.4, 16.5, 20.5])
        arcBox(inner - 0.29, level, inner * step + 0.15, 0.87, 0.48, cream)
      arcBox(inner - 0.52, 19.41, inner * step + 0.1, 0.33, 1.33, cream)
    }
    const ac = a - step * 0.5,
      pc = x + Math.cos(ac) * (inner - 0.64),
      ps = z + Math.sin(ac) * (inner - 0.64)
      const offset = (broad ? 1 : -1) * 4.4
      box(pc + Math.cos(yaw) * offset, h * 0.48, ps - Math.sin(yaw) * offset,
        broad ? 1.42 : 0.78, h * 0.96, 1.19, cream, yaw)
      if (!broad) box(pc, 0.64, ps, 1.19, 1.29, 1.56, 0xc7b99f, yaw)
    shade(pc, ps, 3, 4, yaw)
    if (broad) {
      arcBox(r, h + 1, r * step * 1.72, 2, r * 0.18, 0xe8dbc4)
      arcBox(r, h + 2.01, r * step * 1.84, 0.3, r * 0.2, 0x9ea8a4)
    }
    if (i === 0 || i === panels - 1) {
      const face = i === 0 ? start : end
      const yy = -face + (i === 0 ? Math.PI : 0)
      const ax = x + r * Math.cos(face),
        az = z + r * Math.sin(face)
        box(ax, h * 0.5, az, r * step + 0.48, h, 1.18, cream, yy)
      put(
        plane,
        wall,
        0xf2e1cd,
        ax + Math.sin(yy) * 0.64,
        h * 0.5,
        az + Math.cos(yy) * 0.64,
        17,
        h - 2,
        1,
        yy,
        false,
      )
      for (const side of [-1, 1])
        for (const side of [-1, 1])
          box(ax + Math.cos(yy) * 8.8 * side, h * 0.5, az - Math.sin(yy) * 8.8 * side,
            1.33, h + 1.06, 2.1, gold, yy)
    }
  }
  // Main entrance portico, lintel and sign.
  box(743.4, 4.93, 700, 6.45, 0.42, 19.8, 0xaca38e)
  box(743.5, 5.25, 700, 6.65, 0.32, 20.05, cream)
  for (const s of [-1, 1]) {
    post(745.92, 2.43, 700 + 8.66 * s, 0.76, 4.9, cream)
    for (let j = 0; j < 3; j++)
      box(743.9 + j * 0.75, 0.065 + j * 0.046, 700 + s * 9.5, 1.8, 0.17 + j * 0.09, 3.7, 0xd5c8ae)
  }
  box(743, 2, 700, 0.12, 4, 6.4, 0x2d4551)
  for (let i = -2; i <= 2; i++) box(743.1, 2, 700 + i * 1.46, 0.17, 4, 0.09, 0xd8ccc1)
  sign('图  书  馆', 746.85, 5.21, 700, halfPi, 7.05, 1.32, '#eee3b6', '#504438')
  // Terraced flower beds east of the plaza, leaving the central path open.
  for (const s of [-1, 1])
    for (let tier = 0; tier < 3; tier++) {
      const r = 46 + tier * 5.7
      for (let j = 0; j < 10; j++) {
        const a = s * (0.166 + j * 0.067)
        const px = x + r * Math.cos(a),
          pz = z + r * Math.sin(a)
        box(px, 0.13, pz, r * 0.07, 0.3, 3.78, 0xe7dcca, halfPi - a)
        box(px, 0.49, pz, r * 0.068, 0.51, 2.96, 0x537936, halfPi - a)
        for (let k = 0; k < 4; k++)
          kit.ball(
            px + kit.rand() * 1.75 - 0.8,
            0.83,
            pz + kit.rand() * 2 - 1,
            0.72,
            0.44,
            0.74,
            [0xd5593d, 0xf19e44, 0xd65770][tier],
          )
      }
    }
}

export function architecture(kit) {
  const { box, post, put, plane, sign, shade, rand, white } = kit
  const facade = facades(kit)
  const palette = {
    dorm: 0xf2e5d2,
    teaching: 0xf2dbc0,
    lab: 0xe9e0d4,
    cafe: 0xffe6c6,
    guard: 0xe2c5ad,
    sport: 0xecf1ef,
    office: 0xeee4d5,
  }
  for (const b of buildings) {
    const { x, z, w, d, h, type, door, name } = b
    const dorm = type === 'dorm',
      guard = type === 'guard'
    const color = palette[type] || 0xf4e8d9
    const accent = dorm ? 0xb49b85 : guard ? 0x9c6e58 : 0xb7855f
    const mat = facade(dorm ? 'dorm' : guard || type === 'sport' ? 'glass' : 'stone')
    box(x, h * 0.5, z, w, h, d, color)
    box(x, 0.46, z, w + 0.14, 0.92, d + 0.12, 0x938777)
    box(x, h - 0.41, z, w + 0.52, 0.35, d + 0.54, accent)
    box(x, h + 0.16, z, w + 0.92, 0.32, d + 0.84, 0xd8d2c3, 0, white, false)
    box(x, h + 0.38, z, w - 0.95, 0.12, d - 1, 0x949696, 0, white, false)
    if (!guard) {
      box(x - w * 0.27, h + 1.54, z, w * 0.14, 2.5, d * 0.38, 0xcebea9)
      box(x - w * 0.27, h + 2.83, z, w * 0.14 + 0.31, 0.21, d * 0.38 + 0.33, 0x9f9e96, 0, white, false)
      for (let i = 0; i < 4; i++) box(x + w * (0.1 + 0.08 * i), h + 0.88, z, 2.7, 0.96, 2.15, 0xc7c8c0)
    }
    shade(x, z, w * 1.83, d * 1.86)
    for (let i = 0; i < 4; i++) {
      const a = i * halfPi,
        sx = Math.sin(a),
        sz = Math.cos(a)
      const side = i % 2 ? d : w,
        dist = i % 2 ? w * 0.5 : d * 0.5
      const cx = x + sx * (dist + 0.042),
        cz = z + sz * (dist + 0.042)
      const fh = h - (guard ? 1.6 : 1.2)
      put(plane, mat, color, cx, h * 0.5 + 0.14, cz, side - 0.94, fh, 1, a, false)
      const columns = Math.max(1, Math.round(side / 12))
      for (let p = 0; p <= columns; p++) {
        const delta = side * (p / columns - 0.5)
        box(cx + sz * delta, h * 0.5, cz - sx * delta, 0.66, h, 0.72, accent, a)
      }
      if (!dorm && !guard)
        for (let j = 1; j < Math.round(h / 4); j++) {
          box(cx, (h * j) / Math.round(h / 4), cz, side + 0.12, 0.33, 0.77, 0xeaddc5, a)
        }
      if (door && (door[0] - x) * sx + (door[1] - z) * sz > dist - 0.1) {
        const px = door[0] - sx * ((door[0] - cx) * sx + (door[1] - cz) * sz)
        const pz = door[1] - sz * ((door[0] - cx) * sx + (door[1] - cz) * sz)
        const canopy = Math.min(side * 0.83, guard ? 5.4 : 10.1)
        box(px + sx * 0.75, 3.77, pz + sz * 0.75, canopy, 0.35, 3.2, 0xb4a897, a)
        box(px + sx * 0.18, 1.8, pz + sz * 0.18, canopy * 0.56, 3.6, 0.62, 0x334a56, a)
        for (const j of [-1, 0, 1])
          box(px + sx * 0.51 + sz * j * 1.3, 1.8, pz + sz * 0.51 - sx * j * 1.3, 0.09, 3.6, 0.14, 0xcacecc, a)
        for (const s of [-1, 1])
          post(
            px + sx * 2.03 + sz * s * (canopy * 0.5 - 0.47),
            1.82,
            pz + sz * 2.03 - sx * s * (canopy * 0.5 - 0.47),
            0.39,
            3.64,
            color,
          )
        if (!guard)
          sign(
            name,
            px + sx * 2.43,
            4,
            pz + sz * 2.43,
            a,
            Math.min(canopy - 0.5, Math.max(4.8, name.length * 1)),
            1.24,
          )
      }
    }
  }
  const skyline = facade('tower')
  const skylineFootprints = []
  for (let i = 0; i < 235; i++) {
    const x = -410 + rand() * 1840,
      z = -365 + rand() * 2020
    if (x > -111 && x < 198 && z > 850 && z < 1410) continue
    if (inPolygon(x, z, campus) || inPolygon((x - 505) * 0.825 + 505, (z - 710) * 0.825 + 710, campus))
      continue
    const w = 23 + rand() * 29,
      h = 27 + rand() * 66,
      d = 18 + rand() * 27
    if (skylineFootprints.some((other) =>
      Math.abs(x - other.x) < (w + other.w) * 0.5 + 0.8 &&
      Math.abs(z - other.z) < (d + other.d) * 0.5 + 0.8,
    )) continue
    skylineFootprints.push({ x, z, w, d })
    box(x, h / 2, z, w, h, d, 0xbfc4c1, 0, white, false)
    box(x, h + 1.5, z, w * 0.75, 3, d * 0.81, 0xc8cac4, 0, white, false)
    for (let face = 0; face < 4; face++) {
      const a = face * halfPi
      put(
        plane,
        skyline,
        0xcfd2cd,
        x + Math.sin(a) * (w * 0.5 + 0.22),
        h * 0.5,
        z + Math.cos(a) * (d * 0.5 + 0.22),
        face % 2 ? d : w,
        h,
        1,
        a,
        false,
      )
    }
  }
  eastGate(kit)
  southGate(kit)
  libraryPlaza(kit, facade)
}
