import * as THREE from 'three'
import { kit, texture, lambert } from './world-kit.js'

const sides = [-1, 1]
const white = 0xfffcf4,
  paper = 0xf2eee3,
  brass = 0xce9b51,
  oak = 0xb77b49
const lightOak = 0xe7be89,
  darkOak = 0x875736,
  iron = 0x334444,
  teal = 0x246357
const height = 4.85
const pi = Math.PI

// Decorative courtyard behind the window mullions, painted once per room.
function courtyard(random) {
  return texture(1024, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#9ccfe7')
    sky.addColorStop(0.58, '#fff5cb')
    sky.addColorStop(1, '#acbf81')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    for (let x = -75; x < w; x += 310) {
      const y = 115 + random() * 62
      ctx.fillStyle = '#e9dcc5'
      ctx.fillRect(x, y, 292, h)
      ctx.fillStyle = '#cfbea7'
      ctx.fillRect(x - 9, y, 310, 12)
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 5; j++) {
          ctx.fillStyle = '#87a5a9'
          ctx.fillRect(x + i * 45 + 17, y + j * 55 + 24, 31, 32)
          ctx.fillStyle = '#d1d9cb'
          ctx.fillRect(x + i * 45 + 30, y + j * 55 + 24, 3, 32)
        }
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = random() * w,
        y = 80 + random() * 275
      ctx.fillStyle = '#8d8363'
      ctx.fillRect(x - 6, y, 12, h)
      for (let j = 0; j < 250; j++) {
        const theta = random() * pi * 2,
          r = Math.sqrt(random()) * 119
        const dx = Math.cos(theta) * r,
          dy = Math.sin(theta) * r * 0.86
        ctx.fillStyle = 'hsl(' + (66 + 34 * random()) + ', 44%, ' + (61 + random() * 17 - dy * 0.2) + '%)'
        ctx.beginPath()
        ctx.arc(x + dx, y + dy, 3 + random() * 13, 0, 2 * pi)
        ctx.fill()
      }
    }
    ctx.fillStyle = 'rgba(255,251,231,.16)'
    ctx.fillRect(0, 0, w, h)
  })
}

function sunlight() {
  const map = texture(512, 512, (ctx, w, h) => {
    const light = ctx.createLinearGradient(0, 0, 0, h)
    light.addColorStop(0, 'rgba(255,241,172,.55)')
    light.addColorStop(1, 'rgba(255,249,210,.05)')
    ctx.fillStyle = light
    ctx.transform(0.72, 0, 0.28, 1, 0, 0)
    for (let i = 0; i < 3; i++) {
      ctx.fillRect((i * w) / 3 + 5, 0, w / 3 - 10, h * 0.62)
      ctx.fillRect((i * w) / 3 + 5, h * 0.64, w / 3 - 10, h * 0.36)
    }
  })
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    blending: THREE.AdditiveBlending,
  })
}

function roomKit(scene) {
  const m = kit(scene)
  const { box, ball, post, shade, sign, rand } = m
  const windowView = new THREE.MeshBasicMaterial({ map: courtyard(rand) })
  const sun = sunlight()
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff5df })
  const blockers = []
  function block(x, z, width, depth) {
    blockers.push({ x, z, halfWidth: width / 2 + 0.26, halfDepth: depth / 2 + 0.26 })
  }
  function clear(x, z) {
    for (const obstacle of blockers) {
      if (Math.abs(x - obstacle.x) < obstacle.halfWidth && Math.abs(z - obstacle.z) < obstacle.halfDepth)
        return false
    }
    return true
  }
  function window(x, z, width, angle) {
    const nx = Math.sin(angle),
      nz = Math.cos(angle)
    const tx = nz,
      tz = -nx
    m.put(m.plane, windowView, 0xffffff, x, 2.396, z, width, 3.05, 1, angle, false)
    for (let i = -1.5; i <= 1.5; ++i) {
      box(x + (tx * i * width) / 3, 2.41, z + (tz * i * width) / 3, 0.058, 3.17, 0.114, iron, angle)
    }
    for (const y of [0.89, 3.06, 3.93]) box(x, y, z, width, 0.072, 0.127, iron, angle)
    box(x + nx * 0.053, 0.856, z + nz * 0.053, width + 0.13, 0.091, 0.314, oak, angle)
  }
  function shell(halfWidth, rear, front, accent, entry = true) {
    const center = (rear + front) / 2,
      depth = rear - front,
      w = halfWidth * 2
    box(0, -0.081, center, w + 0.1, 0.151, depth, 0xdcd3c1)
    box(0, height + 0.077, center, w + 0.1, 0.151, depth, white)
    for (const s of sides) {
      const x = s * halfWidth
      box(x, height / 2, center, 0.18, height, depth, paper)
      box(x - 0.1 * s, 0.135, center, 0.082, 0.27, depth, accent)
      if (s < 0 || entry) {
        box(0, height / 2, s > 0 ? rear : front, w, height, 0.194, paper)
        box(0, 0.155, s > 0 ? rear - 0.116 : front + 0.116, w, 0.31, 0.068, accent)
      } else {
        // Opening onto the library passage, with room for its door frame.
        for (const side of sides) {
          const x = (side * (halfWidth + 2.4)) / 2
          box(x, height / 2, rear, halfWidth - 2.4, height, 0.194, paper)
          box(x, 0.155, rear - 0.116, halfWidth - 2.4, 0.31, 0.068, accent)
        }
      }
    }
    for (let z = front + 2.22; z < rear - 1.24; z += 4.18) {
      box(0, height - 0.128, z, w, 0.256, 0.35, 0xe5dfcf)
      for (const s of sides) {
        window(s * (halfWidth - 0.127), z, 3.38, (-s * pi) / 2)
        box(s * (halfWidth - 0.32), height / 2, z - 1.92, 0.48, height, 0.36, 0xece7db)
        box(s * (halfWidth - 0.308), 0.186, z - 1.92, 0.531, 0.366, 0.414, accent)
        box(s * halfWidth * 0.53, height - 0.316, z, 3.42, 0.118, 0.382, 0x958b7d)
        box(s * halfWidth * 0.53, height - 0.38, z, 3.38, 0.021, 0.354, white, 0, lamp)
      }
      m.flat(-halfWidth + 3.36, 0.005, z, 4.82, 6.46, 0xffffff, -pi / 2, sun)
    }
    for (let x = -halfWidth + 0.8; x < halfWidth; x += 1.25)
      box(x, -0.003, center, 0.012, 0.006, depth, 0xb8b3a5)
    for (let z = front + 1; z < rear; z += 1.25) box(0, -0.003, z, w, 0.006, 0.012, 0xb8b3a5)
    if (entry) doorway(0, rear)
  }
  function doorway(x, z) {
    box(x, 1.52, z - 0.231, 3.63, 3.04, 0.15, darkOak)
    for (const s of sides) {
      box(x + s * 0.85, 1.425, z - 0.341, 1.646, 2.85, 0.105, oak)
      box(x + s * 0.85, 1.921, z - 0.404, 1.193, 1.43, 0.033, 0x9bb7b5)
      box(x + s * 0.2, 1.15, z - 0.433, 0.048, 0.46, 0.06, brass)
    }
    sign('返回校园  ·  EXIT', x, 3.31, z - 0.35, pi, 2.36, 0.331, '#f4fff5', '#235848')
  }
  function plant(x, z, scale = 1) {
    block(x, z, 0.58 * scale, 0.58 * scale)
    shade(x, z, 1.56, 1.56)
    post(x, 0.263 * scale, z, 0.537 * scale, 0.526 * scale, 0xf8e8d0)
    post(x, 0.511 * scale, z, 0.57 * scale, 0.066 * scale, 0xd7b891)
    post(x, 0.553 * scale, z, 0.502 * scale, 0.031 * scale, darkOak)
    for (let i = 0; i < 16; ++i) {
      const theta = rand() * 2 * pi,
        r = rand() * 0.28 * scale
      const h = (0.488 + 0.672 * rand()) * scale - r
      ball(
        x + r * Math.cos(theta),
        0.572 * scale + h / 2,
        z + r * Math.sin(theta),
        0.18 * scale,
        h,
        0.173 * scale,
        [0x2d7252, 0x528845, 0x95ba65, 0x447343][i % 4],
      )
    }
  }
  function hangingLight(x, z, y, size, tint) {
    post(x, (y + height) / 2, z, 0.029, height - y, iron)
    post(x, y + 0.09, z, size * 0.39, 0.21, tint)
    post(x, y - 0.053, z, size, 0.132, tint)
    post(x, y - 0.125, z, size * 0.89, 0.038, white, lamp)
  }
  function table(x, z, w, d) {
    box(x, 0.774, z, w, 0.078, d, lightOak)
    box(x, 0.699, z, w - 0.138, 0.081, d - 0.175, oak)
    for (const s of sides) {
      for (const t of sides)
        box(x + s * (w / 2 - 0.139), 0.35, z + t * (d / 2 - 0.139), 0.069, 0.7, 0.069, iron)
    }
    shade(x, z, w * 1.5, d * 1.86)
  }
  function chair(x, z, facing, tint) {
    box(x, 0.46, z, 0.47, 0.061, 0.485, tint)
    box(x, 0.737, z + facing * 0.218, 0.471, 0.344, 0.067, tint)
    for (const s of sides) {
      post(x + 0.191 * s, 0.36, z + facing * 0.188, 0.039, 0.72, iron)
      post(x + 0.191 * s, 0.223, z - facing * 0.188, 0.039, 0.446, iron)
    }
    shade(x, z, 1.01, 0.911)
  }
  return { ...m, window, block, clear, shell, doorway, plant, hangingLight, table, chair, lamp }
}

function bookRows(random) {
  const books = ['#7e5740', '#6c8882', '#c95438', '#8a493b', '#e8b85b', '#fdf6e3', '#3e5b6b', '#638e9c']
  return lambert(
    texture(1024, 512, (ctx, w, h) => {
      ctx.fillStyle = '#432f23'
      ctx.fillRect(0, 0, w, h)
      for (let row = 0; row < 6; ++row) {
        const bottom = ((row + 1) * h) / 6
        let x = 0
        while (x < w) {
          const width = Math.floor(6 + random() * 12),
            height = 47 + random() * 32
          ctx.fillStyle = books[Math.floor(random() * books.length)]
          ctx.fillRect(x, bottom - height, width, height)
          ctx.fillStyle = '#f1ead3'
          ctx.fillRect(x + 1, bottom - 19, width - 2, 13)
          ctx.fillStyle = '#463728'
          ctx.fillRect(x + 2, bottom - 11, width - 4, 2)
          ctx.fillStyle = random() > 0.5 ? '#f5e8bc' : '#2b5053'
          for (let j = 0; j < 4; ++j) ctx.fillRect(x + 2, bottom - height + 5 + j * 5, width - 4, 3)
          x += width + 1 + (random() > 0.93 ? 12 : 0)
        }
      }
    }),
  )
}

function shelves(m, x, z, books, name) {
  const { box, sign, block, shade } = m
  block(x, z, 4.52, 0.69)
  shade(x, z, 6.39, 2.43)
  box(x, 1.132, z, 4.52, 2.264, 0.644, darkOak)
  for (const s of sides) {
    m.put(m.plane, books, 0xffffff, x, 1.155, z + s * 0.336, 4.38, 2.038, 1, s > 0 ? 0 : pi, false)
    box(x + 2.237 * s, 1.153, z, 0.095, 2.306, 0.772, oak)
    box(x + 2.292 * s, 1.68, z, 0.046, 0.694, 0.553, teal)
    sign(name, x + 2.318 * s, 1.68, z, (s * pi) / 2, 0.484, 0.14, '#fdf6db', '#266055')
  }
  for (let i = 0; i <= 6; i++) box(x, 0.136 + i * 0.3396, z, 4.472, 0.034, 0.72, lightOak)
  for (const dx of [-1.11, 0, 1.11]) box(x + dx, 1.15, z, 0.052, 2.233, 0.728, oak)
  box(x, 2.256, z, 4.61, 0.095, 0.817, oak)
}

// The first-floor reference places 自然科学书库（一） off the curved passage.
// Coordinates here describe the walkable excerpt, in local metres.
function library(m) {
  const { box, post, sign, plant, shade } = m
  m.shell(12, 2, -15, oak, false)
  const corridor = (z) => 0.053 * (z - 2) ** 2
  const half = 3.1
  box(4, -0.09, 8.5, 22, 0.171, 13.1, 0xdcd3c1)
  box(4, height + 0.091, 8.5, 22, 0.175, 13.1, paper)
  for (let i = 0; i < 10; ++i) {
    const from = 2 + i * 1.3,
      to = from + 1.3
    const x = (corridor(from) + corridor(to)) / 2,
      z = (from + to) / 2
    const dx = corridor(to) - corridor(from),
      angle = Math.atan2(dx, 1.3)
    const depth = Math.hypot(dx, 1.3) + 0.05
    for (const s of sides) {
      const wall = x + s * half
      box(wall, height / 2, z, 0.16, height, depth, paper, angle)
      box(wall - s * 0.091, 0.387, z, 0.06, 0.774, depth, oak, angle)
      box(wall - s * 0.101, 4.006, z, 0.068, 0.212, depth, oak, angle)
      box(x + s * 2.12, 0.002, z, 0.037, 0.008, depth, brass, angle)
      if (s < 0)
        m.window(wall + 0.15 * Math.cos(angle), z - 0.15 * Math.sin(angle), depth - 0.104, pi / 2 + angle)
    }
    if (i % 2 === 0) {
      box(x, height - 0.136, z, 6.4, 0.265, 0.18, lightOak)
      box(x, height - 0.277, z, 3.12, 0.039, 0.15, white, 0, m.lamp)
    }
  }
  box(corridor(15), height / 2, 15, 6.35, height, 0.18, paper)
  m.doorway(corridor(15), 15)
  for (const s of sides) {
    box(s * 2.42, 1.628, 2, 0.315, 3.256, 0.422, oak)
    box(s * 2.26, 1.572, 2.16, 0.051, 3.143, 0.051, brass)
    plant(s * 2.98, 1.13, 1.23)
    plant(s * 9.91, -13.27, 1.38)
    for (const z of [-2.32, -6.73, -11.2]) {
      const x = 8.42 * s
      m.block(x, z, 3.16, 2.749)
      m.table(x, z, 3.12, 1.487)
      m.hangingLight(x, z, 2.87, 0.748, teal)
      for (const t of sides) {
        for (const u of sides) m.chair(x + t * 0.768, z + u * 1.029, u, oak)
        box(x + 0.791 * t, 0.85, z + 0.348 * s, 0.268, 0.072, 0.343, teal, 0.117)
        box(x + 0.809 * t, 0.918, z + 0.341 * s, 0.276, 0.067, 0.363, paper, -0.14)
        post(x + 0.494 * t, 1.066, z, 0.033, 0.52, brass)
      }
      box(x, 1.346, z, 1.41, 0.168, 0.234, teal)
      box(x, 1.256, z, 1.35, 0.02, 0.189, white, 0, m.lamp)
    }
  }
  box(0, 3.903, 2, 5.103, 1.894, 0.279, lightOak)
  box(0, 3.392, 2.161, 5.128, 0.821, 0.075, darkOak)
  sign('自然科学书库（一）', 0, 3.405, 2.212, 0, 4.042, 0.482, '#fff2ce', '#865535')
  sign('1F   ·   出  口', 0, 3.341, 1.812, pi, 2.828, 0.416, '#fff4d8', '#286658')
  for (const z of [4, 8.15, 12.35]) plant(corridor(z) + 2.15, z)
  for (const z of [-2.61, -5.531, -8.45, -11.368]) {
    const books = bookRows(m.rand)
    shelves(m, -3.847, z, books, '数理')
    shelves(m, 3.847, z, books, '工程')
  }
  for (const x of [-7, -3.5, 0, 3.5, 7]) m.window(x, -14.88, 3.01, 0)
  for (const z of [-1.4, -5.58, -9.76, -13.94]) m.hangingLight(0, z, 3.78, 0.695, brass)
  shade(0, 1.83, 7.12, 1.861)
  const spawn = [corridor(9.42), 9.42, -0.543]
  const goal = [0, -6.96]
  const route = [spawn.slice(0, 2), [corridor(6.7), 6.7], [corridor(4.5), 4.5], [0, 2], goal]
  function canStep(x, z) {
    if (z < -14.51 || z > 14.15) return false
    if (z >= 1.54 && z <= 2.49 && Math.abs(x) > 1.936) return false
    if (z < 1.54 && Math.abs(x) > 11.059) return false
    if (z > 2.49 && Math.abs(x - corridor(z)) > 2.5) return false
    return m.clear(x, z)
  }
  return { spawn, exit: [corridor(13.974), 13.974], goal, route, canStep }
}

function diningHall(m) {
  const { box, ball, post, lamp, sign, plant, block, table, chair, hangingLight, rand } = m
  m.shell(12, 12, -12, teal)
  const windows = [
    ['豫味小炒', '#9c4a31'],
    ['洛阳汤馆', '#386456'],
    ['手工面食', '#b26b34'],
    ['盖浇米饭', '#386456'],
    ['豆浆饮品', '#9c4a31'],
  ]
  for (let i = 0; i < windows.length; ++i) {
    const x = (i - 2) * 4.31
    const [label, tint] = windows[i]
    box(x, 2.98, -9.93, 4.325, 1.65, 0.672, darkOak)
    box(x, 2.245, -9.975, 4.19, 0.136, 0.866, oak)
    box(x, 2.16, -9.918, 3.809, 0.047, 0.757, white, 0, lamp)
    sign(label, x, 2.969, -9.571, 0, 4.17, 1.093, '#fff0d4', tint)
    box(x, 0.468, -9.918, 4.31, 0.936, 0.93, teal)
    box(x, 0.936, -9.849, 4.32, 0.132, 1.127, 0xf8e5cb)
    box(x, 0.771, -9.434, 4.309, 0.044, 0.052, brass)
    block(x, -10.6, 4.3, 2.72)
    for (const s of sides) post(x + 2.143 * s, 1.55, -9.67, 0.108, 1.189, oak)
    for (let j = -2; j <= 2; j++) {
      const trayX = x + j * 0.682
      box(trayX, 1.051, -9.767, 0.606, 0.114, 0.528, 0xc3cacc)
      const tint = [0x9b4726, 0x7f9d35, 0xe9a33c, 0xe8c878][(i + j + 2) % 4]
      ball(trayX, 1.103, -9.76, 0.52, 0.109, 0.442, tint)
      box(trayX, 1.131, -9.432, 0.257, 0.149, 0.034, white)
    }
    for (let k = -1; k <= 1; k++) {
      box(x + k * 1.19, 1.046, -11.54, 1.15, 2.091, 0.608, 0xc9d2ce)
      box(x + k * 1.19, 1.18, -11.213, 1.1, 0.079, 0.052, 0x9aaca4)
    }
  }
  box(0, 4.187, -10, 21.86, 0.862, 0.942, oak)
  sign('子 衿 餐 厅', 0, 4.204, -9.51, 0, 6.01, 0.702, '#fff5db', '#ab6d3e')
  for (const s of sides) {
    plant(s * 10.434, -7.831, 1.62)
    plant(s * 10, 10.41, 1.55)
    plant(s * 3.15, 10.41, 1.384)
    for (const x of [3.62 * s, 8.149 * s]) {
      for (const z of [-5.204, -1.783, 1.638, 5.059, 8.48]) {
        table(x, z, 2.678, 1.154)
        block(x, z, 2.767, 2.33)
        const color = x * s < 5 ? teal : 0xb4593b
        hangingLight(x, z, 3.007, 0.483, color)
        box(x, 0.923, z, 0.283, 0.217, 0.157, white)
        for (const u of sides) {
          for (const v of sides) {
            chair(x + u * 0.695, z + v * 0.906, v, color)
            if (rand() > 0.83) {
              post(x + u * 0.677, 0.876, z + v * 0.282, 0.237, 0.134, white)
              ball(x + u * 0.677, 0.947, z + v * 0.282, 0.207, 0.03, 0.207, 0xe89435)
            }
          }
        }
      }
    }
  }
  const spawn = [0, 6.38, 0],
    exit = [0, 11.01],
    goal = [0, -7.63]
  const canStep = (x, z) => Math.abs(x) < 11.05 && Math.abs(z) < 11.38 && m.clear(x, z)
  return { spawn, exit, goal, canStep, route: [spawn.slice(0, 2), goal] }
}

function chalkboard() {
  return lambert(
    texture(1536, 416, (ctx, w, h) => {
      ctx.fillStyle = '#194a45'
      ctx.fillRect(0, 0, w, h)
      ctx.font = '56px KaiTi, STKaiti, serif'
      ctx.fillStyle = '#fff6db'
      ctx.fillText('高等数学    ·    定积分', 51, 85)
      ctx.fillStyle = '#ffffb4'
      ctx.fillRect(48, 101, 646, 3)
      ctx.font = 'italic 56px Georgia, serif'
      ctx.fillStyle = '#faffea'
      ctx.fillText('∫  f(x) dx  =  F(x)  +  C', 98, 202)
      ctx.fillText('∫  cos(x) dx  =  sin(x)  +  C', 98, 309)
      ctx.strokeStyle = '#eaf3df'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(871, 215)
      ctx.lineTo(1461, 215)
      ctx.moveTo(990, 34)
      ctx.lineTo(990, 369)
      ctx.stroke()
      ctx.beginPath()
      ctx.strokeStyle = '#ffe08a'
      ctx.lineWidth = 5
      for (let i = -116; i <= 451; ++i) ctx.lineTo(990 + i, 215 - 101 * Math.sin(i / 67))
      ctx.stroke()
      ctx.font = 'italic 39px Georgia, serif'
      ctx.fillStyle = '#fff3cd'
      ctx.fillText('y = sin x', 1191, 92)
    }),
  )
}

function classroom(m) {
  const { box, post, sign, plant, block, table, chair, rand } = m
  m.shell(8.43, 10, -10, oak)
  box(0, 2.369, -9.689, 9.812, 2.976, 0.233, darkOak)
  m.put(m.plane, chalkboard(), 0xffffff, 0, 2.369, -9.563, 9.562, 2.74, 1, 0, false)
  box(0, 0.987, -9.462, 9.779, 0.078, 0.278, lightOak)
  box(-2.831, 1.079, -9.423, 0.245, 0.098, 0.148, 0xb7694c)
  sign('致知　致善　致能　致新', 0, 4.309, -9.836, 0, 6.34, 0.642, '#9a3924', '#eee9d9')
  box(-2.697, 0.542, -7.624, 2.38, 1.083, 0.837, oak)
  box(-2.697, 0.624, -7.186, 1.998, 0.648, 0.087, lightOak)
  box(-2.697, 1.138, -7.624, 2.54, 0.113, 0.961, darkOak)
  box(-2.934, 1.387, -7.724, 0.532, 0.374, 0.071, 0x263e48)
  post(-2.934, 1.248, -7.724, 0.07, 0.139, iron)
  block(-2.697, -7.624, 2.527, 0.976)
  box(0, 4.112, -1.681, 0.083, 1.428, 0.083, iron)
  box(0, 3.366, -1.681, 0.714, 0.237, 0.572, white)
  box(0, 3.358, -1.98, 0.197, 0.151, 0.058, iron)
  for (const s of sides) {
    plant(s * 6.855, -8.621, 1.578)
    plant(s * 6.855, 8.324, 1.418)
    for (const x of [s * 2.524, s * 5.691]) {
      for (let j = 0; j < 7; ++j) {
        const z = -4.559 + j * 1.94
        table(x, z, 2.258, 0.68)
        block(x, z + 0.302, 2.274, 1.338)
        for (const u of sides) {
          chair(x + u * 0.564, z + 0.657, 1, 0xcb9258)
          if (rand() > 0.71) {
            const tint = [teal, white, 0xb96638, 0x536e9c][Math.floor(rand() * 4)]
            box(x + u * 0.56, 0.853, z, 0.26, 0.076, 0.325, tint, rand() * 0.28)
            box(x + u * 0.629, 0.823, z + 0.192, 0.197, 0.017, 0.017, iron, -0.118)
          }
        }
      }
    }
  }
  const spawn = [0, 4.59, 0],
    exit = [0, 9.015],
    goal = [0, -6.944]
  const canStep = (x, z) => Math.abs(x) < 7.578 && z > -9.053 && z < 9.35 && m.clear(x, z)
  return { spawn, exit, goal, canStep, route: [spawn.slice(0, 2), goal] }
}

export function createInterior(scene, id) {
  const room = roomKit(scene)
  const build = { library, cafe: diningHall, classroom }[id]
  const navigation = build(room)
  room.finish()({ night: 0 })
  return navigation
}
