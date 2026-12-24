// Survey coordinates follow the north-west edge of the campus diagram.
// Local u runs north-east along Luoyi Road. Local v points into campus.
export const northAngle = Math.atan2(868, 972)
const sin = Math.sin(northAngle)
const cos = Math.cos(northAngle)
export function northPoint(u, v) {
  return [741 + u * cos + (v - 18) * sin, 299 - u * sin + (v - 18) * cos]
}
const [nx, nz] = northPoint(0, 0)
const [northX, northZ] = northPoint(0, -25)
const [centerX, centerZ] = northPoint(-45, 12)
export const southX = 276
export const southZ = 1255
// Measured from the centre of the gate, shared by the model and walkable gaps.
export const southLayout = {
  pillar: 5.22, wingStart: 10.74, wingEnd: 19.7, front: 4.58,
  bedStart: 4.6, bedEnd: 16.25, railStart: 3, railEnd: 17.45,
}
export const northCars = []
for (const side of [-1, 1]) {
  for (let i = 0; i < 40; i++) {
    if ((i * 11 + side * 2 + 10) % 17 < 6) northCars.push(side * (13.5 + 3 * i))
  }
}

// Viewpoints face the main entrances. The south view is on the right-hand
// lane, looking back towards the plaque from beyond the median railing.
export const gatePois = [
  { name: '南大门', category: '校门', x: southX + 2.3, z: southZ + 20.6, yaw: -0.109, pitch: 0.313, aliases: '开元大道至善路' },
  { name: '北门', category: '校门', x: northX, z: northZ, yaw: Math.PI - northAngle, pitch: 0.278, aliases: '洛宜路望浦路' },
  { name: '西门', category: '校门', x: 65, z: 1059, yaw: -Math.PI / 2, pitch: 0.135 },
]
export const innovationCenter = {
  name: '大学生创新创业中心（北区）', category: '服务', x: centerX, z: centerZ,
  yaw: -northAngle, pitch: 0.325, aliases:'创客空间北区创业中心',
}

// Roof footprints are shared by the map, the foliage generator and drone
// clearance. Passages beneath the roofs use the finer collision shapes below.
export const gateRoofs = [
  { x: southX, z: southZ, angle: 0, w: 40, d: 12.5, h: 13.8, type: 'guard' },
  { x: nx, z: nz, angle: northAngle, w: 16, d: 16, h: 14.5, type: 'guard' },
]
for (const u of [-72, 72]) {
  const [x,z] = northPoint(u,0)
  gateRoofs.push({ x, z, angle: northAngle, w: 128, d: 16, h: 14.5, type:'office' })
}

export function nearGate(x, z) {
  if (Math.abs(x-southX)<22 && z>southZ-15) return true
  const dx = x-nx, dz=z-nz
  return Math.abs(dx*cos-dz*sin) < 144 && Math.abs(dx*sin+dz*cos + 9) < 25
}

export function gateBlocked(x, z, pad) {
  const d = Math.abs(x-southX), t = z-southZ
  if (d < 22 && t > -15) {
    const { pillar, wingStart, wingEnd, front, bedStart, bedEnd, railStart, railEnd } = southLayout
    // Gatehouses, the two inner pillars and folded grille doors.
    if (Math.abs(t) < front+pad && ((d > wingStart-pad && d < wingEnd+pad) || Math.abs(d-pillar)<0.53+pad)) return true
    if (t > bedStart-pad && t < bedEnd+pad && (Math.abs(d-pillar)<0.93+pad || (d > wingStart-pad && d<15.2+pad))) return true
    if (t > railStart-0.16-pad && t < railEnd+0.16+pad && d < 0.12+pad) return true
    if (t > bedEnd-0.05-pad && t < bedEnd+0.8+pad && Math.abs(d-pillar) < 0.44+pad) return true
  }
  const dx = x-nx, dz = z-nz
  if (Math.abs(dx) > 132 || Math.abs(dz) > 132) return false
  const u = dx*cos-dz*sin, v = dx*sin+dz*cos
  const a = Math.abs(u)
  if (a > 6.78-pad && a < 136+pad && Math.abs(v) < 8+pad) return true
  if (a > 12-pad && a < 132+pad && Math.abs(v + 28) < 2+pad) return true
  if (Math.abs(v + 15.5) < 2.25+pad && northCars.some(pos => Math.abs(pos-u) < 0.93+pad)) return true
  return false
}

