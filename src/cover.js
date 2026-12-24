import { asset } from './asset.js'

// A subtle breeze and changing light over the aerial panorama.
export function cover(canvas) {
  const ctx = canvas.getContext('2d')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const leaves = [3, 4, 5].map((i) => {
    const img = new Image()
    img.src = asset('fall' + i + '.webp')
    return img
  })
  const particles = Array.from({ length: 80 }, (_, i) => ({
    start: Math.random(),
    x: Math.random(),
    speed: 0.5 + Math.random() * 1.1,
    size: i < 13 ? 9 + Math.random() ** 3 * 33 : 0.55 + Math.random() * 1.3,
    spin: Math.random() * 52,
  }))
  const home = canvas.parentElement
  const photo = home.querySelector('.campus-photo')
  let frame,
    last = 0,
    season = 2,
    weather = 'sunny',
    hour = 17.43
  function resize() {
    const dpr = Math.min(1.5, devicePixelRatio)
    canvas.width = window.innerWidth * dpr
    canvas.height = window.innerHeight * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  function draw(t) {
    if (home.hidden || still) return
    frame = requestAnimationFrame(draw)
    if (t - last < 33) return
    last = t
    const w = innerWidth,
      h = innerHeight
    const rain = weather === 'rain' || weather === 'storm'
    const snow = weather === 'snow'
    ctx.clearRect(0, 0, w, h)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i],
        speed = p.speed
      const progress = (p.start + t * speed * (rain ? 0.00065 : 0.000036)) % 1
      const sway = Math.sin(progress * 9 + p.spin)
      const x = ((p.x + progress * 0.23) % 1) * w + (rain ? 0 : sway * 25)
      const y = progress * (h + 96) - 48
      const alpha = 0.5 + 0.32 * Math.sin(sway * 3 + p.spin)
      ctx.save()
      ctx.translate(x, y)
      ctx.globalAlpha = alpha
      if (rain) {
        ctx.rotate(-0.28)
        ctx.fillStyle = '#d1e4ff88'
        ctx.fillRect(0, 0, 1, 16 * speed)
      } else if (i < 13 && !snow && season === 2) {
        const img = leaves[i % 3]
        if (img.naturalWidth) {
          ctx.rotate(progress * 12 + p.spin)
          ctx.scale(0.7 + 0.28 * sway, 1)
          ctx.drawImage(img, -p.size * 0.5, -p.size * 0.5, p.size * 0.76, p.size)
        }
      } else {
        const r = i < 13 ? Math.min(4, p.size * 0.14) : p.size
        ctx.fillStyle = snow ? '#fff' : season === 0 ? '#ffd0be' : '#fff1beac'
        ctx.beginPath()
        ctx.arc(0, 0, r * (snow ? 1.7 : 1), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }
  function start() {
    resize()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  window.addEventListener('resize', resize)
  function style(settings) {
    const night = settings.hour >= 19.5 || settings.hour < 5
    ;({ season, weather, hour } = settings)
    const haze = ['overcast', 'rain', 'storm', 'fog', 'snow'].includes(weather)
    const filters = [
      'hue-rotate(-20deg) saturate(.83)',
      'hue-rotate(15deg) saturate(1.05)',
      '',
      'saturate(.36) brightness(1.1)',
    ]
    photo.style.filter = [filters[season], haze ? 'saturate(.45)' : '', night ? 'brightness(.58)' : ''].join(
      ' ',
    )
    const tint = night ? '#0c234483' : haze ? '#59728755' : hour < 13 ? '#eee5c522' : 'transparent'
    home.style.setProperty('--tint', tint)
  }
  return { start, style }
}
