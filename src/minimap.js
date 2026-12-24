import { drawMap } from './path.js'
import { pois } from './atlas.js'

const backdrops = new WeakMap()

export function drawMini(canvas, { x, z, yaw = 0, path, mode }) {
  if (canvas.width !== 360) canvas.width = 360
  if (canvas.height !== 360) canvas.height = 360
  const ctx = canvas.getContext('2d')
  const scale = mode === 'drone' ? 0.4 : 0.9
  // Cache a larger sliding neighbourhood. Rotating the player, following a
  // route, or moving a few metres only redraws the transparent overlays.
  let base = backdrops.get(canvas)
  if (!base) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 600
    base = { tile }
    backdrops.set(canvas, base)
  }
  if (base.scale !== scale || Math.max(Math.abs(x - base.x), Math.abs(z - base.z)) * scale > 56) {
    const painter = base.tile.getContext('2d')
    painter.setTransform(2, 0, 0, 2, 0, 0)
    drawMap(painter, { x, z, scale, width: 300, height: 300, labels: false })
    Object.assign(base, { x, z, scale })
  }
  ctx.save()
  ctx.setTransform(2, 0, 0, 2, 180, 180)
  ctx.drawImage(base.tile, (base.x - x) * scale - 150, (base.z - z) * scale - 150, 300, 300)
  ctx.lineJoin = ctx.lineCap = 'round'
  if (path?.length > 1) {
    ctx.beginPath()
    for (const [px, pz] of path) ctx.lineTo((px - x) * scale, (pz - z) * scale)
    ctx.strokeStyle = '#ffffffed'
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.strokeStyle = '#147ce4'
    ctx.lineWidth = 3.2
    ctx.stroke()
    const [ex, ez] = path.at(-1)
    ctx.beginPath()
    ctx.arc((ex - x) * scale, (ez - z) * scale, 4, 0, Math.PI * 2)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#fff'
    ctx.fillStyle = '#d8683e'
    ctx.fill()
    ctx.stroke()
  }
  ctx.font = '600 12px Inter, "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = '#fffff4f0'
  const labels = [{ x: 0, z: -76, radius: 11 }]
  const nearby = pois.filter((p) => Math.hypot(p.x - x, p.z - z) * scale <= 76)
  nearby.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
  for (const point of nearby) {
    const u = (point.x - x) * scale
    const v = (point.z - z) * scale
    if (point.name.length > 6) continue
    const radius = 6 * point.name.length
    const top = Math.abs(v) < 14 ? (u < -20 ? -20 : 20) : v
    const right = Math.sqrt(78 * 78 - top * top) - radius
    if (right < 0 || Math.abs(u) > right + 26) continue
    const left = Math.max(-right, Math.min(right, u))
    if (labels.some((p) => Math.abs(p.x - left) < radius + p.radius + 3 && Math.abs(p.z - top) < 16)) continue
    labels.push({ x: left, z: top, radius })
    ctx.fillStyle = point.name.endsWith('湖') ? '#126286' : '#244235'
    ctx.strokeText(point.name, left, top)
    ctx.fillText(point.name, left, top)
  }
  ctx.beginPath()
  ctx.arc(0, -76, 10, 0, Math.PI * 2)
  ctx.fillStyle = '#283936df'
  ctx.fill()
  ctx.fillStyle = '#fff8ed'
  ctx.fillText('N', 0, -75.5)
  ctx.rotate(yaw)
  ctx.beginPath()
  ctx.moveTo(0, -13)
  ctx.lineTo(9, 9)
  ctx.lineTo(0, 5)
  ctx.lineTo(-9, 9)
  ctx.closePath()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#086ee1'
  ctx.shadowColor = '#06488d9c'
  ctx.shadowBlur = 7
  ctx.stroke()
  ctx.fill()
  ctx.restore()
}
