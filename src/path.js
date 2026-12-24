import { library, permits, projection, roadSegments, isFree } from './atlas.js'
export { drawMap } from './map-draw.js'

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const pointAt = (s, t) => [s.a[0] + s.dx * t, s.a[1] + s.dz * t]

function clear(a, b, mode) {
  const steps = Math.ceil(distance(a, b) / 0.65)
  for (let i = 1; i < steps; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / steps
    const z = a[1] + ((b[1] - a[1]) * i) / steps
    if (!isFree(x, z, mode)) return false
  }
  return true
}

// Subdivide at every crossing, including T-junctions where one centreline
// ends just short of the other. The graph is built lazily once per mode.
const graphs = new Map()
function graphFor(mode) {
  if (graphs.has(mode)) return graphs.get(mode)
  const segments = roadSegments.filter((s) => permits(s.road, mode))
  const graph = []
  const byCoordinate = new Map()
  function vertex(point) {
    const key = point.map((n) => n.toFixed(3)).join(',')
    if (!byCoordinate.has(key)) {
      byCoordinate.set(key, graph.length)
      graph.push({ point, edges: new Map() })
    }
    return byCoordinate.get(key)
  }
  function connect(a, b) {
    if (a === b) return
    const p = graph[a].point,
      q = graph[b].point
    if (!clear(p, q, mode)) return
    const d = distance(p, q)
    graph[a].edges.set(b, d)
    graph[b].edges.set(a, d)
  }
  for (const s of segments) {
    const n = Math.ceil(Math.sqrt(s.lengthSq) / 14)
    const cuts = Array.from({ length: n + 1 }, (_, i) => i / n)
    for (const t of segments) {
      if (s === t) continue
      const det = s.dx * t.dz - s.dz * t.dx
      if (Math.abs(det) > 1e-8) {
        const x = t.a[0] - s.a[0],
          z = t.a[1] - s.a[1]
        const u = (x * t.dz - z * t.dx) / det
        const v = (x * s.dz - z * s.dx) / det
        if (u > 0 && u < 1 && v >= 0 && v <= 1) cuts.push(u)
      }
      for (const p of [t.a, t.b]) {
        const fraction = projection(...p, s)
        const q = pointAt(s, fraction)
        if (distance(p, q) <= Math.min(7, (s.road.width + t.road.width) / 2)) {
          cuts.push(fraction)
          connect(vertex(p), vertex(q))
        }
      }
    }
    cuts.sort((a, b) => a - b)
    for (let i = 1; i < cuts.length; i++) {
      connect(vertex(pointAt(s, cuts[i - 1])), vertex(pointAt(s, cuts[i])))
    }
  }
  graphs.set(mode, graph)
  return graph
}

export function nearestRoad(point, mode = 'walk') {
  const [x, z] = point
  const candidates = []
  for (const segment of roadSegments) {
    if (!permits(segment.road, mode)) continue
    const p = pointAt(segment, projection(x, z, segment))
    candidates.push({ p, d: distance(point, p) })
  }
  candidates.sort((a, b) => a.d - b.d)
  const nearest = candidates.find(({ p }) => isFree(...p, mode))
  if (!nearest) return point
  // Park on the plaza side of the curved library, not across the building.
  if (mode !== 'walk' && distance(point, [library.x, library.z]) < library.inner) {
    return [858, 700]
  }
  if (!isFree(x, z)) return nearest.p
  for (const { p, d } of candidates) {
    if (d > nearest.d + 30) break
    if (isFree(...p, mode) && clear(point, p, 'walk')) return p
  }
  return nearest.p
}

function approaches(graph, point, mode) {
  const sorted = graph.map(({ point: p }, index) => ({ index, d: distance(p, point) }))
  sorted.sort((a, b) => a.d - b.d)
  const choices = new Map()
  let max = Infinity
  for (const { index, d } of sorted) {
    if (d > max || choices.size >= 7) break
    if (clear(point, graph[index].point, mode)) {
      choices.set(index, d)
      max = Math.min(max, d + 16)
    }
  }
  return choices
}

// Simplify only collinear points, preserving bends, crossings and barriers.
function simplify(points) {
  const out = []
  for (const p of points) {
    const last = out.at(-1),
      prev = out.at(-2)
    if (last && distance(last, p) < 0.0001) continue
    if (prev && Math.abs(distance(prev, p) - distance(prev, last) - distance(last, p)) < 1e-7) out.pop()
    out.push(p)
  }
  return out
}

export function findRoute(start, destination, mode = 'walk') {
  if (mode === 'ebike') mode = 'bike'
  const a = isFree(...start, mode) ? start : nearestRoad(start, mode)
  const b = isFree(...destination, mode) ? destination : nearestRoad(destination, mode)
  if (distance(a, b) < 22 && clear(a, b, mode)) return [a, b]

  const graph = graphFor(mode)
  const approachesToGoal = approaches(graph, b, mode)
  const costs = new Float64Array(graph.length).fill(Infinity)
  const prev = new Int32Array(graph.length).fill(-1)
  const open = new Map()
  for (const [index, d] of approaches(graph, a, mode)) {
    costs[index] = d
    open.set(index, d + distance(graph[index].point, b))
  }
  while (open.size) {
    let best = Infinity,
      current
    for (const [index, estimate] of open) {
      if (estimate < best) {
        current = index
        best = estimate
      }
    }
    open.delete(current)
    if (approachesToGoal.has(current)) {
      const points = [b]
      for (let i = current; i !== -1; i = prev[i]) points.push(graph[i].point)
      return simplify([...points, a].reverse())
    }
    for (const [next, d] of graph[current].edges) {
      const cost = costs[current] + d
      if (cost >= costs[next]) continue
      prev[next] = current
      costs[next] = cost
      open.set(next, cost + distance(graph[next].point, b))
    }
  }
  return []
}
