import './map.css'
import { inWorld, isFree, pois } from './atlas.js'
import { drawMap, findRoute, nearestRoad } from './path.js'
import { trips, rooms, modes, modeIcons, seasons, clock } from './trips.js'
import { icon } from './icons.js'

const transit = ['walk', 'bike', 'ebike', 'car']
const speeds = { walk: 1.5, bike: 4.8, ebike: 6.7, car: 8.3, drone: 15 }
const categoryIcons = {
  校门: 'Flag',
  教学: 'School',
  服务: 'Landmark',
  景观: 'Trees',
  运动: 'Gauge',
  餐饮: 'Utensils',
  住宿: 'BedDouble',
}
const coordinate = (p) => [p.x, p.z]
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const prettyDistance = (n) => (n >= 1000 ? (n / 1000).toFixed(2) + ' 公里' : Math.round(n) + ' 米')
const poiByName = (name) => pois.find((p) => p.name === name)
const button = (action, symbol, label) =>
  '<button data-action="' +
  action +
  '" title="' +
  label +
  '" aria-label="' +
  label +
  '">' +
  icon(symbol, 18) +
  '</button>'
const bound = (x, min, max) => Math.max(min, Math.min(max, x))

function searchText(value) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/食堂/g, '餐厅')
    .replace(/([东南西北])大门/g, '$1门')
    .replace(/龙[翔祥](商业)?街/g, '龙祥街')
    .replace(/璁苑([一二三四1-4mn])号?(?:楼|公寓|宿舍)?/g, (_, id) =>
      '璁苑' + ('一二三四'.includes(id) ? '〇一二三四'.indexOf(id) : id))
    .replace(/([一二三四五六七八九])(?=号)/g, (char) => '〇一二三四五六七八九'.indexOf(char))
    .replace(/(\d)号?(楼|宿舍|公寓)/g, '$1号公寓')
}

function marker(ctx, x, y, color, number) {
  ctx.fillStyle = color
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.arc(x, y, number ? 10 : 4.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  if (number) {
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 12px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(number, x, y + 0.6)
  }
}

// One viewport for the full map, the planner and themed trips. All transforms
// are in CSS pixels, with DPR applied only when the backing canvas is resized.
function viewport(root, current, onSelect) {
  const canvas = root.querySelector('.km-canvas')
  const ctx = canvas.getContext('2d')
  const scaleBar = root.querySelector('.km-scale')
  let width = 0,
    height = 0,
    x = 515,
    z = 679,
    scale = 1,
    minimum = 0.2
  let route = [],
    stops = [],
    manual = false,
    autoFit = false
  let frame = 0
  const screen = ([px, pz]) => [(px - x) * scale + width / 2, (pz - z) * scale + height / 2]
  const world = ([u, v]) => [(u - width / 2) / scale + x, (v - height / 2) / scale + z]
  function draw() {
    frame = 0
    x = bound(x, -70, 1050)
    z = bound(z, 0, 1380)
    drawMap(ctx, { x, z, scale, width, height })
    const unit = [5, 10, 20, 50, 100, 200, 500].find((n) => n * scale >= 34) || 500
    scaleBar.style.width = unit * scale + 'px'
    scaleBar.textContent = unit + ' m'
    for (const p of pois) {
      if (scale < 0.47 && p.category === '住宿') continue
      const [u, v] = screen(coordinate(p))
      if (u < -5 || v < -5 || u > width + 5 || v > height + 5) continue
      marker(ctx, u, v, p.indoor ? '#ae633c' : '#4a7b67')
    }
    if (route.length) {
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(...screen(route[0]))
      for (const p of route.slice(1)) ctx.lineTo(...screen(p))
      ctx.strokeStyle = '#fffffff5'
      ctx.lineWidth = 8
      ctx.stroke()
      ctx.strokeStyle = '#157db8'
      ctx.lineWidth = 4.5
      ctx.stroke()
    }
    marker(ctx, ...screen(current), '#067ec4')
    stops.forEach((point, i) => {
      const color = i === 0 ? '#17634b' : i === stops.length - 1 ? '#c55038' : '#177d9b'
      const label = i === 0 ? '起' : i === stops.length - 1 ? '终' : String(i + 1)
      marker(ctx, ...screen(point), color, label)
    })
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function fit(all = false) {
    autoFit = !all
    manual = false
    const bounds = all
      ? [
          [-68, 0],
          [1030, 1388],
        ]
      : [...route, ...stops]
    const xs = bounds.map((p) => p[0]),
      zs = bounds.map((p) => p[1])
    const west = Math.min(...xs),
      east = Math.max(...xs),
      north = Math.min(...zs),
      south = Math.max(...zs)
    x = (east + west) / 2
    z = (north + south) / 2
    const padding = all ? 12 : Math.min(60, width * 0.16, height * 0.18)
    scale = bound(
      Math.min(
        (width - padding * 2) / Math.max(100, east - west),
        (height - padding * 2) / Math.max(100, south - north),
      ),
      minimum,
      all ? 1 : 1.8,
    )
    redraw()
  }
  const observer = new ResizeObserver(() => {
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const dpr = Math.min(2.5, window.devicePixelRatio || 1)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    minimum = Math.max(0.06, Math.min(width / 1170, height / 1490))
    if (manual) redraw()
    else fit(!autoFit)
  })
  observer.observe(canvas)
  function zoom(factor, point = [width / 2, height / 2]) {
    manual = true
    const anchor = world(point)
    scale = bound(scale * factor, minimum, 5)
    const shifted = world(point)
    x += anchor[0] - shifted[0]
    z += anchor[1] - shifted[1]
    redraw()
  }
  function select(point) {
    let nearest,
      limit = 16
    for (const p of pois) {
      const [u, v] = screen(coordinate(p))
      const hit = distance([u, v], point)
      if (hit < limit) {
        limit = hit
        nearest = p
      }
    }
    const [px, pz] = world(point)
    if (nearest) return onSelect(nearest)
    if (!inWorld(px, pz)) return
    const [fx, fz] = isFree(px, pz) ? [px, pz] : nearestRoad([px, pz])
    onSelect({ name: '地图选点', x: fx, z: fz, category: '自选', indoor: '' })
  }
  const touch = new Map()
  let tap = null
  function local(e) {
    const rect = canvas.getBoundingClientRect()
    return [e.clientX - rect.left, e.clientY - rect.top]
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touch.set(e.pointerId, local(e))
    tap = touch.size === 1 ? local(e) : null
  }
  canvas.onpointermove = (e) => {
    const prev = touch.get(e.pointerId)
    if (!prev) return
    const next = local(e)
    if (tap && distance(tap, next) > 5) tap = null
    touch.set(e.pointerId, next)
    if (touch.size === 2) {
      const other = [...touch.values()].find((p) => p !== next)
      const mid = [(other[0] + next[0]) / 2, (other[1] + next[1]) / 2]
      zoom(distance(other, next) / Math.max(1, distance(other, prev)), mid)
    } else if (touch.size === 1) {
      manual = true
      x += (prev[0] - next[0]) / scale
      z += (prev[1] - next[1]) / scale
      redraw()
    }
  }
  canvas.onpointerup = (e) => {
    if (tap && touch.size === 1) select(tap)
    touch.delete(e.pointerId)
    tap = null
  }
  canvas.onpointercancel = (e) => {
    touch.delete(e.pointerId)
    tap = null
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.0015), local(e))
  }
  return {
    update(points, markers, focus) {
      route = points
      stops = markers
      if (focus) fit()
      else redraw()
    },
    actions: {
      'zoom-in': () => zoom(1.38),
      'zoom-out': () => zoom(1 / 1.38),
      full: () => fit(true),
      fit: () => fit(),
      current: () => {
        manual = true
        x = current[0]
        z = current[1]
        scale = Math.max(scale, 1.2)
        redraw()
      },
    },
    dispose() {
      observer.disconnect()
      cancelAnimationFrame(frame)
    },
  }
}

function mapMarkup() {
  const transitButtons = transit
    .map((m) => '<button data-mode="' + m + '">' + icon(modeIcons[m], 18) + modes[m] + '</button>')
    .join('')
  return (
    '<div class="km-shell">' +
    '<header class="km-header"><h2>' +
    icon('Map', 22) +
    '校园地图</h2>' +
    '<div class="km-tabs"><button data-action="plan">路线规划</button><button data-action="tours">推荐路线</button></div>' +
    button('close', 'X', '关闭地图') +
    '</header>' +
    '<div class="km-layout">' +
    '<section class="km-side">' +
    '<div class="km-controls">' +
    '<div class="km-endpoints"><div><button data-action="start"></button><button data-action="destination"></button></div>' +
    button('swap', 'ArrowUpDown', '交换起终点') +
    '</div>' +
    '<div class="km-transit">' +
    transitButtons +
    '</div>' +
    '<div class="km-search">' +
    icon('Search', 17) +
    '<input aria-label="搜索校内地点" autocomplete="off" placeholder="搜索教学楼、餐厅、书库…"/>' +
    button('clear', 'X', '清除搜索') +
    '</div>' +
    '</div>' +
    '<div class="km-places"></div>' +
    '<footer class="km-bottom"><div class="km-summary" aria-live="polite"></div>' +
    '<div><button data-action="jump">' +
    icon('MapPin', 17) +
    '传送</button><button class="km-primary" data-action="go"></button></div>' +
    '</footer>' +
    '</section>' +
    '<div class="km-viewport"><canvas class="km-canvas" aria-label="开元校区地图，拖动平移，滚轮或双指缩放"></canvas>' +
    '<div class="km-north">N' +
    icon('Navigation2', 16) +
    '</div><div class="km-scale"></div>' +
    '<div class="km-tools">' +
    button('zoom-in', 'Plus', '放大') +
    button('zoom-out', 'Minus', '缩小') +
    button('full', 'Maximize', '全校') +
    button('fit', 'Route', '完整路线') +
    button('current', 'LocateFixed', '我的位置') +
    '</div>' +
    '<span class="km-tip"></span>' +
    '</div>' +
    '</div>' +
    '</div>'
  )
}

export function mountMap(root, { current, mode, go, jump, tour, close }) {
  root.innerHTML = mapMarkup()
  const $ = (selector) => root.querySelector(selector)
  const shell = $('.km-shell'),
    places = $('.km-places'),
    input = $('.km-search input')
  const action = (name) => $('[data-action="' + name + '"]')
  const here = { name: '当前位置', x: current[0], z: current[1], category: '定位', indoor: '' }
  const library = poiByName('图书馆')
  const endpoints = {
    start: here,
    destination: distance(current, coordinate(library)) < 8 ? poiByName('东大门') : library,
  }
  let editing = 'destination'
  let themed = false,
    tripIndex = 0
  let transport = transit.includes(mode) ? mode : 'walk'
  const map = viewport(root, current, choose)
  const searchable = [here, ...pois]
  const viewportBox = window.visualViewport
  function fitKeyboard() {
    const active = document.activeElement === input && viewportBox && innerHeight - viewportBox.height > 90
    shell.classList.toggle('km-keyboard', Boolean(active))
    if (active) {
      const top = Math.max(0, viewportBox.offsetTop - root.getBoundingClientRect().top)
      shell.style.setProperty('--km-top', top + 'px')
      shell.style.setProperty('--km-height', viewportBox.height + 'px')
    }
  }
  viewportBox?.addEventListener('resize', fitKeyboard)
  viewportBox?.addEventListener('scroll', fitKeyboard)

  function updateList() {
    action('clear').hidden = !input.value && !shell.classList.contains('km-selecting')
    if (themed) {
      places.innerHTML = trips
        .map((trip, i) => {
          const label = seasons[trip.season] + ' ' + clock(trip.hour) + ' · ' + modes[trip.mode]
          return (
            '<button class="km-trip" data-trip="' +
            i +
            '" aria-pressed="' +
            (i === tripIndex) +
            '">' +
            '<span>' +
            icon(modeIcons[trip.mode], 19) +
            '<strong>' +
            trip.name +
            '</strong><small>' +
            label +
            '</small></span>' +
            '<span>' +
            trip.stops.join(' → ') +
            '</span></button>'
          )
        })
        .join('')
      return
    }
    const query = searchText(input.value)
    const buttons = []
    searchable.forEach((p, index) => {
      const name = p.name + p.category + (rooms[p.indoor] || '') + (p.category === '住宿' ? '宿舍' : '')
      if (query && !searchText(name + (p.aliases || '')).includes(query)) return
      const chosen = endpoints[editing] === p
      const hint = rooms[p.indoor] ? '<small>' + rooms[p.indoor] + '</small>' : ''
      buttons.push(
        '<button data-spot="' +
          index +
          '" aria-pressed="' +
          chosen +
          '">' +
          icon(index ? categoryIcons[p.category] : 'LocateFixed', 17) +
          '<span>' +
          p.name +
          hint +
          '</span>' +
          (chosen ? icon('Check', 18) : '<small>' + p.category + '</small>') +
          '</button>',
      )
    })
    places.innerHTML = buttons.join('') || '<p>没有匹配地点，试试其他名称。</p>'
  }

  function preview(focus = true) {
    const trip = trips[tripIndex]
    const movement = themed ? trip.mode : transport
    const stops = themed
      ? trip.stops.map((name) => coordinate(poiByName(name)))
      : [coordinate(endpoints.start), coordinate(endpoints.destination)]
    const route = []
    for (let i = 1; i < stops.length; i++) {
      const leg =
        movement === 'drone' ? [stops[i - 1], stops[i]] : findRoute(stops[i - 1], stops[i], movement)
      if (!leg.length) {
        route.length = 0
        break
      }
      route.push(...leg)
    }
    const length = route.reduce((n, p, i) => (i ? n + distance(p, route[i - 1]) : 0), 0)
    const duration = Math.max(1, Math.round(length / speeds[movement] / 60))
    const parking = route.length && distance(route.at(-1), stops.at(-1)) > 1
    let summary = '<b>' + prettyDistance(length) + '</b> · 约 ' + duration + ' 分钟'
    if (!route.length) summary = '暂无可通行路线'
    else if (length < 0.5) summary = parking ? '已到停车点，请换步行' : '起终点相同'
    else if (parking) summary += '<small>停车后步行</small>'
    $('.km-summary').innerHTML = summary
    const field = editing === 'start' ? '起点' : '终点'
    $('.km-tip').textContent = themed ? trip.name : '点地图选' + field
    input.placeholder = '搜索' + field + ' · 楼名、宿舍、书库'
    input.setAttribute('aria-label', '搜索' + field)
    action('go').disabled = length < 0.5
    action('go').innerHTML = themed ? icon('Play', 16) + '开始导览' : icon('Navigation', 16) + '开始导航'
    action('jump').hidden = themed
    shell.classList.toggle('km-themed', themed)
    for (const key of ['start', 'destination']) {
      const label = key === 'start' ? '起点' : '终点'
      const b = action(key)
      b.setAttribute('aria-pressed', String(editing === key))
      b.title = '更改' + label + ' · ' + endpoints[key].name
      b.innerHTML =
        '<small>' + label + '</small><span>' + endpoints[key].name + '</span>' + icon('ChevronRight', 15)
    }
    action('plan').setAttribute('aria-pressed', String(!themed))
    action('tours').setAttribute('aria-pressed', String(themed))
    for (const b of shell.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', String(b.dataset.mode === transport))
    updateList()
    map.update(route, stops, focus)
  }

  function stopEditing() {
    input.value = ''
    input.blur()
    shell.classList.remove('km-selecting', 'km-keyboard')
  }
  function choose(p) {
    themed = false
    endpoints[editing] = p
    if (editing === 'start') editing = 'destination'
    stopEditing()
    preview()
  }
  function edit(key) {
    editing = key
    shell.classList.add('km-selecting')
    input.value = ''
    places.scrollTop = 0
    preview(false)
    if (!matchMedia('(pointer:coarse)').matches) input.focus()
  }
  const actions = {
    ...map.actions,
    close,
    plan: () => {
      themed = false
      stopEditing()
      places.scrollTop = 0
      preview()
    },
    tours: () => {
      themed = true
      stopEditing()
      places.scrollTop = 0
      preview()
    },
    start: () => edit('start'),
    destination: () => edit('destination'),
    swap() {
      const start = endpoints.start
      endpoints.start = endpoints.destination
      endpoints.destination = start
      stopEditing()
      preview()
    },
    clear: () => {
      stopEditing()
      updateList()
    },
    go: () =>
      themed
        ? tour(tripIndex)
        : go({ start: coordinate(endpoints.start), destination: endpoints.destination, mode: transport }),
    jump: () => jump(endpoints.destination),
  }
  shell.onclick = (e) => {
    const element = e.target.closest('button')
    if (!element || element.disabled) return
    const { action, spot, mode, trip } = element.dataset
    if (action) actions[action]()
    else if (spot !== undefined) choose(searchable[Number(spot)])
    else if (mode) {
      transport = mode
      stopEditing()
      preview()
    } else if (trip !== undefined) {
      tripIndex = Number(trip)
      preview()
    }
  }
  input.onfocus = () => {
    shell.classList.add('km-selecting')
    fitKeyboard()
    places.scrollTop = 0
    updateList()
  }
  // Keep results under the finger until a tap has committed its selection.
  input.onblur = (e) => {
    if (e.relatedTarget?.closest('.km-places, .km-search')) return
    shell.classList.remove('km-keyboard')
  }
  input.oninput = () => {
    updateList()
    places.scrollTop = 0
  }
  input.onkeydown = (e) => {
    if (e.isComposing) return
    if (e.key === 'Enter' && input.value.trim()) {
      e.preventDefault()
      places.querySelector('button')?.click()
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      stopEditing()
      updateList()
    }
  }
  preview(false)
  return () => {
    viewportBox?.removeEventListener('resize', fitKeyboard)
    viewportBox?.removeEventListener('scroll', fitKeyboard)
    map.dispose()
    shell.remove()
  }
}
