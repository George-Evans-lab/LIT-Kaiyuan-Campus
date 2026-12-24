import './hud.css'
import { icon } from './icons.js'
import { clock, seasons, weatherNames, weatherIcons, modes, modeIcons, rooms } from './trips.js'
import { drawMini } from './minimap.js'

const round = (name, symbol, title) =>
  `<button data-do="${name}" title="${title}" aria-label="${title}" class="circle">${icon(symbol, 21)}</button>`
const hold = (key, symbol, title) =>
  `<button data-hold="${key}" aria-label="${title}" class="circle">${icon(symbol, 23)}</button>`
const flightTypes = { free: '自由', orbit: '环绕', top: '俯拍', tour: '巡航' }
function drawShell() {
  return `<header class="game-top">
    <div class="game-tools">${round('home', 'House', '返回首页')}<button class="place glass" data-do="map">${icon('MapPin', 18)}<span></span></button></div>
    <div class="game-tools"><button class="climate glass" data-do="env" title="环境设置" aria-label="环境设置"></button>${round('sound', 'VolumeX', '开启声音')}${round('settings', 'Settings', '设置')}</div>
  </header>
  <div id="travel" class="glass" hidden>
    ${icon('Navigation', 19)}<span id="destination"></span><button data-do="autorun"></button>
    <button data-do="end" title="结束导航" aria-label="结束导航">${icon('X', 19)}</button>
  </div>
  <button class="mini glass" data-do="map" title="校园地图 (M)" aria-label="校园地图"><canvas width="360" height="360"></canvas></button>
  <aside class="action-bar">
    ${round('view', 'Eye', '切换人称 (V)')}${round('photo', 'Camera', '摄影模式 (P)')}${round('hide', 'EyeOff', '隐藏界面 (H)')}${round('help', 'CircleHelp', '操作指南')}
  </aside>
  <div class="mode-dock glass">
    ${Object.entries(modes)
      .map(
        ([m, title], i) =>
          `<button data-do="mode" data-value="${m}" title="${title} (${i + 1})">${icon(modeIcons[m], 22)}<span>${title}</span></button>`,
      )
      .join('')}
    <button data-do="map" title="校园地图 (M)">${icon('Map', 21)}<span>地图</span></button>
  </div>
  <div class="flight-dock glass" hidden>${Object.entries(flightTypes)
    .map(([key, title]) => `<button data-do="fly" data-value="${key}">${title}</button>`)
    .join('')}</div>
  <div class="room-dock glass" hidden><button data-do="return">${icon('DoorOpen', 19)}走出建筑</button><button data-do="inside">${icon('Navigation', 18)}<span></span></button><button data-do="map">${icon('Map', 18)}地图</button></div>
  <button class="enter-door primary" data-do="interact" hidden></button>
  <div id="telemetry" class="glass" hidden></div>
  <div id="stick" class="stick"><i></i></div>
  <div id="touch-buttons">${hold('Space', 'ArrowUp', '跳跃 / 刹车')}${hold('KeyE', 'ChevronUp', '升高')}${hold('KeyQ', 'ChevronDown', '降低')}</div>
  <div id="first-help" class="glass" hidden></div>
  <div id="photo-tools" class="glass" hidden>
    <button data-do="closephoto" title="退出摄影" aria-label="退出摄影">${icon('X', 20)}</button>
    <button data-do="zoomout" aria-label="缩小焦距">${icon('Minus', 19)}</button>
    <span id="zoom-label">1.0×</span>
    <button data-do="zoomin" aria-label="增大焦距">${icon('Plus', 19)}</button>
    <button data-do="shutter" title="拍摄画面" aria-label="拍摄画面">${icon('Camera', 25)}</button>
    <button data-do="postcard">${icon('Images', 19)}四季明信片</button>
  </div>`
}
export function createHud() {
  const hud = document.getElementById('hud')
  const restore = document.getElementById('restore')
  hud.innerHTML = drawShell()
  const get = (selector) => hud.querySelector(selector)
  const mini = get('.mini')
  const miniCanvas = get('.mini canvas')
  const hint = get('#first-help')
  const telemetry = get('#telemetry')
  const climate = get('.climate')
  const door = get('.enter-door')
  const next = get('#travel')
  const auto = get('[data-do=autorun]')
  const location = get('.place span')
  const view = get('[data-do=view]')
  const controls = get('#photo-tools')
  const nextText = get('#destination')
  let tutorial, tutorialMode, lastMode, lastSky, lastDoor
  function help(mode) {
    if (matchMedia('(pointer:coarse)').matches || matchMedia('(max-width:760px)').matches) return
    hint.innerHTML =
      mode === 'drone'
        ? '<kbd>W A S D</kbd> 飞行　<kbd>Q / E</kbd> 升降　拖动转向'
        : '<kbd>W A S D</kbd> 移动　拖动环顾　<kbd>Shift</kbd> 加速　<kbd>M</kbd> 地图'
    tutorialMode = mode
    hint.hidden = false
    clearTimeout(tutorial)
    tutorial = setTimeout(() => {
      hint.hidden = true
    }, 6000)
  }
  function update({ state, options, nav, locationName, flight, entry, photo, zoom }) {
    const drone = state.mode === 'drone'
    const room = state.room
    const modeId = [state.mode, room?.id, flight, photo, options.first].join('/')
    if (modeId !== lastMode) {
      lastMode = modeId
      hud.dataset.mode = state.mode
      if (tutorialMode !== state.mode || room || entry) hint.hidden = true
      const brake = get('[data-hold=Space]')
      brake.innerHTML = icon(state.mode === 'walk' ? 'ArrowUp' : 'Pause', 23)
      brake.setAttribute('aria-label', state.mode === 'walk' ? '跳跃' : '刹车')
      hud.classList.toggle('taking', photo)
      get('.mode-dock').hidden = !!room
      get('.room-dock').hidden = !room
      get('.flight-dock').hidden = !drone
      get('[data-do=inside] span').textContent = rooms[room?.id] || ''
      get('[data-do=postcard]').hidden = !!room
      controls.hidden = !photo
      for (const button of hud.querySelectorAll('[data-do=mode]'))
        button.setAttribute('aria-pressed', button.dataset.value === state.mode)
      for (const button of hud.querySelectorAll('[data-do=fly]'))
        button.setAttribute('aria-pressed', button.dataset.value === flight)
      view.hidden = drone
      view.title = options.first ? '切换第三人称 (V)' : '切换第一人称 (V)'
      view.setAttribute('aria-label', view.title)
      view.innerHTML = icon(options.first ? 'PersonStanding' : 'Eye', 22)
    }
    if (photo) get('#zoom-label').textContent = zoom.toFixed(1) + '×'
    if (location.textContent !== locationName) location.textContent = locationName
    const time = clock(options.hour)
    const sky = time + options.season + options.weather
    if (sky !== lastSky) {
      lastSky = sky
      climate.innerHTML =
        icon(weatherIcons[options.weather]) +
        '<span>' +
        seasons[options.season] +
        ' · ' +
        weatherNames[options.weather] +
        '</span><span class="time">' +
        time +
        '</span>' +
        icon('ChevronDown', 15)
    }
    mini.hidden = !options.mini || !!room
    if (!mini.hidden && !photo && !hud.hidden)
      drawMini(miniCanvas, { x: state.x, z: state.z, yaw: state.yaw, mode: state.mode, path: nav?.path })
    next.hidden = !nav
    if (nav) {
      hint.hidden = true
      nextText.textContent = nav.name + ' · ' + Math.ceil(nav.distance) + ' m'
      if (auto.dataset.auto !== String(nav.auto)) {
        auto.dataset.auto = String(nav.auto)
        auto.innerHTML = icon(nav.auto ? 'Pause' : 'Play', 15) + (nav.auto ? '暂停' : '自动带路')
      }
    }
    if (entry) hint.hidden = true
    if (lastDoor !== entry) {
      lastDoor = entry
      door.innerHTML = entry ? icon('DoorOpen', 18) + '进入' + entry.name + '<kbd>F</kbd>' : ''
    }
    door.hidden = !entry || !!nav?.auto
    telemetry.hidden = state.mode === 'walk'
    if (!telemetry.hidden)
      telemetry.textContent =
        (drone ? '高度 ' + Math.round(state.y) + ' m　' : '') +
        Math.round(Math.abs(state.speed) * 3.6) +
        ' km/h'
  }
  function hide(value) {
    hud.hidden = value ?? !hud.hidden
    restore.hidden = !hud.hidden
  }
  return { update, help, hide, hidden: () => hud.hidden }
}
