import { clock, seasons, weatherNames } from './trips.js'

const ink = '#253d37'
const paper = '#faf6ec'
const accents = ['#9a5964', '#386e58', '#ac5726', '#476c85']
const translations = ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER']
const serif = '"Songti SC", SimSun, serif'

function savePng(canvas, name) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('图片导出失败，请降低画质后重试。'))
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = name + '.png'
      document.body.append(link)
      link.click()
      link.remove()
      // Some mobile browsers defer reading the object URL until the next task.
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      resolve()
    }, 'image/png')
  })
}

function heading(ctx, layout, location, time, sky) {
  const { width, margin, portrait, header } = layout
  const titleSize = portrait ? 112 : 83
  const y = header * 0.48
  ctx.fillStyle = ink
  ctx.font = titleSize + 'px Ink, KaiTi, serif'
  ctx.fillText('回到开元', margin, y + titleSize * 0.04)
  const end = margin + ctx.measureText('回到开元').width
  ctx.font = (portrait ? '36px ' : '30px ') + serif
  ctx.fillText('・洛阳理工学院', end + 5, y + 6)
  const edge = width - margin
  const stampSize = portrait ? 94 : 74
  const stampX = edge - stampSize
  ctx.save()
  ctx.translate(stampX + stampSize / 2, y)
  ctx.rotate(-0.048)
  ctx.scale(stampSize / 80, stampSize / 80)
  ctx.fillStyle = '#a64b37'
  ctx.fillRect(-40, -40, 80, 80)
  ctx.strokeStyle = ctx.fillStyle = paper
  ctx.lineWidth = 1.5
  ctx.strokeRect(-35, -35, 70, 70)
  ctx.font = 'bold 29px ' + serif
  ctx.textAlign = 'center'
  ctx.fillText('开元', 0, -14)
  ctx.fillText('四季', 0, 15)
  ctx.restore()
  ctx.textAlign = 'right'
  ctx.font = 'bold ' + (portrait ? 41 : 31) + 'px ' + serif
  ctx.fillText(location, stampX - 30, y - 16, portrait ? 583 : 640)
  ctx.fillStyle = '#6e7162'
  ctx.font = (portrait ? 29 : 23) + 'px "Microsoft YaHei", sans-serif'
  ctx.fillText(time + '     /     ' + sky, stampX - 30, y + 26)
  ctx.textAlign = 'left'
}

function caption(ctx, layout, season, x, y) {
  const { portrait, frameWidth, band } = layout
  const middle = y + band * 0.42
  const accent = accents[season]
  const size = portrait ? 41 : 29
  ctx.fillStyle = accent
  ctx.fillRect(x, middle - size * 0.5, 6, size)
  ctx.font = 'bold ' + size + 'px ' + serif
  ctx.fillText(seasons[season], x + 23, middle)
  ctx.font = (portrait ? 26 : 20) + 'px Georgia, serif'
  const label = translations[season].split('').join(' ')
  const labelX = x + size * 2 + 46
  ctx.fillText(label, labelX, middle + 2)
  const start = labelX + ctx.measureText(label).width + 26
  ctx.fillStyle = '#d6cdb9'
  ctx.fillRect(start, middle, x + frameWidth - start, 1.8)
}

async function fourSeasons(source, location, hour, weather, drawSeason) {
  const portrait = source.height > source.width
  const layout = {
    width: 1600,
    margin: portrait ? 55 : 50,
    gap: portrait ? 34 : 24,
    header: portrait ? 222 : 154,
    band: portrait ? 106 : 77,
    portrait,
  }
  const { width, margin, gap, header, band } = layout
  const frameWidth = (layout.frameWidth = (width - 2 * margin - gap) / 2)
  const frameHeight = Math.round((frameWidth * source.height) / source.width)
  const height = header + 2 * (frameHeight + band) + margin / 3
  // Keep the entire camera frame. Bound the total texture cost on high-DPI phones.
  const scale = Math.min(1.75, 3584 / height, Math.max(1, source.width / frameWidth))
  const output = document.createElement('canvas')
  output.width = Math.ceil(width * scale)
  output.height = Math.ceil(height * scale)
  const ctx = output.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('浏览器无法创建明信片画布。')
  ctx.scale(scale, scale)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width + 1, height + 1)
  ctx.textBaseline = 'middle'
  ctx.imageSmoothingQuality = 'high'
  await document.fonts.load('96px Ink', '回到开元').catch(() => {})
  heading(ctx, layout, location, clock(hour), weatherNames[weather] || '开元校区')
  for (let season = 0; season < 4; season++) {
    const x = margin + (season % 2) * (frameWidth + gap)
    const y = header + Math.floor(season / 2) * (frameHeight + band)
    await drawSeason(season)
    ctx.drawImage(source, x, y, frameWidth, frameHeight)
    caption(ctx, layout, season, x, y + frameHeight)
  }
  return output
}

export async function savePhoto(canvas, { location, hour, season, weather, drawSeason, postcard }) {
  if (!canvas.width || !canvas.height) throw new Error('当前画面尚未准备好。')
  const place = location?.trim() || '开元校区'
  const label = postcard ? '四季明信片' : seasons[season] || '校园照片'
  const name = ['回到开元', place, label, clock(hour).replace(':', '')].join('-')
  const output = postcard ? await fourSeasons(canvas, place, hour, weather, drawSeason) : canvas
  await savePng(output, name)
}
