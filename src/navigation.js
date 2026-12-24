import { isFree } from './atlas.js'
import { findRoute } from './path.js'
import { rooms, speedLimits } from './trips.js'

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

function clear(a, b, allowed) {
  const steps = Math.max(1, Math.ceil(distance(a, b) / 0.15))
  for (let i = 1; i <= steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps
    const z = a[1] + ((b[1] - a[1]) * i) / steps
    if (!allowed(x, z)) return false
  }
  return true
}

// Follow the furnished corridor from the entrance. After a manual detour,
// reconnect from the nearest clear aisle, avoiding shelves, tables and walls.
function indoorPath(start, room) {
  const { goal, route, canStep } = room
  if (distance(start, route[0]) < 0.05) return [start, ...route.slice(1)]
  for (let i = route.length - 1; i >= 0; i--) {
    if (clear(start, route[i], canStep)) return [start, ...route.slice(i)]
  }
  const candidates = [{ point: start, parent: null }]
  const visited = new Set([0])
  for (let i = 0; i < candidates.length && i < 18000; i++) {
    const node = candidates[i]
    const [x, z] = node.point
    if (clear(node.point, goal, canStep)) {
      const path = [goal]
      for (let next = node; next; next = next.parent) path.push(next.point)
      return path.reverse()
    }
    for (const [dx, dz] of [
      [0, -0.3],
      [0.3, 0],
      [-0.3, 0],
      [0, 0.3],
    ]) {
      const q = [x + dx, z + dz]
      const key = Math.round((q[0] - start[0]) / 0.3) + 256 * Math.round((q[1] - start[1]) / 0.3)
      if (visited.has(key) || !canStep(...q)) continue
      visited.add(key)
      candidates.push({ point: q, parent: node })
    }
  }
  return []
}

function closestSegment(position, points, first) {
  let segment = first,
    deviation = Infinity
  for (let i = first; i < points.length; i++) {
    const start = points[i - 1],
      end = points[i]
    const dx = end[0] - start[0],
      dz = end[1] - start[1]
    const f = ((position[0] - start[0]) * dx + (position[1] - start[1]) * dz) / (dx * dx + dz * dz || 1)
    const t = Math.max(0, Math.min(1, f))
    const delta = Math.hypot(position[0] - start[0] - dx * t, position[1] - start[1] - dz * t)
    if (delta < deviation) {
      segment = i
      deviation = delta
    }
  }
  return { segment, deviation }
}

export function createNavigation({ state, notify, enterRoom, changeMode }) {
  let target = null,
    remaining = [],
    automatic = false
  let path = [],
    next = 1,
    rerouteDelay = 0,
    lastMode,
    lastRoom
  let switching = false
  const position = () => [state.x, state.z]
  const allowed = (x, z) => (state.room ? state.room.canStep(x, z) : isFree(x, z, state.mode))
  const label = () => (state.room ? rooms[state.room.id] || target.name : target.name)

  function stop() {
    if (switching) return
    if (automatic) state.speed = 0
    target = null
    remaining = []
    automatic = false
    path = []
  }

  function recalibrate() {
    if (!target || switching) return
    if (state.mode === 'drone' || (state.room && state.room.id !== target.indoor)) {
      stop()
      return
    }
    lastMode = state.mode
    lastRoom = state.room
    path = state.room
      ? indoorPath(position(), state.room)
      : findRoute(position(), [target.x, target.z], state.mode)
    if (path.length < 2) {
      notify('暂时无法规划前往' + label() + '的路线')
      stop()
      return
    }
    next = 1
    rerouteDelay = 0.65
  }

  function begin(destination, auto = false, stops = []) {
    target = destination
    remaining = [...stops]
    automatic = auto
    state.speed = 0
    recalibrate()
    return !!target
  }

  function toggle() {
    if (!target) return false
    state.speed = 0
    automatic = !automatic
    if (automatic) recalibrate()
    return automatic
  }

  // Scene/mode changes may normally cancel navigation. Keep this leg alive
  // only when the change originates from this route's own hand-off.
  function transition(change) {
    switching = true
    try {
      change()
    } finally {
      switching = false
    }
    recalibrate()
  }

  function arrive() {
    state.speed = 0
    if (remaining.length) {
      target = remaining.shift()
      notify('下一站 · ' + target.name)
      recalibrate()
      return
    }
    if (state.mode !== 'walk') {
      transition(() => changeMode('walk'))
      if (state.mode !== 'walk') return stop()
      if (target) notify('已停靠，步行前往' + target.name)
      return
    }
    if (automatic && target.indoor && !state.room) {
      transition(() => enterRoom(target))
      if (!state.room) return stop()
      if (target) notify('前往' + label())
      return
    }
    const suffix = target.indoor && !state.room ? '入口' : ''
    notify('已到达' + label() + suffix)
    stop()
  }

  function manualStep(dt) {
    const pos = position()
    const arrivalRadius = state.room ? 0.85 : state.mode === 'walk' ? 1.65 : 3.5
    if (distance(pos, path.at(-1)) < arrivalRadius) {
      arrive()
      return
    }
    rerouteDelay -= dt
    if (rerouteDelay > 0) return
    const { segment, deviation } = closestSegment(pos, path, next)
    if (deviation > (state.room ? 1 : 5)) {
      recalibrate()
      return
    }
    next = segment
    if (distance(pos, path[next]) < 1.2 && next + 1 < path.length) next++
    rerouteDelay = 0.12
  }

  function autoStep(dt) {
    const speed = state.room ? 2 : speedLimits[state.mode] * 0.9
    state.speed = speed
    let budget = speed * dt
    while (budget > 0 && next < path.length) {
      const goal = path[next]
      const dx = goal[0] - state.x,
        dz = goal[1] - state.z
      const length = Math.hypot(dx, dz)
      if (length < 0.0001) {
        next++
        continue
      }
      const movement = Math.min(length, budget)
      const x = state.x + (dx * movement) / length,
        z = state.z + (dz * movement) / length
      if (!allowed(x, z)) {
        automatic = false
        state.speed = 0
        recalibrate()
        notify('前方有障碍，请调整位置后继续')
        return
      }
      const delta = Math.atan2(dx, -dz) - state.yaw
      state.yaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp((-9 * movement) / speed))
      state.x = x
      state.z = z
      budget -= movement
      if (movement === length) next++
    }
    if (next >= path.length) arrive()
  }

  function step(dt, manual = false) {
    if (!target) return false
    if (lastRoom !== state.room || lastMode !== state.mode) recalibrate()
    if (!target) return false
    if (manual && automatic) {
      automatic = false
      state.speed = 0
      notify('已暂停自动带路')
    }
    if (!automatic) {
      manualStep(dt)
      return false
    }
    autoStep(dt)
    return true
  }

  function info() {
    if (!target) return null
    const points = [position(), ...path.slice(next)]
    let distanceLeft = 0
    for (let i = 1; i < points.length; i++) distanceLeft += distance(points[i - 1], points[i])
    return { path: points, name: label(), distance: distanceLeft, auto: automatic }
  }
  return { begin, stop, step, toggle, recalibrate, info }
}
