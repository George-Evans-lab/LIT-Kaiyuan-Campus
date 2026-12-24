import { MathUtils } from 'three'
import { isFree } from './atlas.js'
import { speedLimits } from './trips.js'

const profiles = {
  bike: { acceleration: 3.6, drag: 1.8, steering: 1.87 },
  ebike: { acceleration: 5.2, drag: 2.6, steering: 1.64 },
  car: { acceleration: 6.2, drag: 3.4, steering: 1.25 },
}
function towards(value, target, amount) {
  return value + Math.sign(target - value) * Math.min(Math.abs(target - value), amount)
}

// Keep the capsule on the walkable side of a wall even at driving speed.
function move(state, dx, dz) {
  const free = state.room ? state.room.canStep : (x, z) => isFree(x, z, state.mode)
  const count = Math.ceil(Math.hypot(dx, dz) / 0.2)
  for (let i = 0; i < count; i++) {
    const x = state.x + dx / count,
      z = state.z + dz / count
    if (free(x, z)) {
      state.x = x
      state.z = z
    } else if (Math.abs(dx) > 0.00001 && free(x, state.z)) state.x = x
    else if (Math.abs(dz) > 0.00001 && free(state.x, z)) state.z = z
    else {
      state.speed = 0
      break
    }
  }
}
export function moveGround(state, dt, input) {
  const { forward, side, turn, boost, brake } = input
  state.yaw += turn * dt * 1.72
  let shift = 0,
    speed = 0
  if (state.mode === 'walk') {
    const stride = state.room ? (boost ? 3.8 : 2.1) : boost ? 6.8 : speedLimits.walk
    speed = forward * stride
    shift = side * stride
    state.speed = Math.hypot(shift, speed) * (forward < 0 ? -1 : 1)
    if (state.jump > 0 || state.y > 0) {
      state.jump -= 16 * dt
      state.y = Math.max(0, state.y + state.jump * dt)
      if (!state.y) state.jump = 0
    }
  } else {
    const { acceleration, drag, steering } = profiles[state.mode]
    const maximum = speedLimits[state.mode] * (boost ? 1.34 : 1)
    const target = maximum * forward * (forward < 0 ? 0.42 : 1)
    const decel = brake || state.speed * forward < 0 ? 13 : forward ? acceleration : drag
    state.speed = towards(state.speed, brake ? 0 : target, decel * dt)
    state.yaw += side * dt * steering * (state.speed < 0 ? -1 : 1)
    speed = state.speed
  }
  const s = Math.sin(state.yaw),
    c = Math.cos(state.yaw)
  move(state, (speed * s + shift * c) * dt, (-speed * c + shift * s) * dt)
}

export function positionCamera(camera, state, options, zoom, photo) {
  const { x, y, z, mode, yaw, pitch, room } = state
  const drone = mode === 'drone'
  const inside = !!room
  const first = options.first || drone || photo
  const vertical = camera.aspect < 0.85 ? 70 : drone ? 54 : 59
  const fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(vertical * 0.5)) / zoom))
  // Spend depth precision on distant facades and paving as the drone climbs.
  const near = drone ? MathUtils.clamp(y * 0.04, 0.2, 8) : 0.08
  if (fov !== camera.fov || near !== camera.near) {
    camera.fov = fov
    camera.near = near
    camera.updateProjectionMatrix()
  }
  const eye = { walk: options.gender === 'male' ? 1.62 : 1.53, bike: 1.52, ebike: 1.49, car: 1.21, drone: 0 }[
    mode
  ]
  if (first) {
    camera.position.set(x, y + eye, z)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    return true
  }
  const negativeLook = inside ? 0.16 : mode === 'car' ? 0.24 : 0.185
  const tilt = MathUtils.clamp(pitch - negativeLook, -1.25, 0.27)
  const length = mode === 'car' ? 8.6 : inside ? 3.96 : mode === 'walk' ? 5.45 : 5.75
  const offsetX = -Math.sin(yaw) * Math.cos(tilt)
  const offsetZ = Math.cos(yaw) * Math.cos(tilt)
  let depth = length
  for (let d = 0.18; d < length; d += 0.22) {
    const px = x + d * offsetX,
      pz = z + d * offsetZ
    if (!(inside ? room.canStep(px, pz) : isFree(px, pz))) {
      depth = Math.max(0, d - 0.26)
      break
    }
  }
  if (depth < 0.87) {
    camera.position.set(x, y + eye, z)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    return true
  }
  const baseHeight = mode === 'car' ? 1.28 : 1.38
  camera.position.set(
    x + depth * offsetX,
    Math.max(0.45, baseHeight + y - depth * Math.sin(tilt) + depth * 0.125),
    z + depth * offsetZ,
  )
  camera.rotation.set(tilt, -yaw, 0, 'YXZ')
  return false
}
