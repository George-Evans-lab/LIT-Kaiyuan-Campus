import * as T from 'three'
import { asset } from './asset.js'
import { southLayout, southX, southZ } from './gates.js'
import { halfPi, lambert, random, texture } from './world-kit.js'

const sides = [-1, 1]
const red = 0x852d34
const wine = 0x5a1f2b
const dark = 0x411d26
const plaster = 0xf2e8d9
const granite = 0x938c85
const { pillar, wingStart, wingEnd, front, bedStart, bedEnd, railStart, railEnd } = southLayout

// A single closed ridge-to-eave section runs the width of the gate. The last
// few metres rise at each gable. All the end tiles follow the same curve.
function lift(x) {
  return 0.86 * Math.max(0, (Math.abs(x) - 17.3) / 2.7) ** 2
}

function roof({ group, callbacks, put, white }, box) {
  const profile = [
    [0, 11.75], [0.34, 11.75], [0.45, 11.15], [1.9, 10.31], [3.6, 9.58],
    [5.25, 9.19], [5.35, 8.98], [6.2, 8.89], [6.2, 8.62], [5.92, 8.62],
    [5.92, 8.41], [4.52, 8.29], [4.52, 7.32],
  ]
  const section = new T.Shape()
  section.moveTo(...profile[0])
  for (const [z, y] of profile.slice(1)) section.lineTo(z, y)
  for (const [z, y] of profile.slice(1).reverse()) section.lineTo(-z, y)
  section.closePath()
  const shape = new T.ExtrudeGeometry(section, { depth: 40, steps: 80, bevelEnabled: false })
    .rotateY(halfPi).translate(-20, 0, 0)
  const { position, normal, uv } = shape.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    position.setY(i, y + lift(x) * T.MathUtils.smoothstep(y, 7.32, 8.62))
    const nx = normal.getX(i), ny = normal.getY(i), nz = normal.getZ(i)
    const u = Math.abs(ny) > 0.75 ? x : Math.abs(nx) > 0.75 ? z : x
    const v = Math.abs(ny) > 0.75 ? z : Math.abs(nx) > 0.75 ? y : y
    uv.setXY(i, u / 2.56, v / 2.56)
  }
  shape.computeVertexNormals()
  const tiles = texture(512, 512, (ctx) => {
    const rand = random(517)
    for (let x = 0; x < 512; x += 64) {
      const rib = ctx.createLinearGradient(x, 0, x + 64, 0)
      for (const [t, color] of [[0,'#373333'], [.23,'#847976'], [.42,'#a0978c'], [.57,'#4b4645'], [1,'#645c59']])
        rib.addColorStop(t, color)
      ctx.fillStyle = rib
      ctx.fillRect(x, 0, 64, 512)
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = 'rgba(43,33,28,' + rand() * 0.18 + ')'
        ctx.fillRect(x, y, 64, 64)
        ctx.fillStyle = '#362e2c'
        ctx.fillRect(x, y, 64, 2)
      }
    }
  }, true)
  const material = lambert(tiles)
  const eave = new T.Mesh(shape, material)
  eave.position.set(southX, 0, southZ)
  eave.castShadow = eave.receiveShadow = true
  group.add(eave)
  callbacks.push(({ snow, wet }) => {
    material.color.setScalar(1 - 0.22 * wet)
    material.emissive.setHex(0xc8d0dc).multiplyScalar(snow * 0.42)
  })

  const cap = new T.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(halfPi)
  for (const side of sides) {
    for (let i = -62; i <= 62; i++) {
      const x = i * 0.32
      const y = lift(x)
      put(cap, white, i % 3 ? 0x807875 : 0x746c69, southX + x, 8.83 + y, southZ + 6.09 * side, 0.235, 0.235, 0.46)
      box(x, 8.36 + y, side * 5.53, 0.16, 0.26, 1.06, wine)
    }
    // The support under the projecting rafters ends inside the curved soffit.
    box(0, 8.23, side * 5.06, 35.2, 0.27, 0.45, dark)
    box(0, 8.47, side * 5.83, 35.1, 0.27, 0.25, red)
  }
}

function masonry(box) {
  const wing = (wingStart + wingEnd) / 2
  for (const side of sides) {
    box(side * wing, 3.12, 0, wingEnd - wingStart - 0.16, 6.24, 8.44, plaster)
    box(side * wing, 0.31, 0, wingEnd - wingStart, 0.62, 8.57, granite)
    // Park the folded grille in the gap between the front and back columns.
    for (let i = -10; i <= 10; i++)
      box(side * pillar, 2.9, i * 0.35, 0.42, 5.8, 0.055, 0x454144)
    for (const y of [0.36, 2.2, 4.4, 5.78]) box(side * pillar, y, 0, 0.46, 0.085, 7.25, 0x332f35)
  }
  box(0, 7.19, 0, 39.33, 2.17, 8.55, dark)
  for (const face of sides) {
    box(0, 6.32, face * 4.37, 39.36, 0.71, 0.6, red)
    box(0, 7.29, face * 4.36, 39.25, 1.25, 0.4, plaster)
    box(0, 7.36, face * 4.58, 39.3, 0.17, 0.19, wine)
    box(0, 8.04, face * 4.53, 39.4, 0.4, 0.7, wine)
    for (const side of sides) {
      const x = side * wing
      box(x, 3.09, face * 4.26, 4.66, 4.86, 0.16, wine)
      box(x, 3.51, face * 4.36, 4.31, 3.21, 0.1, 0x353039)
      for (let j = -8; j <= 8; j++) box(x + j * 0.26, 3.51, face * 4.43, 0.07, 3.32, 0.09, red)
      for (const y of [1.86, 3.15, 4.59, 5.19]) box(x, y, face * 4.47, 4.44, 0.1, 0.1, red)
      for (const u of [8.15, wing]) box(side * u, 7.25, face * 4.58, 0.27, 1.24, 0.13, red)
      for (const u of [pillar, wingStart + 0.53, wingEnd - 0.53]) {
        const px = side * u, z = face * (front - 0.53)
        box(px, 3.25, z, 0.96, 6.5, 1.04, red)
        box(px, 0.29, z, 1.06, 0.58, 1.06, granite)
        box(px, 0.63, z, 1.05, 0.15, 1.05, 0xb8aea2)
        box(px, 7.25, face * 4.41, 0.49, 1.41, 0.71, wine)
        // Stepped bracket sets carry the overhang at each pier.
        box(px, 6.93, face * 4.67, 0.65, 0.33, 0.48, wine)
        box(px, 7.25, face * 4.84, 1.1, 0.32, 0.57, red)
        box(px, 7.64, face * 4.97, 0.56, 0.52, 0.81, wine)
        box(px, 7.96, face * 5.02, 1.59, 0.28, 0.85, dark)
      }
    }
  }
}

function ornaments({ group, callbacks }, box) {
  const loader = new T.TextureLoader()
  function panel(file, width, height, y, z, cutout = false) {
    const map = loader.load(asset(file))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const mat = new T.MeshBasicMaterial({ map, alphaTest: cutout ? 0.5 : 0 })
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), mat)
    mesh.position.set(southX, y, southZ + z)
    group.add(mesh)
    callbacks.push(({ night }) => mat.color.setScalar(1 + night * 0.13))
    return mesh
  }
  box(0, 7.04, 4.75, 8.48, 2.13, 0.41, 0x351c20)
  panel('south-plaque.webp', 8.32, 2.03, 7.04, 4.98)
  const crest = panel('south-finial.webp', 2.62, 2.8, 12.19, 0.52, true)
  const rear = crest.clone()
  rear.rotation.y = Math.PI
  rear.position.z = southZ - 0.52
  group.add(rear)
  const core = new T.Mesh(
    new T.CylinderGeometry(1.03, 1.03, 1.01, 32).rotateX(halfPi),
    new T.MeshLambertMaterial({ color: 0xbe8738 }),
  )
  core.position.set(southX, 12.13, southZ)
  core.castShadow = true
  group.add(core)
}

function forecourt({ put, white, group, shade }, box) {
  const length = railEnd - railStart
  for (const y of [0.17, 0.56]) box(0, y, railStart + length / 2, 0.065, 0.065, length, 0xe9ece9)
  for (let i = 0; i <= 60; i++) {
    const t = railStart + i * length / 60
    if (i % 12 === 0) {
      box(0, 0.34, t, 0.12, 0.68, 0.12, 0xfaf9eb)
      box(0, 0.05, t, 0.24, 0.1, 0.31, 0x57575c)
    } else box(0, 0.35, t, 0.034, 0.39, 0.034, 0xf6f5f0)
  }
  const rand = random(617)
  const shrub = new T.IcosahedronGeometry(0.5, 1)
  const bedLength = bedEnd - bedStart, center = (bedStart + bedEnd) / 2
  for (const s of sides) {
    for (const [x, width, bedStart] of [
      [s * pillar, 1.86, 6.1],
      [s * (wingStart + 15.2) / 2, 15.2 - wingStart, 4.6],
    ]) {
      const bedLength = bedEnd - bedStart
      const bedCenter = (bedStart + bedEnd) / 2
      box(x, 0.21, bedCenter, width, 0.42, bedLength, 0xbaafa0)
      box(x, 0.43, bedCenter, width - 0.24, 0.05, bedLength - 0.24, 0x5a4937)
      shade(southX + x, southZ + bedCenter, width * 2.5, bedLength * 1.38)
      for (let i = 0; i < width * 16; i++) {
        const u = x + (rand() - 0.5) * (width - 1.16)
        const v = bedStart + 0.78 + rand() * (bedLength - 1.56)
        const h = 0.75 + rand() * 0.82
        const tint = [0x35593d, 0x476834, 0x5e7c3d, 0x425f46, 0x804c3c][i % 5]
        put(shrub, white, tint, southX + u, 0.35 + h * 0.31, southZ + v, 1.26, h, 1.58, rand() * Math.PI)
      }
    }
  }
  const traffic = texture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#2656a3'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = ctx.fillStyle = '#ffffff'
    ctx.lineWidth = 5
    ctx.strokeRect(5, 5, w - 10, h - 10)
    ctx.font = 'bold 68px "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    for (const [j, line] of ['校外车辆', '东门出入'].entries())
      for (let i = 0; i < 4; i++) ctx.fillText(line[i], 72 + j * 112, 84 + i * 87)
  })
  box(pillar, 1.28, bedEnd - 0.06, 0.08, 2.56, 0.08, 0x444347)
  box(pillar, 2.15, bedEnd, 0.87, 1.3, 0.07, 0x646c72)
  const sign = new T.Mesh(new T.PlaneGeometry(0.84, 1.26), lambert(traffic))
  sign.position.set(southX + pillar, 2.15, southZ + bedEnd + 0.045)
  group.add(sign)
}

export function southGate(kit) {
  // The facade faces +Z. Keep horizontal woodwork aligned with the openings.
  const box = (x, y, z, w, h, d, color) => kit.box(southX + x, y, southZ + z, w, h, d, color)
  masonry(box)
  roof(kit, box)
  ornaments(kit, box)
  forecourt(kit, box)
  kit.shade(southX, southZ, 46, 17)
}
