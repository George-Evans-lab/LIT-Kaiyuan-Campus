import './base.css'
import { asset } from './asset.js'
import './panels.css'
import { icon } from './icons.js'
import { cover } from './cover.js'
import { createAudio } from './audio.js'
import { offlineInfo, installOffline } from './offline.js'
import { mountMap } from './map.js'
import { clock, seasons, weatherNames, weatherIcons, presets, trips } from './trips.js'

const $ = (selector) => document.querySelector(selector)
const home = $('#home'),
  root = $('#viewport'),
  dialog = $('#modal')
const panorama = cover($('#air'))
const audio = createAudio()
const qualityLabels = ['流畅', '标准', '高清', '极致']
const mobile = matchMedia('(pointer:coarse)').matches
const deviceTier = mobile ? 1 : (navigator.hardwareConcurrency || 4) < 6 ? 1 : 2
const defaultSettings = {
  season: 2,
  weather: 'sunny',
  hour: 17 + 26 / 60,
  cycle: false,
  gender: 'male',
  quality: deviceTier,
  volume: 0.52,
  sensitivity: 1,
  first: false,
  sound: false,
  mini: true,
}
const options = { ...defaultSettings, ...read('options') }
let saved = read('save'),
  game,
  engine,
  panel,
  cleanup,
  timer,
  progress,
  busy = false
let playing = false,
  audioEnabled = false

function read(key) {
  try {
    return JSON.parse(localStorage.getItem('kaiyuan.v1.' + key))
  } catch {
    return null
  }
}
function store(key, value) {
  try {
    localStorage.setItem('kaiyuan.v1.' + key, JSON.stringify(value))
  } catch {
    notify('当前浏览器的存储空间不足，请检查站点存储设置。')
  }
}
function storeSession(data) {
  saved = data
  store('save', data)
  store('options', options)
}
function notify(message) {
  clearTimeout(timer)
  const el = $('#toast')
  el.textContent = message
  el.hidden = false
  timer = setTimeout(() => {
    el.hidden = true
  }, 3400)
}
const circle = (key, name, label) =>
  `<button class="circle" title="${label}" aria-label="${label}" data-do="${key}">${icon(name, 21)}</button>`
const choice = (key, value, label, active) =>
  `<button type="button" class="choice" data-do="${key}" data-value="${value}" aria-pressed="${active}">${label}</button>`
const switcher = (key, title, enabled) =>
  `<button class="switcher" data-do="${key}" role="switch" aria-checked="${enabled}">${title}<i></i></button>`
const tools = $('#home-tools')
tools.innerHTML =
  circle('sound', 'VolumeX', '开启声音') +
  circle('full', 'Maximize', '全屏') +
  circle('settings', 'Settings', '设置')
document.querySelectorAll('[data-icon]').forEach((node) => {
  node.innerHTML = icon(node.dataset.icon)
})
function refresh() {
  $('#start-label').textContent = saved ? '继续漫游' : '开始漫游'
  $('.restart').hidden = !saved
  const full = !!document.fullscreenElement
  for (const [action, symbol, label] of [
    ['sound', audioEnabled ? 'Volume2' : 'VolumeX', audioEnabled ? '关闭声音' : '开启声音'],
    ['full', full ? 'Minimize' : 'Maximize', full ? '退出全屏' : '全屏'],
  ]) {
    for (const button of document.querySelectorAll('[data-do="' + action + '"].circle')) {
      button.title = label
      button.setAttribute('aria-label', label)
      button.setAttribute('aria-pressed', action === 'sound' ? audioEnabled : full)
      button.innerHTML = icon(symbol, 21)
      if (action === 'full') button.hidden = !document.fullscreenEnabled
    }
  }
  $('.foot .climate').innerHTML =
    icon(weatherIcons[options.weather]) +
    seasons[options.season] +
    ' · ' +
    weatherNames[options.weather] +
    '<span class="time">' +
    clock(options.hour) +
    '</span>' +
    icon('ChevronUp', 15)
  panorama.style(options)
  audio.setVolume(options.volume)
  if (!playing) audio.update({ ...options, menu: true, speed: 0 })
  game?.sync()
}
function enableSound(on) {
  audioEnabled = audio.enable(on)
  options.sound = audioEnabled
  if (on && !audioEnabled) notify('当前设备无法启用声音')
  store('options', options)
  refresh()
}
function closePanel() {
  cleanup?.()
  cleanup = null
  panel = null
  dialog.close()
  dialog.replaceChildren()
  game?.pause(false)
  if (playing) $('#game').focus({ preventScroll: true })
}
function openFrame(id, title, symbol, html) {
  cleanup?.()
  cleanup = null
  panel = id
  game?.pause(true)
  dialog.className = id + '-modal' + (playing ? ' in-game' : '')
  dialog.setAttribute('aria-label', title)
  dialog.innerHTML =
    id === 'map'
      ? ''
      : `<div class="modal-head"><h2>${icon(symbol, 22)}${title}</h2>${circle('close', 'X', '关闭')}</div><div class="modal-body">${html}</div>`
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function openMap() {
  openFrame('map', '校园地图', 'Map')
  const position = playing ? game.outside() : saved
  const current = position ? [position.x, position.z] : [986, 700]
  cleanup = mountMap(dialog, {
    current,
    mode: position?.mode || 'walk',
    close: closePanel,
    go: (plan) => enter('route', plan),
    jump: (poi) => enter('jump', poi),
    tour: (index) => enter('tour', trips[index]),
  })
}
function rolePanel() {
  openFrame(
    'role',
    '角色选择',
    'UserRound',
    `
    <div class="portraits">${['male', 'female'].map((gender, i) => choice('gender', gender, `<img src="${asset(gender + '.webp')}" alt=""><span>${i ? '女生' : '男生'}${options.gender === gender ? icon('CircleCheck', 18) : ''}</span>`, options.gender === gender)).join('')}</div>
    <div class="view-choice">${choice('first', 'third', '第三人称', !options.first)}${choice('first', 'first', '第一人称', options.first)}</div>
    <button class="primary wide" data-do="close">确定</button>
  `,
  )
}
function environment() {
  const seasonIcons = ['Flower2', 'Sun', 'Leaf', 'Snowflake']
  const time = Math.round(options.hour * 60) % 1440
  openFrame(
    'env',
    '环境设置',
    'SunMoon',
    `
    <div class="cap">季节</div>
    <div class="row4">${seasons.map((s, i) => choice('season', i, icon(seasonIcons[i]) + s[0], options.season === i)).join('')}</div>
    <div class="cap">天气</div>
    <div class="row4 weather">${Object.entries(weatherNames)
      .map(([v, n]) => choice('weather', v, icon(weatherIcons[v], 21) + n, options.weather === v))
      .join('')}</div>
    <label class="cap" for="hour">时间<output>${clock(options.hour)}</output></label>
    <div class="slider">${icon('Moon', 16)}<input type="range" id="hour" min="0" max="1439" step="1" value="${time}" />${icon('Moon', 16)}</div>
    ${switcher('cycle', '自动昼夜循环', options.cycle)}
    <div class="cap">一键切换</div><div class="presets">${presets.map(([label, season, weather, hour], i) => choice('preset', i, label, season === options.season && weather === options.weather && Math.abs(hour - options.hour) < 0.01)).join('')}</div>
    <button class="primary wide" data-do="close">完成</button>`,
  )
}
function settings() {
  openFrame(
    'settings',
    '设置',
    'Settings',
    `
    <div class="cap">画质</div><div class="row4">${qualityLabels.map((s, i) => choice('quality', i, s, options.quality === i)).join('')}</div>
    <label class="cap" for="sensitivity">视角灵敏度<output>${Math.round(100 * options.sensitivity)}%</output></label>
    <input type="range" id="sensitivity" min=".3" max="2" step=".05" value="${options.sensitivity}">
    ${switcher('sound', '环境音效与音乐', audioEnabled)}
    <label class="cap" for="volume">音乐音量<output>${Math.round(options.volume * 100)}%</output></label>
    <input type="range" id="volume" min="0" max="1" step=".01" value="${options.volume}">
    ${switcher('mini', '显示小地图', options.mini)}
    <div class="settings-links">${[
      ['env', 'SunMoon', '环境设置'],
      ['role', 'UserRound', '角色选择'],
      ['help', 'CircleHelp', '操作指南'],
      ['offline', 'CloudDownload', '离线校园'],
      ['about', 'Info', '关于项目'],
      playing ? ['home', 'House', '返回首页'] : ['reset', 'RotateCcw', '恢复默认设置'],
    ]
      .map(([id, s, label]) => `<button data-do="${id}">${icon(s, 18)}${label}</button>`)
      .join('')}</div>`,
  )
}
function help() {
  const keys = [
    ['W A S D', '移动 / 驾驶'],
    ['拖动画面', '转动视角'],
    ['Shift', '奔跑 / 加速'],
    ['空格', '跳跃 / 刹车'],
    ['V', '切换人称'],
    ['F', '上车、下车或进出建筑'],
    ['1 – 5', '切换出行方式'],
    ['M', '校园地图'],
    ['Q / E', '航拍下降 / 上升'],
    ['P', '摄影模式'],
    ['H', '隐藏或显示界面'],
    ['Esc', '关闭面板 / 设置'],
  ]
  openFrame(
    'help',
    '操作指南',
    'CircleHelp',
    `<p>拖动画面环顾四周。手机可用左下摇杆移动，使用右侧按钮跳跃、刹车或升降。</p>
    <div class="guide">${keys.map(([k, a]) => `<div><kbd>${k}</kbd>${a}</div>`).join('')}</div>
    <p>点击小地图，选好起点与终点，按蓝色箭头前进。点击「自动带路」可以跟随路线，手动移动即可接管。走近图书馆、教学 A 楼和子衿餐厅的入口可进入室内。</p><button class="primary wide" data-do="close">知道了</button>`,
  )
}
function about() {
  openFrame(
    'about',
    '关于回到开元',
    'Info',
    `<img src="${asset('gate.webp')}" class="gate" alt="开元校区东大门"><h3>回到开元 · V1.0</h3>
    <p>洛阳理工学院开元校区的个人漫游作品。道路与楼宇参照校区示意图建模，图书馆一层参考馆方平面图。距离、交通规则、教室和餐厅内景为虚拟场景设定，实地出行请以校内标识为准。</p>
    <p>漫游进度与偏好保存在此浏览器。离线资源可在浏览器的站点存储设置中清除。</p>
    <p>封面以校方图书馆航拍和詹一凡的校区影像为基础合成，配合天空与秋叶素材。校徽与校名取自学校网站。</p>
    <div class="credits"><a href="https://www.lit.edu.cn/xxgk/xqsyt.htm" target="_blank" rel="noopener">校区示意图</a><a href="https://www.lit.edu.cn/tsg/info/1273/14008.htm" target="_blank" rel="noopener">图书馆平面图</a><a href="${asset('credits.txt')}" download="credits.txt">素材与许可</a></div>`,
  )
}
function offlinePanel() {
  openFrame('offline', '离线校园', 'CloudDownload', `<div id="cache-content"><p>正在检查本地资源…</p></div>`)
  checkCache()
}
async function checkCache() {
  if (globalThis.KAIYUAN_FILES) {
    $('#install-label').textContent = '本地离线版'
    if (panel === 'offline') {
      $('#cache-content').innerHTML =
        '<div class="offline-icon">' +
        icon('CloudCheck', 48) +
        '</div><h3>校园资源已内置</h3><p>用浏览器打开这份 HTML 文件，随时都可以离线漫游。进度会保存在当前浏览器里。</p><button class="primary wide" data-do="close">完成</button>'
    }
    return
  }
  try {
    const { ready, supported, size } = await offlineInfo()
    $('#install-label').textContent = ready ? '离线校园已就绪' : '下载离线校园'
    if (panel !== 'offline') return
    const amount = (size / (1024 * 1024)).toFixed(1) + ' MB'
    const content = $('#cache-content')
    if (!supported) {
      content.innerHTML =
        '<p>离线校园需要通过 HTTPS 或 localhost 打开正式部署版，并允许浏览器存储站点数据。</p>'
      return
    }
    content.innerHTML = `<div class="offline-icon">${icon(ready ? 'CloudCheck' : 'CloudDownload', 48)}</div><h3>${ready ? '校园已下载到此设备' : '下载完整校园'} · ${amount}</h3>
      <p>${ready ? '断网后，在同一浏览器打开当前网址即可继续漫游。清除站点数据后需要重新下载。' : '保存校园场景、地图、人物和声音。下载完成后，用这个浏览器访问同一网址即可离线漫游。'}</p>
      <button class="primary wide" data-do="${ready ? 'close' : 'download'}">${ready ? '完成' : '开始下载'}</button>`
    if (progress != null) displayProgress(progress)
  } catch {
    if ($('#cache-content'))
      $('#cache-content').innerHTML =
        '<p>无法获取资源清单，请联网后重试。</p><button class="primary wide" data-do="offline">重试</button>'
  }
}
function displayProgress(percent) {
  progress = percent
  const button = $('#cache-content [data-do=download]')
  if (!button) return
  button.disabled = true
  button.textContent = '正在下载　' + Math.floor(percent * 100) + '%'
}
async function download() {
  if (progress != null) return
  displayProgress(0)
  try {
    await installOffline(displayProgress)
    progress = null
    await checkCache()
    if (panel !== 'offline') notify('离线校园下载完成')
  } catch (error) {
    progress = null
    if (panel === 'offline')
      $('#cache-content').innerHTML =
        '<p>下载中断。请检查网络与设备存储空间后继续。</p><button class="primary wide" data-do="download">继续下载</button>'
    else notify('离线下载中断，请在联网后重试')
    console.warn(error)
  }
}
function reset() {
  Object.assign(options, defaultSettings)
  enableSound(false)
  settings()
}
function updateOption(key, value) {
  if (key === 'preset') {
    const [, season, weather, hour] = presets[value]
    Object.assign(options, { season, weather, hour, cycle: false })
  } else if (key === 'first') options.first = value === 'first'
  else if (key === 'cycle' || key === 'mini') options[key] = !options[key]
  else options[key] = ['quality', 'season'].includes(key) ? Number(value) : value
  store('options', options)
  refresh()
  const position = dialog.scrollTop
  if (panel === 'settings') settings()
  if (panel === 'env') environment()
  if (panel === 'role') rolePanel()
  dialog.scrollTop = position
}
async function enter(type, payload) {
  if (busy) return
  clearTimeout(timer)
  $('#toast').hidden = true
  busy = true
  if (options.sound && !audioEnabled) enableSound(true)
  closePanel()
  try {
    if (!game) {
      $('#loader').hidden = false
      engine ??= import('./game.js')
      const module = await engine
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      game = module.createGame({ canvas: $('#game'), options, notify, audio, perform, storeSession })
    }
    home.hidden = true
    root.hidden = false
    playing = true
    game.enter(type, payload)
    refresh()
  } catch (error) {
    console.error(error)
    engine = null
    goHome()
    openFrame(
      'error',
      '暂时无法进入校园',
      'Info',
      '<p>请确认浏览器已启用硬件加速并支持 WebGL 2，再刷新页面重试。地图可以单独打开。</p><button data-do="map" class="primary wide">查看校园地图</button>',
    )
  } finally {
    busy = false
    $('#loader').hidden = true
  }
}
function goHome() {
  if (panel) closePanel()
  clearTimeout(timer)
  $('#toast').hidden = true
  game?.stop()
  playing = false
  root.hidden = true
  home.hidden = false
  panorama.start()
  refresh()
}
const actions = {
  close: closePanel,
  map: openMap,
  home: goHome,
  about,
  help,
  settings,
  reset,
  role: rolePanel,
  env: environment,
  offline: offlinePanel,
  download,
  start: () => enter('start', saved),
  restart: () => enter('start'),
  flight: () => enter('flight'),
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('请使用浏览器菜单切换全屏')
    }
  },
  sound() {
    enableSound(!audioEnabled)
    if (panel === 'settings') settings()
  },
}
function perform(key, value) {
  if (busy) return
  if (Object.hasOwn(actions, key)) actions[key]()
  else if (['season', 'weather', 'preset', 'gender', 'first', 'quality', 'cycle', 'mini'].includes(key))
    updateOption(key, value)
  else if (playing) game?.act(key, value)
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-do]')
  if (button && !button.disabled) perform(button.dataset.do, button.dataset.value)
})
dialog.addEventListener('input', (e) => {
  const key = e.target.id
  if (!['hour', 'sensitivity', 'volume'].includes(key)) return
  const value = Number(e.target.value)
  options[key] = key === 'hour' ? value / 60 : value
  $('label[for="' + key + '"] output').textContent =
    key === 'hour' ? clock(options.hour) : Math.round(100 * value) + '%'
  if (key === 'hour')
    dialog.querySelectorAll('[data-do="preset"]').forEach((el) => el.setAttribute('aria-pressed', false))
  store('options', options)
  refresh()
})
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return
  const rect = dialog.getBoundingClientRect()
  if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    closePanel()
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  closePanel()
})
document.addEventListener('fullscreenchange', refresh)
window.addEventListener('pagehide', () => {
  if (playing) game.save()
})
if (options.sound)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.target.closest('[data-do="sound"]') && !audioEnabled) enableSound(true)
    },
    { once: true },
  )
panorama.start()
refresh()
checkCache()
