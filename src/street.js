// Distances follow the scale of the campus drawing. In this local frame +u
// faces the campus, +v follows Longxiang Street towards Kaiyuan Avenue.
export const streetAngle = 0.35
const cos = Math.cos(streetAngle)
const sin = Math.sin(streetAngle)
const originX = 24
const originZ = 1059
export function streetPoint(u, v) {
  return [originX + u * cos + v * sin, originZ - u * sin + v * cos]
}

export const archAt = 280
const north = -165
const south = 311
const corner = (u, z) => [originX + (u + (z - originZ) * sin) / cos, z]
export const streetBoundary = [
  streetPoint(-15, north),
  streetPoint(15, north),
  corner(15, 1049),
  [65, 1049],
  [65, 1069],
  corner(15, 1069),
  streetPoint(15, south),
  streetPoint(-15, south),
]

export function onStreet(x, z) {
  if (x > 153 || z < 890 || z > 1360 || x < -50) return false
  const u = (x - originX) * cos - (z - originZ) * sin
  if (u > 15) return x <= 65 && z >= 1049 && z <= 1069
  const v = (x - originX) * sin + (z - originZ) * cos
  return u >= -15 && v >= north && v <= south
}

function place(name, along, yaw, pitch) {
  const [x, z] = streetPoint(0, along)
  return { name, x, z, category: '景观', indoor: '', yaw, pitch }
}
export const streetPois = [
  place('龙祥街', 304, -streetAngle, 0.24),
  place('龙祥街夜市', 0, Math.PI - streetAngle, 0.115),
]

const streetRoad = (name, type, width, ...points) => ({ name, type, width, points, street: true })
export const streetRoads = [
  streetRoad('龙祥街', 'car', 12, streetPoint(0, -159), streetPoint(0, 0), streetPoint(0, 305)),
  streetRoad('西门通道', 'car', 12, streetPoint(0, 0), [65, 1059]),
  streetRoad('校内商业步道', 'walk', 5, [82, 1059], [82, 1050], [113, 1050]),
]
for (const side of [-1, 1]) {
  streetRoads.push(
    streetRoad(
      '龙祥街步道',
      'walk',
      9.4,
      streetPoint(side * 10.7, -160),
      streetPoint(side * 10.7, 272),
      streetPoint(side * 12.9, 278),
      streetPoint(side * 12.9, 283),
      streetPoint(side * 10.7, 289),
      streetPoint(side * 10.7, 302),
    ),
  )
}
for (const v of [-119, -52, 70, 168, 250, 291]) {
  streetRoads.push(streetRoad('龙祥街横道', 'walk', 3.5, streetPoint(-10.7, v), streetPoint(10.7, v)))
}

// Group neighbouring shop lots under the same roof for map rendering and
// drone clearance. Keep the east row clear of the west gate turn.
export const shopRows = []
export const streetBlocks = []
for (const side of [-1, 1]) {
  for (const [from, to, floors] of [
    [-146, -110, 3],
    [-110, -79, 2],
    [-79, -41, 3],
    [-41, -6, 2],
    ...(side === -1 ? [[-6, 19, 3]] : []),
    [19, 53, 2],
    [53, 88, 3],
    [88, 129, 2],
    [129, 174, 3],
    [174, 208, 2],
    [208, 244, 3],
    [244, 280, side === -1 ? 3 : 2],
  ]) {
    const w = side === -1 ? 13 : 7
    const u = side * (14.4 + w / 2)
    const v = (from + to) / 2
    const [x, z] = streetPoint(u, v)
    const row = {
      x,
      z,
      w,
      d: to - from,
      h: 4.7 + (floors - 1) * 3.35,
      type: 'cafe',
      angle: streetAngle,
      side,
      from,
      to,
      floors,
    }
    shopRows.push(row)
    streetBlocks.push(row)
  }
}
export const westShop = { x: 82, z: 1026, w: 36, d: 40, h: 10, angle: 0, type: 'office' }
export const westGate = { x: 51, z: 1059, w: 5.6, d: 20.6, h: 5.7, angle: 0, type: 'guard' }
const [arcX, arcZ] = streetPoint(0, archAt)
streetBlocks.push(westShop, westGate, {
  x: arcX,
  z: arcZ,
  w: 22,
  d: 2,
  h: 9.9,
  angle: streetAngle,
  type: 'guard',
})

// The kerb strip combines market stalls, tree pits and parked bicycles.
// A person can get between the shops and the road in every gap in the row.
export const vendors = []
export const streetTrees = []
export const parking = []
for (const side of [-1, 1]) {
  for (let v = -134; v < 249; v += 24) {
    if (side === 1 && v > -8 && v < 20) continue
    if (Math.abs(v - 82) > 2 && Math.abs(v + 110) > 2) streetTrees.push({ u: side * 7.6, v })
  }
  for (const v of [-89, -83, -66, -33, -24, -16, -10, 23, 30, 39, 51, 61, 90, 100, 133, 157, 191, 212, 231]) {
    if (streetTrees.some((t) => t.u * side > 0 && Math.abs(t.v - v) < 3)) continue
    vendors.push({ u: side * 7.4, v })
  }
  for (const v of [-102, -45, 79, 116, 187, 218, 258, 267, 275]) {
    if ([...streetTrees, ...vendors].some((t) => t.u * side > 0 && Math.abs(t.v - v) < 5)) continue
    parking.push({ u: side * 7.35, v })
  }
}

export function streetBlocked(x, z, pad) {
  if (x > 180 || z < 890 || z > 1360) return false
  if (Math.abs(x - westShop.x) < westShop.w * 0.5 + pad && Math.abs(z - westShop.z) < westShop.d * 0.5 + pad)
    return true
  const gap = Math.abs(z - originZ)
  if (gap > 5.7 - pad && gap < 10.3 + pad && Math.abs(x - westGate.x) < 2.8 + pad) return true
  const u = (x - originX) * cos - (z - originZ) * sin
  if (u > 30 || u < -27) return false
  const v = (x - originX) * sin + (z - originZ) * cos
  if (v >= -146 - pad && v <= 280 + pad) {
    if (u < -14.4 + pad) return true
    if (u > 14.4 - pad && u < 21.4 + pad && (v < -6 + pad || v > 19 - pad)) return true
  }
  const offset = Math.abs(u)
  if (Math.abs(v - archAt) < 1.15 + pad && Math.abs(offset - 10.4) < 1.28 + pad) return true
  if (offset > 9 + pad || offset < 6 - pad) return false
  for (const p of parking) if (Math.abs(p.u - u) < 1 + pad && Math.abs(p.v - v) < 3 + pad) return true
  for (const p of vendors) if (Math.abs(p.u - u) < 0.99 + pad && Math.abs(p.v - v) < 1.58 + pad) return true
  for (const p of streetTrees)
    if (Math.abs(p.u - u) < 0.64 + pad && Math.abs(p.v - v) < 0.64 + pad) return true
  return false
}
