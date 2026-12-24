import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { buildings, campus, inPolygon, library, extraRoofs } from './atlas.js'
const roofs = [...buildings, ...extraRoofs]

const { clamp, lerp, smoothstep } = MathUtils
const downward = -Math.PI / 2 + 0.0001
const launchShot = [875, 59, 751, 768, 8, 701]
const route = [
  // Camera position, then its point of interest, both in metres.
  launchShot,
  [869, 71, 849, 749, 11, 814],
  [824, 97, 996, 685, 13, 862],
  [590, 134, 1018, 502, 8, 775],
  [394, 118, 866, 474, 10, 699],
  [388, 95, 637, 542, 10, 605],
  [514, 92, 459, 695, 8, 509],
  [710, 106, 291, 844, 6, 425],
  [945, 128, 353, 798, 6, 531],
  [983, 178, 521, 601, 9, 699],
  [922, 92, 639, 772, 9, 703],
]
const tourPosition = new CatmullRomCurve3(
  route.map(([x, y, z]) => new Vector3(x, y, z)),
  true,
)
const tourSubject = new CatmullRomCurve3(
  route.map((p) => new Vector3(...p.slice(3))),
  true,
)
const duration = tourPosition.getLength() / 23

// A small margin allows filming the gates from outside the perimeter. The
// decorative skyline starts further out than the camera can travel.
const flightArea = campus.map(([x, z], i) => [505 + (x - 505) * 1.1 - ([0,5,6,7].includes(i)?42:0), 710 + (z - 710) * 1.1])

function roofDistance(x,z,b) {
  const a = b.angle || 0
  const cos = Math.cos(a), sin = Math.sin(a)
  const dx = x-b.x, dz = z-b.z
  const u = Math.max(0, Math.abs(dx*cos-dz*sin) - b.w/2)
  const v = Math.max(0, Math.abs(dx*sin+dz*cos) - b.d/2)
  return Math.hypot(u,v)
}

function edgeDistance(x, z) {
  let closest = Infinity
  for (let i = 0; i < flightArea.length; i++) {
    const [ax, az] = flightArea[i]
    const [bx, bz] = flightArea[(i + 1) % flightArea.length]
    const dx = bx - ax,
      dz = bz - az
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
    closest = Math.min(closest, Math.hypot(x - ax - t * dx, z - az - t * dz))
  }
  return closest
}

function pointCamera(pose, x, y, z) {
  const dx = x - pose.x,
    dz = z - pose.z
  pose.yaw = Math.atan2(dx, -dz)
  pose.pitch = Math.atan2(y - pose.y, Math.hypot(dx, dz))
}

function orbitSubject(x, z) {
  const libraryRadius = Math.hypot(x - library.x, z - library.z)
  const subject = { x: library.x, z: library.z, y: 11, radius: 105 }
  let nearest = libraryRadius - library.outer
  for (const b of roofs) {
    const distance = roofDistance(x,z,b)
    if (distance >= nearest) continue
    nearest = distance
    if (b.type === 'guard' && b.name?.startsWith('东门')) {
      Object.assign(subject, { x: 962, z: 700, y: 3, radius: 40 })
    } else {
      Object.assign(subject, { x: b.x, z: b.z, y: b.h / 2, radius: Math.hypot(b.w, b.d) * 0.79 + 19 })
    }
  }
  // Shorten the arc near the perimeter. Taking manual control halfway round
  // a building must always leave the camera inside the free-flight area.
  subject.radius = Math.min(subject.radius, edgeDistance(subject.x, subject.z) - 1.5)
  return subject
}

// Expand each roof's footprint with a shallow ramp so forward travel begins
// climbing before the drone reaches a wall. Stay up after clearing the roof.
function clearance(x, z) {
  let min = 5
  const ring = Math.hypot(x - library.x, z - library.z)
  const angle = Math.atan2(z - library.z, x - library.x)
  const radialGap = Math.max(0, ring - library.outer, library.inner - ring)
  const angularGap = Math.max(0, library.start - Math.abs(angle)) * library.inner
  const libraryGap = Math.hypot(radialGap, angularGap)
  min = Math.max(min, 28 - 0.85 * Math.max(0, libraryGap - 1.5))
  min = Math.max(min, 22 - Math.hypot(x - 906, z - 700))
  for (const b of roofs) {
    const distance = Math.max(0,roofDistance(x,z,b)-1)
    min = Math.max(min, b.h + 5.2 - 0.82 * distance)
  }
  return min
}

function interpolateAngle(start, end, rate) {
  const d = end - start
  return start + Math.atan2(Math.sin(d), Math.cos(d)) * rate
}

export function createFlight(state) {
  let mode = 'free'
  let elapsed = 0
  let subject, origin, takeoff
  const camera = new Vector3()
  const aim = new Vector3()
  const velocity = new Vector3()
  const desired = new Vector3()

  function select(next) {
    if (!['free', 'top', 'orbit', 'tour'].includes(next)) return
    mode = next
    elapsed = 0
    takeoff = 0
    velocity.set(0, 0, 0)
    state.speed = 0
    if (mode === 'free') return
    const { x, y, z, yaw, pitch } = state
    origin = { x, y, z, yaw, pitch }
    if (mode === 'orbit') {
      subject = orbitSubject(x, z)
      subject.angle = Math.atan2(z - subject.z, x - subject.x)
    }
  }

  function launch(fromMenu = false) {
    select('free')
    if (fromMenu) {
      const [x, y, z, tx, ty, tz] = launchShot
      Object.assign(state, { x, y, z })
      pointCamera(state, tx, ty, tz)
    } else {
      state.y = Math.max(5, (state.y || 0) + 2)
      state.pitch = -0.23
      takeoff = Math.max(18, clearance(state.x, state.z))
    }
  }

  function look(dx, dy) {
    if (!dx && !dy) return
    if (mode !== 'free') select('free')
    state.yaw += dx
    state.pitch = clamp(state.pitch - dy, downward, 1.39)
  }

  function fly(dt, forward, side, lift, boost) {
    const speed = (boost ? 40 : 16) / Math.max(1, Math.hypot(forward, side))
    const sin = Math.sin(state.yaw),
      cos = Math.cos(state.yaw)
    desired.set(
      (forward * sin + side * cos) * speed,
      lift * (boost ? 24 : 12),
      (side * sin - forward * cos) * speed,
    )
    velocity.lerp(desired, 1 - Math.exp(-7 * dt))
    const x = state.x + velocity.x * dt
    const z = state.z + velocity.z * dt
    if (inPolygon(x, state.z, flightArea)) state.x = x
    if (inPolygon(state.x, z, flightArea)) state.z = z
    if (lift) takeoff = 0
    if (takeoff) {
      state.y = lerp(state.y, takeoff, 1 - Math.exp(-2.2 * dt))
      if (Math.abs(takeoff - state.y) < 0.05) takeoff = 0
    }
    state.y = clamp(state.y + velocity.y * dt, clearance(state.x, state.z), 320)
  }

  function automatic() {
    if (mode === 'top') {
      state.y = lerp(origin.y, Math.max(origin.y, 100), smoothstep(elapsed, 0, 2.1))
      state.pitch = lerp(origin.pitch, downward, smoothstep(elapsed, 0, 1.2))
      return
    }
    if (mode === 'orbit') {
      const a = subject.angle + elapsed * 0.135
      camera.set(
        subject.x + Math.cos(a) * subject.radius,
        31 + subject.radius * 0.31,
        subject.z + Math.sin(a) * subject.radius,
      )
      aim.set(subject.x, subject.y, subject.z)
    } else {
      const t = tourPosition.getUtoTmapping((elapsed / duration) % 1)
      tourPosition.getPoint(t, camera)
      tourSubject.getPoint(t, aim)
    }
    const blend = smoothstep(elapsed, 0, mode === 'tour' ? 2.65 : 2)
    state.x = lerp(origin.x, camera.x, blend)
    state.y = lerp(origin.y, camera.y, blend)
    state.z = lerp(origin.z, camera.z, blend)
    state.y = Math.max(state.y, clearance(state.x, state.z))
    const targetYaw = Math.atan2(aim.x - camera.x, camera.z - aim.z)
    const targetPitch = Math.atan2(aim.y - camera.y, Math.hypot(aim.x - camera.x, aim.z - camera.z))
    origin.targetYaw = interpolateAngle(origin.targetYaw ?? origin.yaw, targetYaw, 1)
    state.yaw = lerp(origin.yaw, origin.targetYaw, blend)
    state.pitch = lerp(origin.pitch, targetPitch, blend)
  }

  function step(dt, { forward = 0, side = 0, lift = 0, boost = false } = {}) {
    if (!(dt > 0)) return
    const { x, y, z } = state
    if (mode !== 'free' && (forward || side || lift)) select('free')
    elapsed += dt
    if (mode === 'free') fly(dt, forward, side, lift, boost)
    else automatic()
    state.speed = Math.hypot(state.x - x, state.y - y, state.z - z) / dt
  }
  return { launch, select, step, look, type: () => mode }
}
