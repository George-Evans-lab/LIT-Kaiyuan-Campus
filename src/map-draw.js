import { buildings, campus, extraRoofs, fields, lakes, library, pois, roads } from './atlas.js'
import { streetPoint, streetBoundary } from './street.js'

const exterior = [
  ['洛宜路', 464, 421, -0.729, [-120, 965], [1038, -71]],
  ['学子街', 1018, 504, Math.PI / 2, [1018, -500], [1018, 1260]],
  ['开元大道', 551, 1187, -0.426, [-135, 1496], [1492, 757]],
  ['龙祥街', ...streetPoint(0, 157), Math.PI/2 - 0.35, streetPoint(0,-242), streetPoint(0, 458)],
]

const sports = new Set(['东田径场', '西田径场', '网球场', '琇苑篮球场'])
const major = new Set([
  '东大门',
  '南大门',
  '北门',
  '西门',
  '龙祥街',
  '龙祥街夜市',
  '图书馆',
  '大明湖',
  '新月湖',
  '子衿餐厅',
  '教学A楼',
  '文萃园',
  '东田径场',
  '西田径场',
])
const labelsByRank = [...pois].sort((a, b) => Number(major.has(b.name)) - Number(major.has(a.name)))
const buildingColors = {
  teaching: '#efc29c',
  lab: '#e4c09c',
  office: '#e3ceb5',
  sport: '#aacbc3',
  dorm: '#e8d2b6',
  cafe: '#edb585',
  guard: '#d9c7af',
}

function renderField(ctx, field, scale) {
  const { x, z, w, d, type } = field
  const track = type === 'track'
  function rect(width, depth, radius, color) {
    ctx.beginPath()
    ctx.roundRect(x - width / 2, z - depth / 2, width, depth, radius)
    if (color) {
      ctx.fillStyle = color
      ctx.fill()
    }
    ctx.stroke()
  }
  ctx.strokeStyle = '#fffaee'
  ctx.lineWidth = track ? 1.2 : 0.6
  if (track) {
    rect(w, d, w * 0.49, '#e99d7b')
    rect(w - 12, d - 12, w * 0.43)
    rect(w - 23, d - 23, w * 0.36, '#80bf93')
    rect(w * 0.54, d * 0.56, 1)
  } else {
    rect(w, d, 1, type === 'basketball' ? '#82b8b1' : '#89b3c2')
    if (scale < 0.75) return
    rect(w - 4, d - 4, 0)
  }
  const half = track ? w * 0.27 : w / 2 - 2
  ctx.beginPath()
  ctx.moveTo(x - half, z)
  ctx.lineTo(x + half, z)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(x, z, track ? 8 : 2, 0, Math.PI * 2)
  ctx.stroke()
}

function mapLabels(ctx, x, z, scale, width, height) {
  const used = []
  const fontSize = Math.max(11, Math.min(14, 11 + scale))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = '#fffef3ed'
  ctx.lineWidth = 3.2
  ctx.lineJoin = 'round'
  for (const p of labelsByRank) {
    if (scale < 0.46 && !major.has(p.name)) continue
    if (scale < 0.9 && p.category === '住宿') continue
    const u = (p.x - x) * scale + width / 2
    const v = (p.z - z) * scale + height / 2
    if (u < -8 || v < -8 || u > width + 8 || v > height + 8) continue
    const strong = major.has(p.name)
    const size = strong ? fontSize + 1 : fontSize
    const l = u - (size * p.name.length) / 2 - 5
    const r = u + (size * p.name.length) / 2 + 5
    const t = v + 9,
      b = t + size + 5
    if (used.some((box) => box.r > l && box.l < r && box.t < b && box.b > t)) continue
    used.push({ l, r, t, b })
    ctx.font = (strong ? '650 ' : '500 ') + size + 'px Inter, "Microsoft YaHei", sans-serif'
    if (p.name.endsWith('湖')) ctx.fillStyle = '#207893'
    else if (sports.has(p.name)) ctx.fillStyle = '#256456'
    else ctx.fillStyle = strong ? '#27483f' : '#536159'
    ctx.strokeText(p.name, u, (t + b) / 2)
    ctx.fillText(p.name, u, (t + b) / 2)
  }
  ctx.font = '500 ' + fontSize + 'px Inter, "Microsoft YaHei", sans-serif'
  ctx.fillStyle = '#81877e'
  for (const [name, px, pz, angle] of exterior) {
    ctx.save()
    ctx.translate((px - x) * scale + width / 2, (pz - z) * scale + height / 2)
    ctx.rotate(angle)
    ctx.fillText(name.split('').join('  '), 0, 0)
    ctx.restore()
  }
}

// The canvas may be a DPR-scaled logical viewport or a physical-pixel layer.
export function drawMap(
  ctx,
  { x, z, scale, labels = true, width = ctx.canvas.width, height = ctx.canvas.height },
) {
  ctx.save()
  ctx.fillStyle = '#e8e9de'
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width / 2 - x * scale, height / 2 - z * scale)
  ctx.scale(scale, scale)
  ctx.lineJoin = ctx.lineCap = 'round'
  function line(points, stroke, weight, fill) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = stroke
    ctx.lineWidth = weight
    ctx.stroke()
  }
  // Neighbouring streets give a visual reference at the campus boundary.
  for (let i = -500; i <= 1600; i += 98) {
    line(
      [
        [i, -500],
        [i, 1800],
      ],
      '#f4f3ea',
      6,
    )
    line(
      [
        [-500, i],
        [1700, i],
      ],
      '#f4f3ea',
      6,
    )
  }
  for (const [, , , , a, b] of exterior) {
    line([a, b], '#dadfd4', 30)
    line([a, b], '#fffdf4', 25)
    line([a, b], '#e3e3d6', 2)
  }
  line(campus, '#9abfa6', 2, '#cfe5bf')
  line(streetBoundary, '#d7ceb9', 1, '#e8dcc4')
  const garden = '#b6d9ac'
  line(
    [
      [423, 870],
      [503, 860],
      [505, 1052],
      [291, 1052],
      [326, 969],
    ],
    garden,
    1,
    garden,
  )
  line(
    [
      [871, 756],
      [990, 702],
      [991, 965],
      [822, 1045],
      [826, 814],
    ],
    garden,
    1,
    garden,
  )
  line(
    [
      [688, 667],
      [752, 551],
      [933, 575],
      [933, 690],
      [878, 809],
      [682, 808],
    ],
    garden,
    1,
    garden,
  )
  for (const field of fields) renderField(ctx, field, scale)
  for (const lake of lakes) line(lake.points, '#77b9c9', 2, '#95d6e2')
  if (scale > 0.59) {
    for (const road of roads) line(road.points, '#b8ccac', road.width + 1.6)
  }
  for (const road of roads) line(road.points, road.type === 'walk' ? '#f6f7df' : '#fffdf3', road.width)
  ctx.fillStyle = '#f6e8cd'
  ctx.beginPath()
  ctx.arc(library.x, library.z, library.inner, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#eedab9'
  ctx.fillRect(958, 694, 7, 12)
  ctx.fillRect(903, 696, 6, 8)
  for (const b of [...buildings, ...extraRoofs]) {
    ctx.save()
    ctx.translate(b.x,b.z)
    if (b.angle) ctx.rotate(-b.angle)
    const left = -b.w / 2, top = -b.d / 2
    ctx.fillStyle = '#62796328'
    ctx.fillRect(left + 2, top + 3.5, b.w, b.d)
    ctx.fillStyle = buildingColors[b.type]
    ctx.fillRect(left, top, b.w, b.d)
    ctx.lineWidth = 1
    ctx.strokeStyle = '#ad946670'
    ctx.strokeRect(left, top, b.w, b.d)
    if (scale > 1.25 && b.type !== 'guard') {
      ctx.strokeStyle = '#fffbeeaa'
      ctx.strokeRect(left + 2, top + 2, b.w - 4, b.d - 4)
    }
    ctx.restore()
  }
  ctx.beginPath()
  ctx.arc(library.x, library.z, 52.5, library.start, library.end)
  ctx.lineCap = 'butt'
  ctx.strokeStyle = '#d99d6d'
  ctx.lineWidth = library.outer - library.inner
  ctx.stroke()
  ctx.restore()
  if (labels) mapLabels(ctx, x, z, scale, width, height)
  ctx.restore()
}
