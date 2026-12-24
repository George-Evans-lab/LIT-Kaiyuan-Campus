import assert from 'node:assert/strict'
import * as THREE from 'three'
import { buildings, pois } from '../src/atlas.js'
import { createFlight } from '../src/flight.js'
import { southGate } from '../src/world-south.js'
import { positionCamera } from '../src/movement.js'
import { kit } from '../src/world-kit.js'
import { southLayout, southX, southZ } from '../src/gates.js'

const finite = (values) => assert.ok(values.every(Number.isFinite))
assert.ok(buildings.length > 0)
for (const { x, z, w, d, h } of buildings) {
  finite([x, z, w, d, h])
  assert.ok(w > 0 && d > 0 && h > 0)
}

const entrances = [
  ['璁苑一号公寓', 130, 1097],
  ['璁苑二号公寓', 145, 1114],
  ['璁苑M', 153, 1165],
  ['璁苑N', 160, 1228],
  ['璁苑三', 208, 1250],
  ['璁苑四', 203, 1282],
]
for (const [name, x, z] of entrances) {
  assert.deepEqual(buildings.filter((b) => b.name === name).map((b) => b.door), [[x, z]], name)
  assert.deepEqual(pois.filter((p) => p.name === name).map(({ x: px, z: pz }) => [px, pz]), [[x, z]], name)
}
for (const old of [
  '德苑一号公寓', '德苑二号公寓', '德苑三号公寓',
  '德苑四号公寓', '德苑五号公寓', '德苑六号公寓',
]) assert.ok(!buildings.some((b) => b.name === old) && !pois.some((p) => p.name === old), old)
assert.equal(pois.filter((p) => p.name.includes('德苑')).length, 0)

const camera = new THREE.PerspectiveCamera(59, 16 / 9, 0.08, 2100)
for (const mode of ['free', 'top', 'orbit', 'tour']) {
  const state = { x: 875, y: 59, z: 751, yaw: 0, pitch: 0, mode: 'drone', speed: 0 }
  const flight = createFlight(state)
  flight.launch(true)
  flight.select(mode)
  for (let i = 0; i < 15; i++) flight.step(0.1, mode === 'free' ? { lift: 0.2 } : {})
  assert.equal(flight.type(), mode)
  finite([state.x, state.y, state.z, state.yaw, state.pitch])
  positionCamera(camera, state, { first: true, gender: 'male' }, 1, false)
  finite([...camera.position.toArray(), ...camera.projectionMatrix.elements])
  assert.equal(camera.near, THREE.MathUtils.clamp(state.y * 0.04, 0.2, 8))
}
const grounded = { x: 875, y: 0, z: 751, yaw: 0, pitch: 0, mode: 'walk' }
positionCamera(camera, grounded, { first: true, gender: 'male' }, 1, false)
assert.equal(camera.near, 0.08)
finite([...camera.position.toArray(), ...camera.projectionMatrix.elements])

const canvasContext = new Proxy({
  createLinearGradient: () => ({ addColorStop() {} }),
  createRadialGradient: () => ({ addColorStop() {} }),
}, {
  get: (target, key) => target[key] ?? (() => {}),
  set: (target, key, value) => ((target[key] = value), true),
})
const savedDocument = globalThis.document
const savedLoader = THREE.TextureLoader.prototype.load
globalThis.document = { createElement: () => ({ getContext: () => canvasContext }) }
THREE.TextureLoader.prototype.load = () => new THREE.Texture()

try {
  const scene = new THREE.Group()
  const builder = kit(scene)
  const boxes = []
  const addBox = builder.box
  builder.box = (...args) => {
    assert.equal(args.length, 7, 'gate boxes must remain axis-aligned')
    const [x, y, z, w, h, d, color] = args
    finite([x, y, z, w, h, d, color])
    assert.ok(w > 0 && h > 0 && d > 0 && Number.isInteger(color) && color > 0)
    boxes.push({ x: x - southX, y, z: z - southZ, w, h, d, angle: 0 })
    return addBox(...args)
  }
  southGate(builder)
  const update = builder.finish()
  update({ night: 0, snow: 0, wet: 0 })

  const header = boxes.filter((b) => b.x === 0 && b.y === 7.19 && b.z === 0)
  assert.deepEqual(header.map(({ w, h, d, angle }) => [w, h, d, angle]), [[39.33, 2.17, 8.55, 0]])
  assert.ok(boxes.every((b) => b.angle === 0), 'gate crossbars must stay axis-aligned')
  const supports = boxes.filter((b) => b.w === 0.96 && b.h === 6.5 && b.d === 1.04)
  assert.equal(supports.length, 12)
  for (const side of [-1, 1]) for (const face of [-1, 1]) for (const x of [
    southLayout.pillar, southLayout.wingStart + 0.53, southLayout.wingEnd - 0.53,
  ]) assert.ok(supports.some((b) => Math.abs(b.x - side * x) < 1e-4 &&
    Math.abs(b.z - face * (southLayout.front - 0.53)) < 1e-4))
  for (const child of scene.children) if (child.isInstancedMesh) {
    assert.ok(child.count <= child.instanceMatrix.count)
    for (let i = 0; i < child.count; i++) {
      const matrix = new THREE.Matrix4()
      child.getMatrixAt(i, matrix)
      finite(matrix.elements)
      assert.ok(matrix.determinant() > 0)
    }
  }
} finally {
  THREE.TextureLoader.prototype.load = savedLoader
  if (savedDocument === undefined) delete globalThis.document
  else globalThis.document = savedDocument
}

console.log('Campus geometry, names, flight camera and south gate checks passed.')
