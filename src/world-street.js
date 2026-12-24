import * as T from 'three'
import { kit as makeBatch, texture, lambert, halfPi, random, tau } from './world-kit.js'
import {
  streetAngle,
  streetPoint,
  shopRows,
  streetTrees,
  parking,
  vendors,
  westShop,
  westGate,
  archAt,
} from './street.js'

const sides = [-1, 1]
const metal = 0x7d848a
const stone = 0xd4cab8
const tile = 0xb5ab9a
const shopFront = 14.4
const lettering = '"Microsoft YaHei", "PingFang SC", sans-serif'

// Local metres along/across the street. All meshes stay in campus coordinates
// so their lamp pools, shadows and the map use the same positions.
function local(batch) {
  const { put, boxes, ground, white } = batch
  function place(shape, material, color, u, y, v, w, h, d, turn = 0, shadow = false) {
    const [x, z] = streetPoint(u, v)
    put(shape, material, color, x, y, z, w, h, d, streetAngle + turn, shadow)
  }
  const box = (u, y, v, w, h, d, color, mat = white, shadow = false) =>
    place(boxes, mat, color, u, y, v, w, h, d, 0, shadow)
  const flat = (u, v, w, d, color, height = 0.017) => place(ground, white, color, u, height, v, w, 1, d)
  const sign = (label, u, y, v, w, h, turn, ink, back) => {
    const [x, z] = streetPoint(u, v)
    batch.sign(label, x, y, z, streetAngle + turn, w, h, ink, back)
  }
  function shadow(u, v, w, d) {
    const [x, z] = streetPoint(u, v)
    batch.shade(x, z, w, d, streetAngle)
  }
  return { ...batch, place, box, flat, sign, shadow }
}

// The west gate faces the east-west cross-street. Sightlines through the two
// small guard rooms line up with the street entrance and the campus axis.
function westEntrance({ box, sign, shade, lamp }) {
  const { x, z } = westGate
  for (const side of sides) {
    const at = z + side * 8
    box(x, 1.66, at, 5.5, 3.32, 4.6, 0xc0ad95)
    box(x, 2, at, 5.56, 1.67, 4.63, 0x354c56)
    box(x, 0.24, at, 5.59, 0.48, 4.65, 0x6a6561)
    for (const s of sides) {
      box(x, 1.83, at + s * 1.98, 5.69, 3.66, 0.61, 0xd4c0a3)
      for (const delta of [-0.7, 0.7]) box(x + s * 2.83, 2, at + delta, 0.1, 1.7, 0.08, 0xddd4c6)
    }
    box(x, 3.45, at, 6.12, 0.33, 5.05, 0xf2eee3)
    box(x, 3.18, at, 6.04, 0.1, 4.98, 0xffddb4, lamp, false)
    box(x, 4, at, 3.7, 1.1, 3.46, 0x966347)

    sign('洛阳理工学院 · 西门', x + side * 2.26, 4.99, z, side * halfPi, 8.48, 1.01, '#f9df92', '#7d4b37')
    shade(x, at, 10, 9)
    const base = at - side * 2.66
    for (let i = 0; i < 8; i++) box(x - 1.6 + i * 0.47, 0.49, base, 0.065, 0.98, 0.12, 0xc9cfcb)
    box(x, 0.96, base, 3.8, 0.08, 0.15, 0xc4c5c6)
  }
  box(x, 4.98, z, 4.5, 1.18, 20.8, 0x7d4b37)
  box(x, 5.65, z, 4.97, 0.23, 21.1, 0xe1ceae)
  box(x, 4.43, z, 4.71, 0.12, 21, 0xd4be9e)
  const a = westShop
  box(a.x, a.h / 2, a.z, a.w, a.h, a.d, 0xd1ae88)
  for (const height of [0.25, 4.23, 9.96]) box(a.x, height, a.z, a.w + 0.65, 0.32, a.d + 0.65, 0xe6d9c8)
  for (const s of sides) {
    box(a.x + s * 18.05, 6.94, a.z, 0.15, 2, a.d - 1, 0x47535d)
    for (let j = 0; j < 10; j++) box(a.x + s * 18.16, 6.94, a.z - 18 + 4 * j, 0.25, 2.18, 0.3, 0xf1dfc4)
  }
  for (const [i, text] of ['生活超市', '校园浴室', '图文快印'].entries()) {
    const cx = a.x - 12 + 12 * i
    box(cx, 1.6, 1046, 11.18, 3.08, 0.24, 0x465864)
    box(cx, 3.5, 1046.16, 11.98, 1.13, 0.37, 0x623b32)
    sign(text, cx, 3.5, 1046.36, 0, 5.1, 1.04, '#fff0c4', '#623b32')
    box(cx, 6.95, 1046, 11.22, 2.08, 0.25, 0x495b66)
    for (let j = -2; j <= 2; j++) box(cx + j * 2.2, 1.57, 1046.19, 0.08, 3.1, 0.1, 0xcebba8)
  }
  function fence(x1, z1, x2, z2) {
    const angle = Math.atan2(z1 - z2, x2 - x1),
      length = Math.hypot(x1 - x2, z1 - z2)
    const n = Math.ceil(length / 6)
    box((x1 + x2) / 2, 0.4, (z1 + z2) / 2, length, 0.82, 0.39, 0xbcae9c, angle)
    box((x1 + x2) / 2, 1.36, (z1 + z2) / 2, length, 0.13, 0.14, 0x596257, angle)
    for (let i = 0; i <= n; i++)
      box(x1 + ((x2 - x1) * i) / n, 0.93, z1 + ((z2 - z1) * i) / n, 0.44, 1.86, 0.44, 0xdacdb4, angle)
  }
  fence(15, 872, 19, 947)
  fence(19, 947, 45, 1049)
  fence(45, 1049, 51, 1049)
}

// Single facade atlas for the shopfronts. Merchants are grouped by the kinds
// of goods sold on this street. These signs are intentionally generic.
const signs = [
  '香酥牛奶棒',
  '水果茶',
  '烤面筋',
  '炸串夹馍',
  '水饺馄饨',
  '便利超市',
  '烤鱼',
  '手机数码',
  '洛阳小吃',
  '铁板豆腐',
  '鲜花店',
  '文具书店',
  '牛肉汤',
  '理发店',
  '炒面',
  '甜品烘焙',
  '手工凉皮',
  '烧烤',
  '奶茶',
  '眼镜城',
]
const palette = ['#7a2520', '#1f685f', '#f0b52c', '#202f39', '#b84023', '#266daa', '#94382d', '#247c6a']
function shopAtlas() {
  const rnd = random(17)
  return texture(2048, 1280, (ctx) => {
    signs.forEach((text, i) => {
      ctx.save()
      ctx.translate((i % 4) * 512, Math.floor(i / 4) * 256)
      ctx.fillStyle = '#252833'
      ctx.fillRect(0, 0, 512, 256)
      const inside = ctx.createLinearGradient(0, 86, 0, 256)
      inside.addColorStop(0, '#ffecbb')
      inside.addColorStop(0.24, '#976445')
      inside.addColorStop(0.75, '#765448')
      inside.addColorStop(1, '#d7c3a9')
      ctx.fillStyle = inside
      ctx.fillRect(7, 84, 498, 172)
      for (let shelf = 0; shelf < 3; shelf++) {
        const bottom = 163 + 24 * shelf
        ctx.fillStyle = '#513830'
        ctx.fillRect(15, bottom, 482, 4)
        for (let x = 17; x < 488; x += 13) {
          ctx.fillStyle = ['#a96336', '#bf381c', '#e4c581', '#9fa58d', '#488b85', '#d58931', '#e5dbc6'][
            Math.floor(rnd() * 7)
          ]
          ctx.fillRect(x, bottom, 7 + rnd() * 3, -7 - rnd() * 13)
        }
      }
      for (let x = 15; x < 502; x += 123) {
        ctx.fillStyle = '#fff4c4'
        ctx.fillRect(x + 17, 95, 85, 5)
        ctx.fillStyle = 'rgba(33,50,59,.5)'
        ctx.fillRect(x, 84, 119, 172)
        ctx.fillStyle = '#363d45'
        ctx.fillRect(x - 4, 83, 5, 173)
      }
      ctx.fillStyle = '#c4a884'
      ctx.fillRect(246, 175, 3, 33)
      ctx.fillRect(264, 175, 3, 33)
      const base = palette[i % palette.length]
      ctx.fillStyle = base
      ctx.fillRect(0, 0, 512, 75)
      ctx.fillStyle = base === '#f0b52c' ? '#392413' : i % 3 === 0 ? '#ffcd5c' : '#fff3d3'
      ctx.fillRect(12, 5, 488, 2)
      ctx.fillRect(12, 69, 488, 2)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold 54px ' + (i % 3 === 0 ? 'KaiTi, STKaiti, serif' : lettering)
      const step = Math.min(77, 407 / text.length)
      ;[...text].forEach((glyph, j) => ctx.fillText(glyph, 256 + (j - (text.length - 1) * 0.5) * step, 39))
      ctx.restore()
    })
  })
}

function shopBuildings({ box, place, sign, callbacks, white, shadow, group }) {
  const rnd = random(301)
  const blocks = [0xd9c4a7, 0xc49068, 0xcebfb3, 0xafa99a, 0xc2b1a1, 0xc6a37a]
  const mats = shopAtlas()
  const frontage = lambert(mats, { emissive: 0xffffff, emissiveMap: mats })
  const windows = lambert(
    texture(384, 160, (c) => {
      c.fillStyle = '#433e3e'
      c.fillRect(0, 0, 384, 160)
      for (let i = 0; i < 6; i++) {
        c.fillStyle = ['#657279', '#59676e', '#65757e', '#927e6c', '#5d676a', '#4e5e67'][i]
        c.fillRect(i * 64 + 3, 4, 58, 150)
        c.fillStyle = '#b4a88f'
        c.fillRect(i * 64, 0, 4, 160)
        c.fillStyle = 'rgba(239,227,210,.17)'
        c.fillRect(i * 64 + 3, 4, 8, 150)
      }
      c.fillStyle = '#bdafa3'
      c.fillRect(0, 41, 384, 4)
    }),
  )
  const vertices = [],
    uvs = [],
    indices = []
  function panel(side, v, d, i) {
    const index = vertices.length / 3
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const [x, z] = streetPoint(side * (shopFront - 0.09), v + side * (a - 0.5) * d)
      vertices.push(x, 0.055 + b * 4.04, z)
      uvs.push(((i % 4) + 0.004 + 0.992 * a) / 4, 1 - (Math.floor(i / 4) + 0.996 - 0.992 * b) / 5)
    }
    indices.push(index, index + 1, index + 2, index, index + 2, index + 3)
  }
  const windowPane = new T.PlaneGeometry()
  for (const { side, from, to, w, d, h, floors } of shopRows) {
    const center = (from + to) / 2
    const u = side * (shopFront + w / 2)
    const turn = -side * halfPi
    const facade = blocks[Math.floor(rnd() * blocks.length)]
    const n = Math.round(d / 7.9)
    const pitch = d / n
    box(u, h / 2, center, w, h, d, facade, white, true)
    box(u, h + 0.11, center, w + 0.29, 0.31, d - 0.03, stone)
    box(u + side * 0.4, h + 0.29, center, w - 1.44, 0.15, d - 0.8, 0x8e8072)
    box(side * 14.23, 4.28, center, 0.68, 0.3, d, stone)
    shadow(side * 14.4, center, 5, d * 1.3)
    for (let j = 0; j < n; j++) {
      const v = from + pitch * (j + 0.5)
      const atEnd = to === 280 && j === n - 1
      const i = atEnd && side === 1 ? 19 : Math.floor(rnd() * 19)
      panel(side, v, pitch - 0.15, i)
      if (atEnd) {
        const backdrop = side === 1 ? '#214d88' : '#d19731'
        box(u, 4.5, to + 0.04, w - 0.35, 1.7, 0.16, 0x3f433d)
        sign(side === 1 ? '眼镜城' : '特色小吃', u, 4.5, to + 0.13, w - 0.4, 1.61, 0, '#fff5cd', backdrop)
      }
      for (let f = 1; f < floors; f++) {
        const y = 2.8 + 3.35 * f
        place(windowPane, windows, 0xffffff, side * 14.37, y, v, pitch - 1.32, 1.99, 1, turn)
        box(side * 14.28, y - 1.03, v, 0.28, 0.14, pitch - 1.13, stone)
        if (rnd() < 0.48) {
          box(side * 13.97, y - 1.17, v + side * 1.8, 0.43, 0.69, 1.18, 0xcfc7b9)
          box(side * 13.74, y - 1.16, v + side * 1.79, 0.04, 0.48, 0.73, 0x898784)
        }
      }
      if (rnd() < 0.42) {
        const color = [0xb5432f, 0x386962, 0x324d6b, 0xe6ba62][i % 4]
        box(side * 13.61, 2.93, v, 1.67, 0.12, pitch - 0.48, color, white, true)
        box(side * 12.82, 2.78, v, 0.1, 0.25, pitch - 0.48, color)
      }
      if (rnd() < 0.38) {
        const centerU = side * 13.55
        const at = v + side * (pitch * 0.5 - 0.33)
        box(centerU, 4.24, at, 1.53, 1.08, 0.19, 0x312c29)
        for (const s of sides)
          sign(
            signs[i].slice(-2),
            centerU,
            4.24,
            at + 0.1 * s,
            1.46,
            1,
            s < 0 ? Math.PI : 0,
            '#ffe7a4',
            palette[i % palette.length],
          )
      }
    }
    if (from === -146 && side === 1)
      sign('轩华奥斯卡影城', side * 14.25, 8.58, center, 13.4, 1.64, turn, '#ffd85e', '#462632')
  }
  const faces = new T.BufferGeometry()
  faces.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  faces.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  faces.setIndex(indices)
  faces.computeVertexNormals()
  const shops = new T.Mesh(faces, frontage)
  shops.receiveShadow = true
  group.add(shops)
  callbacks.push(({ night }) => {
    frontage.emissiveIntensity = 0.08 + 0.82 * night
    windows.emissive.set(0x675341).multiplyScalar(night * 0.35)
  })
}

// The steel arch at Kaiyuan Avenue has five illuminated characters, mirror
// dragons, a lattice spine, and a pair of tall advertising piers on each side.
function archOrnaments(c) {
  c.translate(1024, 143)
  for (const s of sides) {
    c.save()
    c.scale(s, 1)
    c.translate(520, 5)
    c.strokeStyle = '#ffae22'
    c.fillStyle = '#ffce38'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.lineWidth = 28
    c.beginPath()
    c.moveTo(-44, 11)
    c.bezierCurveTo(-47, -56, 78, -68, 72, 8)
    c.bezierCurveTo(62, 95, 142, 59, 186, -15)
    c.bezierCurveTo(242, -88, 294, 74, 357, 0)
    c.stroke()
    c.lineWidth = 7
    c.strokeStyle = '#fff48b'
    c.stroke()
    for (const [x, y, a] of [
      [-14, -40, -0.4],
      [69, -11, 0.5],
      [122, 47, -0.25],
      [226, -26, 0.6],
      [265, -8, 0.6],
    ]) {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      for (let j = 0; j < 4; j++) {
        c.beginPath()
        c.moveTo(-12 + j * 12, 0)
        c.lineTo(-1 + j * 12, -28 - (j % 2) * 9)
        c.lineTo(j * 12 + 4, 0)
        c.fill()
      }
      c.restore()
    }
    c.beginPath()
    c.moveTo(-47, -21)
    for (const [x, y] of [
      [-79, -55],
      [-71, -18],
      [-113, -5],
      [-119, 11],
      [-85, 14],
      [-101, 23],
      [-71, 34],
      [-31, 18],
      [3, 28],
      [-22, 0],
      [-13, -34],
    ])
      c.lineTo(x, y)
    c.closePath()
    c.fill()
    c.lineWidth = 5
    c.beginPath()
    c.moveTo(-80, 10)
    c.bezierCurveTo(-127, 43, -88, 59, -137, 68)
    c.moveTo(-47, -6)
    c.quadraticCurveTo(-20, -60, 18, -65)
    c.stroke()
    c.fillStyle = '#4a2d15'
    c.fillRect(-75, -7, 11, 8)
    c.restore()
  }
  c.font = '900 134px ' + lettering
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  ;[...'龙祥商业街'].forEach((ch, i) => {
    const x = (i - 2) * 164
    c.fillStyle = '#991c16'
    c.strokeStyle = '#953022'
    c.lineWidth = 2
    c.beginPath()
    c.ellipse(x, 0, 80, 74, 0, 0, tau)
    c.fill()
    c.stroke()
    c.fillRect(x - 25, -80, 50, 160)
    const bronze = c.createLinearGradient(0, -45, 0, 63)
    bronze.addColorStop(0, '#ffec75')
    bronze.addColorStop(1, '#ff9b0e')
    c.fillStyle = bronze
    c.shadowColor = '#210708'
    c.shadowBlur = 6
    c.shadowOffsetY = 3
    c.fillText(ch, x, 8, 134)
    c.shadowBlur = c.shadowOffsetY = 0
  })
}
function southArch({ box, flat, shadow, white, place, sign, callbacks }) {
  const map = texture(2048, 288, archOrnaments)
  const gold = lambert(map, { alphaTest: 0.32, emissive: 0xffffff, emissiveMap: map })
  const neon = lambert(null, { emissive: 0xb6edff })
  const archHeight = (u) => 9.42 - 0.042 * u * u
  const strip = new T.PlaneGeometry(20.8, 2.95, 96, 1)
  const pos = strip.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + archHeight(pos.getX(i)))
  const curve = new T.CatmullRomCurve3(
    Array.from({ length: 43 }, (_, i) => new T.Vector3((i - 21) * 0.5, archHeight((i - 21) * 0.5), 0)),
  )
  const beam = new T.TubeGeometry(curve, 64, 0.068, 5, false)
  const girder = new T.BoxGeometry(0.061, 1.56, 0.075)
  const brace = girder.clone().rotateZ(0.37)
  const cross = new T.BoxGeometry(0.085, 0.085, 1.45)
  for (const s of sides) {
    place(strip, gold, 0xffffff, 0, 0, archAt + s * 0.79, 1, 1, 1, s < 0 ? Math.PI : 0)
    for (const height of [-0.68, -0.25, 0.25, 0.68]) {
      place(beam, neon, 0x73787b, 0, height, archAt + s * 0.68, 1, 1, 1)
    }
    for (let i = -16; i <= 16; i++) {
      const u = i * 0.615
      place(girder, white, metal, u, archHeight(u), archAt + s * 0.65, 1, 1, 1)
      place(brace, white, metal, u + 0.28, archHeight(u + 0.28), archAt + s * 0.65, 1, 1, 1)
      place(cross, white, metal, u, archHeight(u) + s * 0.65, archAt, 1, 1, 1)
    }
    const u = s * 10.4
    box(u, 2.23, archAt, 2.2, 4.46, 2.04, 0x86342c, white, true)
    box(u, 0.27, archAt, 2.48, 0.54, 2.35, 0x594744)
    box(u, 4.44, archAt, 2.53, 0.47, 2.36, 0xb18440)
    box(u, 4.74, archAt, 2.82, 0.21, 2.59, 0x594331)
    box(u, 4.91, archAt, 2.61, 0.16, 2.41, 0x916a3c)
    for (const other of sides) {
      box(u + other * 0.97, 2.26, archAt, 0.1, 3.8, 2.17, 0xecc370)
      box(u, 2.47, archAt + other * 1.04, 1.63, 2.88, 0.08, 0xb54727)
      for (const [i, ch] of [...'龙祥街'].entries())
        sign(
          ch,
          u,
          3.26 - i * 0.78,
          archAt + other * 1.09,
          1.17,
          0.77,
          other > 0 ? 0 : Math.PI,
          '#ffe58f',
          '#b54727',
        )
    }
    shadow(u, archAt, 5, 4)
    for (const v of [archAt + 2.6, archAt + 6.6]) {
      box(s * 4.4, 0.35, v, 0.19, 0.7, 0.19, metal)
      box(s * 4.4, 0.57, v, 0.2, 0.08, 0.2, 0xf5c345)
    }
  }
  for (let i = -10; i <= 10; i++) flat(i * 0.84, archAt + 11, 0.52, 3.6, 0xe2ddd1)
  callbacks.push(({ night }) => {
    neon.emissiveIntensity = 0.018 + night * 0.92
    gold.emissiveIntensity = 0.18 + night * 1.55
  })
}

function marketLights({ place, ground, callbacks }) {
  const pool = lambert(
    texture(96, 96, (c) => {
      const glow = c.createRadialGradient(48, 48, 0, 48, 48, 48)
      glow.addColorStop(0, '#ffd899')
      glow.addColorStop(0.58, 'rgba(255,164,92,.42)')
      glow.addColorStop(1, 'rgba(250,145,78,0)')
      c.fillStyle = glow
      c.fillRect(0, 0, 96, 96)
    }),
    {
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -10,
      emissive: 0xffddaa,
    },
  )
  pool.emissiveMap = pool.map
  const lit = lambert(null, { emissive: 0xffc97e })
  callbacks.push(({ night, hour = 12 }) => {
    const on = Math.max(night, T.MathUtils.smoothstep(hour, 16.7, 18.3) * 0.52)
    pool.opacity = 0.44 * on
    lit.emissiveIntensity = 0.1 + 1.7 * on
  })
  return { lit, glow: (u, v, size) => place(ground, pool, 0xffd7b8, u, 0.027, v, size, 1, size) }
}

function stalls({ box, place, shadow, white, sign }, { lit, glow }) {
  const menus = [
    '烤面筋',
    '炒酸奶',
    '热卤',
    '梅花糕',
    '手打柠檬茶',
    '炸串',
    '烤冷面',
    '夹馍',
    '铁板豆腐',
    '炒凉粉',
    '糖葫芦',
    '酸辣粉',
  ]
  const bowl = new T.SphereGeometry(0.5, 7, 4)
  const shell = new T.CylinderGeometry(0.13, 0.5, 1, 8)
  const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 8).rotateZ(halfPi)
  const roof = sides.map((s) => new T.BoxGeometry(1.05, 0.085, 3.18).rotateZ(-s * 0.36))
  for (const [i, { u, v }] of vendors.entries()) {
    const side = Math.sign(u)
    const color = palette[(i * 3 + 2) % 8]
    box(u, 0.61, v, 1.51, 0.79, 2.78, color, white, true)
    box(u, 1.055, v, 1.69, 0.13, 2.86, stone)
    box(u, 1.82, v, 1.5, 0.065, 2.75, 0x706957)
    for (const s of sides) {
      const outer = v + s * 1.29
      for (const t of sides) {
        box(u + t * 0.68, 1.74, outer, 0.065, 1.7, 0.065, 0x524941)
        place(wheel, white, 0x393430, u + t * 0.73, 0.21, v + s * 1.06, 0.4, 0.14, 0.4)
      }
      if (i % 4) place(roof[s < 0 ? 0 : 1], white, color, u + s * 0.5, 2.61, v, 1, 1, 1)
      box(u, 2.29, outer, 1.78, 0.53, 0.18, color)
      sign(
        menus[i % menus.length],
        u,
        2.29,
        outer + s * 0.102,
        1.75,
        0.48,
        s > 0 ? 0 : Math.PI,
        '#fff6d8',
        color,
      )
    }
    box(u, 2.36, v, 1.92, 0.17, 3.07, color)
    box(u, 2.13, v, 0.35, 0.08, 2.63, 0xffedb5, lit)
    if (!(i % 4)) place(shell, white, color, u, 2.63, v, 3.45, 0.64, 3.45)
    for (let k = 0; k < 4; k++) {
      const p = v + k * 0.57 - 0.86
      box(u, 1.17, p, 0.86, 0.14, 0.47, 0x796044)
      for (let j = 0; j < 3; j++)
        place(
          bowl,
          white,
          [0xe7862b, 0x8e4729, 0xc8482e, 0xe2c887][(i + k + j) % 4],
          u + (j - 1) * 0.21,
          1.28,
          p,
          0.24,
          0.17,
          0.22,
        )
    }
    sign(menus[i % menus.length], u - side * 0.77, 0.66, v, 2.44, 0.58, -side * halfPi, '#fff7d6', color)
    glow(u - side * 0.98, v, 7.5)
    shadow(u, v, 3.6, 4.2)
  }
}

function bikes({ place, white, shadow }) {
  const rnd = random(71)
  const tire = new T.TorusGeometry(0.24, 0.062, 5, 10).rotateY(halfPi)
  const body = new T.SphereGeometry(0.5, 7, 4)
  const slant = new T.BoxGeometry(0.09, 0.62, 0.08).rotateX(-0.21)
  for (const { u, v } of parking) {
    const side = Math.sign(u)
    for (let i = -3; i <= 3; i++) {
      const center = v + i * 0.78
      const turn = -side * halfPi + (rnd() - 0.5) * 0.24
      const color = [0x3b8890, 0x329eaf, 0xe2cbd8, 0x4abdbc, 0xc45541, 0xe9e9dd][Math.floor(rnd() * 6)]
      function part(shape, tint, y, z, w, h, d) {
        place(shape, white, tint, u + Math.sin(turn) * z, y, center + Math.cos(turn) * z, w, h, d, turn)
      }
      for (const wheelZ of [-0.58, 0.58]) part(tire, 0x303233, 0.28, wheelZ, 1, 1, 1)
      part(body, color, 0.48, -0.4, 0.48, 0.41, 0.82)
      part(body, 0x443832, 0.69, -0.38, 0.42, 0.18, 0.81)
      part(body, color, 0.31, 0.12, 0.43, 0.17, 1.12)
      part(slant, metal, 0.71, 0.54, 1, 1, 1)
      part(body, color, 0.92, 0.49, 0.43, 0.26, 0.29)
      part(body, 0xffecb2, 0.91, 0.61, 0.19, 0.16, 0.07)
      part(body, 0x413b32, 0.97, 0.45, 0.72, 0.07, 0.07)
    }
    shadow(u, v, 3.7, 9)
  }
}

function avenue({ box, flat, place, sign, shadow, white, callbacks }, { lit, glow }) {
  const rnd = random(87)
  const treeMat = lambert(null)
  const leaves = new T.IcosahedronGeometry(0.5, 1)
  const pole = new T.CylinderGeometry(0.5, 0.5, 1, 7)
  for (const { u, v } of streetTrees) {
    const side = Math.sign(u)
    box(u, 0.08, v, 1.4, 0.2, 1.4, tile)
    box(u, 0.18, v, 1.2, 0.04, 1.2, 0x645339)
    const h = 5 + rnd() * 0.8
    place(pole, white, 0x624533, u, h / 2, v, 0.28, h, 0.28, 0, true)
    for (let k = 0; k < 6; k++) {
      const a = (k * tau) / 6
      const scale = 3.67 + rnd() * 0.83
      const shade = new T.Color().setScalar(0.69 + rnd() * 0.45)
      place(
        leaves,
        treeMat,
        shade,
        u + Math.cos(a) * 1.48,
        h + 1.23 + rnd() * 1.75,
        v + Math.sin(a) * 1.65,
        scale,
        scale,
        scale,
        a,
        true,
      )
    }
    shadow(u, v, 10, 9)
    place(pole, white, metal, u - side * 0.53, 3.37, v + 0.34, 0.119, 6.74, 0.119)
    box(u - side * 1.53, 6.66, v + 0.34, 2, 0.118, 0.128, metal)
    box(u - side * 2.7, 6.64, v + 0.34, 0.93, 0.21, 0.53, metal)
    box(u - side * 2.75, 6.52, v + 0.34, 0.86, 0.06, 0.47, 0xffedde, lit)
    glow(u - side * 2.92, v, 14)
  }
  for (const s of sides) {
    const u = s * 6
    for (const [a, b] of s > 0
      ? [
          [-145, -2],
          [18, 278],
        ]
      : [[-145, 278]]) {
      flat(u, (a + b) * 0.5, 0.11, b - a, 0xcac6bd)
      box(u + s * 0.064, -0.074, (a + b) * 0.5, 0.16, 0.22, b - a, 0xc5c1b6)
    }
    for (const v of [-10, 243]) {
      const x = u + s * 2.82
      place(pole, white, metal, x, 1.8, v, 0.11, 3.6, 0.11)
      box(x, 3.46, v, 2.1, 0.75, 0.16, 0x276ba2)
      for (const d of sides)
        sign('龙祥街', x, 3.46, v + d * 0.084, 2.03, 0.69, d === 1 ? 0 : Math.PI, '#f8f6df', '#276ba2')
    }
  }
  callbacks.push(({ season, snow }) => {
    treeMat.color
      .set([0x79a74d, 0x44784c, 0xa99839, 0x726f55][season])
      .lerp(new T.Color(0xe4eeed), snow * 0.8)
  })
}

function serviceKiosk({ box, sign, shadow, white }, { lit }) {
  // The Luolong district's rider rest stop is represented as a compact,
  // illuminated shelter beside the street, with a bench and bicycle rack.
  const u = 5.35
  const v = -67
  box(u, 1.48, v, 4.9, 2.96, 3.25, 0xf3eee1, white, true)
  box(u, 3.12, v, 5.25, 0.22, 3.55, 0x477c78, white, true)
  box(u, 1.72, v - 1.67, 4.32, 1.58, 0.18, 0x91b9ae)
  box(u, 1.77, v - 1.78, 4.12, 1.26, 0.16, 0x315d62)
  for (const x of [-1.8, 0, 1.8]) box(u + x, 1.78, v - 1.86, 0.08, 1.2, 0.08, 0xd9e1d6)
  sign('蜂聚之家', u, 2.96, v - 1.77, 3.28, 0.62, 0, '#fff4cb', '#43756d')
  box(u, 0.58, v + 1.72, 3.9, 0.12, 0.58, 0x805841)
  for (const x of [-1.35, 1.35]) box(u + x, 0.28, v + 1.72, 0.12, 0.56, 0.18, 0x4f5551)
  for (const x of [-2.2, -1.1, 0, 1.1, 2.2]) box(u + x, 0.56, v + 2.2, 0.62, 0.08, 0.08, 0x4b8e8b)
  box(u, 3.03, v - 1.72, 3.95, 0.08, 0.09, 0xffe5a8, lit, false)
  shadow(u, v, 7.2, 6.1)
}

export function streetScene(campus) {
  westEntrance(campus)
  const group = new T.Group()
  group.name = '龙祥商业街'
  campus.group.add(group)
  const street = local(makeBatch(group))
  const lights = marketLights(street)
  shopBuildings(street)
  southArch(street)
  stalls(street, lights)
  bikes(street)
  avenue(street, lights)
  serviceKiosk(street, lights)
  const update = street.finish()
  campus.callbacks.push((state) => {
    const camera = state.camera.position
    const distance = Math.hypot(camera.x - 24, camera.z - 1110)
    // Keep the street visible from the west gate, nearby campus paths, and all
    // overhead filming positions. At ground level the distance gate saves a
    // little fill work while the drone always sees the complete street.
    group.visible = state.airborne || distance < 780
    if (group.visible) update(state)
  })
}
