import * as T from 'three'
import { isFree, pois } from './atlas.js'
import { nearestRoad } from './path.js'
import { modes } from './trips.js'
import { createWorld } from './world.js'
import { createActors } from './actors.js'
import { createInterior } from './interior.js'
import { createAtmosphere } from './atmosphere.js'
import { createGuidance } from './guidance.js'
import { createNavigation } from './navigation.js'
import { createFlight } from './flight.js'
import { createHud } from './hud.js'
import { bindControls } from './controls.js'
import { moveGround, positionCamera } from './movement.js'
import { savePhoto } from './photo.js'

const entry = {
  x: 986,
  z: 700,
  y: 0,
  yaw: -Math.PI / 2,
  pitch: 0,
  mode: 'walk',
  jump: 0,
  speed: 0,
  room: null,
}
const walkableRooms = pois.filter((p) => p.indoor)
const position = (point) => [point.x, point.z]
const distance = (point, other) => Math.hypot(point.x - other.x, point.z - other.z)
function nearest(point, list) {
  let best = list[0]
  for (const p of list) if (distance(p, point) < distance(best, point)) best = p
  return best
}
function createScene() {
  const scene = new T.Scene()
  return { scene, actors: createActors(scene), guide: createGuidance(scene) }
}
export function createGame({ canvas, options, notify, audio, perform, storeSession }) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  const camera = new T.PerspectiveCamera(59, innerWidth / innerHeight, 0.08, 2100)
  const outsideScene = createScene()
  const world = createWorld(outsideScene.scene)
  const climate = createAtmosphere(outsideScene.scene, renderer)
  const rooms = new Map()
  const state = { ...entry }
  const hud = createHud()
  const flight = createFlight(state)
  const nav = createNavigation({ state, notify, enterRoom, changeMode })
  const controls = bindControls({
    canvas,
    perform,
    look,
    enabled: () => running && !paused && !capturing,
    jump: () => {
      if (!photo && state.mode === 'walk' && !state.y) state.jump = 5.1
    },
  })
  let running = false,
    paused = false,
    photo = false,
    capturing = false,
    zoom = 1
  let frame,
    lastFrame = 0,
    lastSaved = 0,
    lastHud = 0,
    time = 0
  let current = outsideScene,
    lastVehicle = 'bike',
    visibleQuality = -1
  const sceneName = () => {
    if (state.room) return state.room.poi.name + ' · 一层'
    if (state.mode === 'drone') {
      const ray = Math.min(280, Math.max(0, state.y - 7) / Math.max(0.22, Math.tan(-state.pitch)))
      const focus = { x: state.x + Math.sin(state.yaw) * ray, z: state.z - Math.cos(state.yaw) * ray }
      if (Math.hypot(focus.x - 785, focus.z - 700) < 60) return '图书馆 · 九九广场'
      return nearest(focus, pois).name
    }
    const place = nearest(state, pois)
    return distance(state, place) > 100 ? '开元校区' : place.name
  }
  function outside() {
    const point = state.room?.poi ?? state
    const [x, z] = isFree(point.x, point.z) ? position(point) : nearestRoad(position(point))
    return { x, z, mode: state.mode }
  }
  function save() {
    if (!running) return
    const { x, z, y, yaw, pitch, mode, room } = state
    const data = { x, z, y, yaw, pitch, mode }
    if (room) {
      data.roomId = room.id
      data.interior = { x, z, yaw, pitch }
      data.x = room.poi.x
      data.z = room.poi.z
    }
    storeSession(data)
  }
  function enterRoom(poi) {
    nav.stop()
    if (!rooms.has(poi.indoor)) {
      const interior = createScene()
      const sun = new T.DirectionalLight(0xfff1de, 1.52)
      sun.position.set(6, 9, 8)
      interior.scene.add(sun, new T.HemisphereLight(0xfff6ea, 0xd1c8b9, 1.7))
      interior.scene.background = new T.Color(0xe4f2fb)
      interior.layout = { ...createInterior(interior.scene, poi.indoor), id: poi.indoor, poi }
      rooms.set(poi.indoor, interior)
    }
    current.guide.set([])
    current = rooms.get(poi.indoor)
    const [x, z, yaw] = current.layout.spawn
    Object.assign(state, entry, { x, z, yaw, room: current.layout })
    lastHud = 0
  }
  function placeAt(x, z, yaw = -Math.PI / 2) {
    nav.stop()
    current.guide.set([])
    current = outsideScene
    Object.assign(state, entry, { x, z, yaw })
    if (!isFree(x, z)) [state.x, state.z] = nearestRoad([x, z])
    lastHud = 0
  }
  function leaveRoom() {
    const poi = state.room?.poi
    if (!poi) return
    placeAt(poi.x, poi.z, Math.PI / 2)
  }
  function changeMode(mode) {
    if (state.room || !Object.hasOwn(modes, mode) || state.mode === mode) return
    const airborne = state.mode === 'drone'
    state.mode = mode
    state.jump = state.speed = 0
    if (mode === 'drone') {
      flight.launch()
      nav.stop()
      hud.help(mode)
    } else {
      state.y = 0
      if (mode !== 'walk') lastVehicle = mode
      if (airborne) state.pitch = 0
      if (!isFree(state.x, state.z, mode)) {
        const [x, z] = nearestRoad(position(state), mode)
        state.x = x
        state.z = z
        if (!airborne && mode !== 'walk') notify('已移到附近的可通行道路')
      }
      nav.recalibrate()
    }
    lastHud = 0
  }
  function door() {
    if (state.room || state.mode !== 'walk') return null
    return walkableRooms.find((poi) => distance(state, poi) < 7.5) || null
  }
  function restore(data) {
    if (!data || ![data.x, data.z, data.yaw].every(Number.isFinite)) {
      placeAt(entry.x, entry.z)
      return
    }
    placeAt(data.x, data.z, data.yaw)
    if (data.roomId) {
      const poi = walkableRooms.find((p) => p.indoor === data.roomId)
      if (poi) {
        enterRoom(poi)
        if (data.interior && state.room.canStep(data.interior.x, data.interior.z))
          Object.assign(state, data.interior)
      }
      return
    }
    changeMode(data.mode)
    if (state.mode === 'drone') {
      flight.select('free')
      Object.assign(state, { x: data.x, z: data.z, y: Math.max(data.y || 30, 5), yaw: data.yaw })
    }
    state.pitch = data.pitch || 0
  }
  function beginTrip(trip) {
    const stops = trip.stops.map((name) => pois.find((p) => p.name === name))
    const [start, destination, ...rest] = stops
    Object.assign(options, { weather: 'sunny', hour: trip.hour, season: trip.season, cycle: false })
    placeAt(start.x, start.z, start.yaw)
    changeMode(trip.mode)
    if (state.mode === 'drone') {
      flight.launch(true)
      flight.select('tour')
    } else nav.begin(destination, true, rest)
    notify('正在导览 · ' + trip.name)
  }
  function enter(type, payload) {
    controls.clear()
    paused = photo = false
    zoom = 1
    hud.hide(false)
    if (type === 'route') {
      placeAt(...payload.start)
      changeMode(payload.mode)
      nav.begin(payload.destination)
      const next = nav.info()?.path[1]
      if (next) state.yaw = Math.atan2(next[0] - state.x, state.z - next[1])
    } else if (type === 'jump') {
      placeAt(payload.x, payload.z, payload.yaw)
      if (payload.indoor) state.pitch = options.first ? 0.14 : 0.17
      else {
        state.pitch = payload.pitch ?? 0
        notify('已到达' + payload.name)
      }
    } else if (type === 'tour') beginTrip(payload)
    else if (type === 'flight') {
      placeAt(entry.x, entry.z)
      state.mode = 'drone'
      flight.launch(true)
      hud.help('drone')
    } else {
      restore(payload)
      if (!payload) hud.help('walk')
    }
    running = true
    resize()
    canvas.focus({ preventScroll: true })
    lastFrame = performance.now()
    sync()
    render(0.15)
    save()
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(loop)
  }
  function look(dx, dy) {
    dx *= options.sensitivity
    dy *= options.sensitivity
    if (state.mode === 'drone') flight.look(dx, dy)
    else {
      state.yaw += dx
      state.pitch = T.MathUtils.clamp(state.pitch - dy, -1.09, options.first || photo ? 1.28 : 0.54)
    }
  }
  function advance(dt) {
    const input = controls.sample()
    if (options.cycle) options.hour = (options.hour + dt / 30) % 24
    if (state.mode === 'drone') {
      if (input.turn) flight.look(input.turn * dt * 1.4, 0)
      flight.step(dt, input)
      return
    }
    const manual = !!(input.forward || input.side || input.turn || input.brake)
    if (nav.step(dt, manual)) {
      state.y = state.jump = 0
      state.pitch *= Math.exp(-4 * dt)
    } else moveGround(state, dt, input)
    if (state.room) {
      const [x, z] = state.room.exit
      if (Math.hypot(state.x - x, state.z - z) < 1.02) leaveRoom()
    }
  }
  function updateHud() {
    const info = nav.info()
    current.guide.set(photo ? [] : info?.path)
    hud.update({
      state,
      options,
      nav: info,
      locationName: sceneName(),
      flight: flight.type(),
      entry: door(),
      photo,
      zoom,
    })
    audio.update({
      ...options,
      time,
      speed: paused || photo ? 0 : state.speed,
      mode: state.mode,
      indoor: !!state.room,
      menu: false,
    })
  }
  function resize() {
    if (!running) return
    visibleQuality = options.quality
    const maxPixels = [1.05e6, 1.9e6, 3e6, 5.6e6][visibleQuality]
    const device = Math.max(1, devicePixelRatio)
    const resolution = [0.8, 1, 1.35, 1.75][visibleQuality]
    const upperBound = visibleQuality === 3 ? Math.max(device, 1.5) : device
    const pixelRatio = Math.min(resolution, upperBound, Math.sqrt(maxPixels / (innerHeight * innerWidth)))
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  function render(dt, environment = options) {
    const first = positionCamera(camera, state, options, zoom, photo)
    const params = { ...environment, time, dt, camera, indoor: !!state.room, airborne: state.mode === 'drone' }
    const sky = climate.update(params)
    if (!state.room) world.update({ ...params, ...sky })
    current.actors.update({ ...params, ...state, night: state.room ? 0 : sky.night, hidden: first })
    current.guide.update(time, camera, sky.night)
    renderer.render(current.scene, camera)
  }
  function loop(now) {
    if (!running) return
    frame = requestAnimationFrame(loop)
    const dt = T.MathUtils.clamp((now - lastFrame) * 0.001, 0.001, 0.1)
    lastFrame = now
    if (capturing || document.hidden) return
    if (!paused && !photo) {
      time += dt
      advance(dt)
    }
    if (now - lastHud > 125 || !lastHud) {
      updateHud()
      lastHud = now
    }
    if (now - lastSaved > 3500) {
      save()
      lastSaved = now
    }
    if (!paused) render(dt)
  }
  function pause(value) {
    paused = value
    controls.clear()
    if (running) updateHud()
  }
  function sync() {
    if (!running || capturing) return
    if (options.quality !== visibleQuality) resize()
    updateHud()
    if (paused) render(5)
  }
  function togglePhoto() {
    photo = !photo
    zoom = 1
    controls.clear()
    hud.hide(false)
    sync()
  }
  async function capture(postcard) {
    if (capturing) return
    capturing = true
    try {
      render(0.016)
      await savePhoto(canvas, {
        ...options,
        location: sceneName(),
        postcard,
        drawSeason: async (season) =>
          render(5, { ...options, season, weather: season === 3 ? 'snow' : 'sunny' }),
      })
      notify(postcard ? '四季明信片已生成' : '照片已生成')
    } catch (error) {
      notify('照片导出失败，请降低画质后重试')
      console.warn(error)
    } finally {
      render(5)
      capturing = false
    }
  }
  function act(key, value) {
    if (capturing) return
    if (
      photo &&
      !['shutter', 'postcard', 'closephoto', 'photo', 'zoomin', 'zoomout', 'escape', 'hide'].includes(key)
    )
      return
    const entryDoor = door()
    switch (key) {
      case 'escape':
        if (photo) togglePhoto()
        else if (hud.hidden()) hud.hide(false)
        else perform('settings')
        return
      case 'hide':
        hud.hide()
        return
      case 'photo':
      case 'closephoto':
        togglePhoto()
        return
      case 'zoomin':
      case 'zoomout':
        zoom = T.MathUtils.clamp(zoom + (key === 'zoomin' ? 0.25 : -0.25), 0.75, 3)
        break
      case 'shutter':
      case 'postcard':
        capture(key === 'postcard')
        return
      case 'mode':
        changeMode(value)
        break
      case 'fly':
        flight.select(value)
        break
      case 'return':
        leaveRoom()
        break
      case 'inside':
        if (state.room) nav.begin(state.room.poi, true)
        break
      case 'interact':
        if (state.room) leaveRoom()
        else if (entryDoor) enterRoom(entryDoor)
        else changeMode(state.mode === 'walk' ? lastVehicle : 'walk')
        break
      case 'view':
        if (state.mode === 'drone') flight.select(flight.type() === 'top' ? 'free' : 'top')
        else {
          options.first = !options.first
          state.pitch = 0
          notify(options.first ? '第一人称' : '第三人称')
        }
        break
      case 'autorun':
        nav.toggle()
        break
      case 'end':
        nav.stop()
        break
      default:
        return
    }
    sync()
    save()
  }
  function stop() {
    save()
    running = false
    controls.clear()
    cancelAnimationFrame(frame)
  }
  window.addEventListener('resize', resize)
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault()
    pause(true)
    save()
    notify('图形设备暂停，正在等待浏览器恢复')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    pause(false)
    sync()
  })
  return { enter, sync, act, save, stop, outside, pause }
}
