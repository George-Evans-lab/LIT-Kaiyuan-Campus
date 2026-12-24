// Hand-drawn from https://www.lit.edu.cn/xxgk/xqsyt.htm (开元校区).
// Approximate scene metres: +x east, +z south. This is the coordinate source
// for 3D meshes, collision, routing and the top-down map.
import { gateBlocked, gatePois, gateRoofs, innovationCenter, northPoint, southZ } from './gates.js'
import { onStreet, streetBlocked, streetBlocks, streetPois, streetRoads } from './street.js'

export const campus = [
  [15, 872],
  [987, 4],
  [997, 35],
  [997, 957],
  [953, 975],
  [160, 1337],
  [47, 1059],
  [19, 947],
]

export const library = { x: 785, z: 700, inner: 43, outer: 62, start: 1.04, end: 5.24 }

export function arc(x, z, radius, from, to, steps) {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const theta = from + ((to - from) * index) / steps
    return [x + Math.cos(theta) * radius, z + Math.sin(theta) * radius]
  })
}

export const lakes = [
  {
    name: '大明湖',
    points: [
      ...arc(785, 700, 112, Math.PI / 2, Math.PI * 1.5, 38),
      [867, 585],
      [922, 584],
      [997, 568],
      [997, 582],
      [961, 596],
      [929, 603],
      [921, 630],
      [908, 636],
      [888, 628],
      [866, 617],
      [845, 613],
      ...arc(785, 700, 86, Math.PI * 1.5, Math.PI / 2, 38),
      [816, 783],
      [841, 770],
      [867, 742],
      [884, 732],
      [882, 748],
      [858, 777],
      [826, 799],
    ],
  },
  {
    name: '新月湖',
    points: [
      [32, 979],
      [109, 973],
      [192, 976],
      [214, 971],
      [230, 948],
      [255, 940],
      [286, 942],
      [310, 934],
      [333, 911],
      [356, 890],
      [364, 863],
      [377, 837],
      [412, 825],
      [437, 799],
      [457, 780],
      [605, 780],
      [656, 779],
      [681, 770],
      [694, 753],
      [710, 762],
      [697, 777],
      [676, 789],
      [655, 794],
      [466, 794],
      [450, 799],
      [432, 827],
      [391, 848],
      [379, 889],
      [364, 910],
      [351, 936],
      [336, 954],
      [307, 962],
      [281, 979],
      [244, 985],
      [228, 981],
      [218, 991],
      [187, 991],
      [126, 986],
      [77, 990],
      [34, 997],
    ],
  },
]

// Widths and transport permissions describe virtual travel in the scene.
export const roads = []
function road(name, type, width, ...points) {
  roads.push({ name, type, width, points })
}

// East gate, library ring and the lakeside paths.
road('东门北道', 'car', 14, [989, 688], [858, 688])
road('东门南道', 'car', 14, [989, 712], [858, 712])
road('东门步道', 'walk', 5, [985, 688], [985, 712])
road('东门步道', 'walk', 5, [950, 688], [950, 712])
road('东门步道', 'walk', 5, [888, 688], [888, 712])
road('大明路', 'car', 14, ...arc(785, 700, 73, 0, Math.PI * 2, 48))
road('九九广场', 'walk', 9, [747, 700], [858, 700])
road('广场步道', 'walk', 5, [812, 700], [851, 668])
road('广场步道', 'walk', 5, [812, 700], [851, 732])
road('大明桥', 'car', 19, [651, 700], [712, 700])
road('春晖桥', 'walk', 5, [785, 567], [785, 627])
road('大明湖步道', 'walk', 4, ...arc(785, 700, 83, 1.53, 4.7, 45))
road(
  '文萃园',
  'walk',
  5,
  [859, 724],
  [890, 726],
  [903, 742],
  [943, 737],
  [944, 802],
  [915, 863],
  [887, 907],
  [850, 939],
  [820, 939],
)
road('文萃园', 'walk', 5, [943, 737], [943, 712])
road('文萃园', 'walk', 4, [902, 742], [905, 791], [865, 840], [820, 840])
road('文萃园', 'walk', 4, [905, 791], [944, 802])
road('文萃园', 'walk', 4, [865, 840], [887, 907])

// Sports, north residences and the two main north-south roads.
road('明德路', 'car', 14, [940, 155], [940, 558])
road('泳馆步道', 'walk', 5, [949, 72], [987, 72], [987, 162], [940, 162])
road('明德桥', 'car', 14, [940, 558], [940, 621])
road('明德路', 'car', 14, [940, 621], [940, 688])
road('望浦路', 'car', 11, [966, 299], [741, 299], [653, 376], [552, 458])
road('洁兰路', 'car', 13, [940, 567], [760, 567], [733, 571], [700, 596], [669, 642], [659, 674])
road('体育场东道', 'bike', 6, [785, 299], [785, 567])
road('体育场西道', 'bike', 6, [736, 303], [736, 567])
road('体育场南道', 'walk', 4, [786, 531], [940, 531])
road('活动中心路', 'bike', 7, [604, 416], [736, 416])
road('活动中心路', 'bike', 6, [658, 372], [658, 458])
road('琇苑北路', 'car', 9, [736, 458], [495, 458], [495, 627])
road('琇苑步道', 'walk', 4, [610, 458], [610, 538], [692, 538], [692, 607])
road('琇苑步道', 'walk', 4, [610, 505], [736, 505])
road('琇苑步道', 'walk', 4, [495, 530], [610, 530])
road('琇苑步道', 'walk', 4, [573, 530], [573, 627])
road('琇苑步道', 'walk', 4, [573, 578], [642, 578], [685, 600])
road('慈竹路', 'car', 11, [670, 627], [337, 627])
road('修远路', 'car', 14, [659, 674], [653, 700], [653, 768])
road('修远桥', 'car', 14, [653, 768], [653, 806])
road('修远路', 'car', 14, [653, 806], [653, 1059])
road('行知路', 'car', 14, [495, 627], [495, 768])
road('行知桥', 'car', 14, [495, 768], [495, 806])
road('行知路', 'car', 14, [495, 806], [495, 1059])
road('大学广场', 'bike', 11, [572, 700], [653, 700])
road('子衿北路', 'bike', 7, [495, 666], [653, 666])
road('子衿南路', 'bike', 7, [495, 736], [653, 736])
road('子衿步道', 'walk', 5, [580, 666], [580, 736])
road('广场东路', 'walk', 5, [615, 666], [615, 736])

// Teaching and lab quarter.
road('问礼桥', 'car', 16, [819, 764], [820, 805])
road('问礼路', 'car', 16, [820, 805], [820, 1010])
road('杏坛路', 'car', 12, [495, 930], [653, 930], [683, 930], [702, 912], [820, 912])
road('实验路', 'bike', 6, [567, 801], [567, 930])
road('教学西路', 'bike', 6, [653, 839], [679, 839], [694, 864], [694, 961], [710, 1013], [820, 1010])
for (const z of [815, 864, 961]) road('教学步道', 'walk', 4, [694, z], [820, z])
road('教学步道', 'walk', 4, [694, 861], [694, 810])
road('教学步道', 'walk', 4, [653, 880], [694, 880])
road('实验步道', 'walk', 4, [567, 843], [653, 843])
road('实验步道', 'walk', 4, [567, 885], [653, 885])

// West track, residences and the paths around Crescent Lake.
road('见贤路', 'car', 10, [281, 689], [281, 864], [281, 927])
road('璞苑路', 'car', 10, [172, 776], [281, 776])
road('汉韵路', 'car', 10, [113, 864], [281, 864])
road('见贤路', 'car', 10, [337, 627], [337, 810], [281, 810])
road('亲民路', 'car', 10, [113, 832], [113, 951])
road('亲民桥', 'car', 10, [113, 951], [113, 1007])
road('亲民路', 'car', 10, [113, 1007], [113, 1059])
road('康民路', 'car', 10, [195, 864], [195, 951])
road('康民桥', 'car', 10, [195, 951], [195, 1007])
road('康民路', 'car', 10, [195, 1007], [195, 1233])
road('汉韵西路', 'bike', 6, [36, 962], [36, 902], [113, 902])
road('汉韵东路', 'bike', 5, [281, 895], [322, 895], [351, 888])
road('汉韵桥', 'bike', 6, [351, 888], [392, 888])
road(
  '新月步道',
  'walk',
  4,
  [195, 963],
  [213, 960],
  [223, 940],
  [246, 932],
  [281, 927],
  [305, 925],
  [335, 895],
  [351, 888],
)
road('致敬桥', 'walk', 5, [305, 925], [336, 967])
road(
  '新月步道',
  'walk',
  5,
  [281, 1059],
  [281, 1003],
  [301, 978],
  [336, 967],
  [356, 942],
  [392, 888],
  [401, 857],
  [441, 834],
  [466, 807],
  [495, 807],
)
road('新月步道', 'walk', 4, [401, 857], [436, 866], [495, 866])
road('操场步道', 'bike', 6, [337, 811], [395, 811], [426, 793], [445, 760], [495, 760])
road('操场步道', 'walk', 5, [445, 760], [445, 627])

// South entrance and apartments.
road('照青路', 'car', 12, [65, 1059], [653, 1059])
road('至善路', 'car', 16, [276, 1246], [276, 1059])
road('至善南路', 'car', 9, [195, 1233], [276, 1233])
road('绿园路', 'bike', 8, [276, 1143], [461, 1143], [567, 1104], [567, 1059])
road('绿园路', 'bike', 7, [412, 1059], [412, 1207], [439, 1207])
road('绿园步道', 'walk', 4, [276, 1105], [494, 1105])
road('绿园步道', 'walk', 4, [276, 1180], [412, 1180])
road('绿园步道', 'walk', 4, [276, 1216], [412, 1216])
road('绿园步道', 'walk', 4, [610, 930], [610, 1059])
road('绿园步道', 'walk', 4, [495, 992], [610, 992])
road('德苑路', 'bike', 6, [75, 1059], [75, 1104], [195, 1104])
road('德苑路', 'walk', 5, [132, 1150], [195, 1150])
road('德苑南路', 'walk', 3, [174, 1278], [254.7, 1278], [254.7, 1241], [244, 1233])

// The two car lanes pass on either side of the south gate's white divider.
// Side doors are pedestrian passages. The forecourts have their own paving.
for (const side of [-1, 1]) {
  const lane = 276 + side * 2.3
  const walk = 276 + side * 8
  road('南门车道', 'car', 4.65, [276, 1246], [lane, southZ - 3], [lane, southZ + 22])
  road('南门步道', 'walk', 4, [276, 1246], [walk, 1247], [walk, southZ + 21], [lane, southZ + 21])
}
road('北门通道', 'car', 12, northPoint(0, -34), northPoint(0, 18))
road('北区步道', 'walk', 3.8, northPoint(-120, 12), northPoint(-45, 12), northPoint(0, 12), northPoint(118, 12))
road('北区步道', 'walk', 3.4, northPoint(-45, 12), northPoint(-45, 18))
road('北门外步道', 'walk', 3.6, northPoint(-130, -10.6), northPoint(0, -10.6), northPoint(130, -10.6))
road('北门外车道', 'car', 6.8, northPoint(-130, -22), northPoint(0, -22), northPoint(130, -22))
roads.push(...streetRoads)

export const buildings = []
export const fields = []
export const pois = []
function poi(name, x, z, category, indoor = '') {
  pois.push({ name, x, z, category, indoor })
}

function building(name, type, x, z, w, d, h, face = 'south', indoor = '') {
  const door = {
    east: [x + w / 2 + 3, z],
    west: [x - w / 2 - 3, z],
    north: [x, z - d / 2 - 3],
    south: [x, z + d / 2 + 3],
  }[face]
  buildings.push({ name, type, x, z, w, d, h, door, indoor })
  const category = {
    dorm: '住宿',
    cafe: '餐饮',
    office: '服务',
    teaching: '教学',
    lab: '教学',
    sport: '运动',
  }[type]
  if (category && !name.startsWith('绿园')) poi(name, ...door, category, indoor)
}

poi('东大门', 986, 700, '校门')
pois.push(...gatePois, ...streetPois)
poi('九九广场', 785, 700, '景观')
poi('图书馆', 747, 700, '教学', 'library')
poi('大明湖', 706, 675, '景观')
poi('大明桥', 685, 700, '景观')
poi('新月湖', 301, 978, '景观')
poi('文萃园', 905, 791, '景观')
poi('望月亭', 876, 531, '景观')
poi('大学广场', 615, 700, '景观')
pois.push(innovationCenter)

building('东门北岗', 'guard', 962, 677, 12, 9, 5)
building('东门南岗', 'guard', 962, 723, 12, 9, 5, 'north')
building('后勤服务楼', 'office', 973, 639, 27, 52, 16, 'west')
building('子衿餐厅', 'cafe', 544, 700, 50, 50, 12, 'east', 'cafe')
building('琇苑餐厅', 'cafe', 537, 579, 40, 70, 13, 'east')
building('璞苑餐厅', 'cafe', 311, 756, 33, 70, 11, 'west')
building('子衿学术交流中心', 'office', 560, 648, 78, 20, 14)
building('大学生活动中心', 'office', 697, 435, 59, 19, 16, 'north')
building('大学生创新创业中心', 'office', 68, 938, 54, 45, 17, 'north')
building('游泳馆', 'sport', 951, 121, 54, 62, 16)
building('体育中心', 'sport', 915, 416, 19, 106, 15, 'east')
building('羽毛球馆', 'sport', 698, 392, 51, 26, 13)
for (const [index, letter] of [...'ABCD'].entries()) {
  building(
    '教学' + letter + '楼',
    'teaching',
    756,
    [834, 887, 936, 987][index],
    94,
    26,
    22,
    'east',
    index === 0 ? 'classroom' : '',
  )
  if (index === 0) building('实验A楼', 'lab', 588, 755, 105, 23, 21, 'north')
  else building('实验' + letter + '楼', 'lab', 606, [0, 817, 864, 904][index], 64, 21, 20, 'west')
}
building('教学E楼', 'teaching', 237, 898, 51, 44, 21, 'north')
building('教学F楼', 'teaching', 325, 850, 63, 47, 20, 'west')
building('琴楼', 'teaching', 464, 913, 29, 68, 16, 'east')

const ordinal = ['一', '二', '三', '四', '五', '六']
function dorm(zone, index, x, z, width, face = 'south') {
  building(zone + ordinal[index - 1] + '号公寓', 'dorm', x, z, width, 18, 21, face)
}
dorm('琇苑', 1, 675, 485, 94)
dorm('琇苑', 2, 675, 523, 94)
dorm('琇苑', 3, 632, 559, 96)
dorm('琇苑', 4, 623, 606, 77)
dorm('琇苑', 5, 556, 514, 78)
building('资产经营楼', 'office', 560, 483, 72, 22, 14, 'north')
dorm('璞苑', 1, 308, 705, 39)
dorm('璞苑', 2, 243, 751, 56)
dorm('璞苑', 3, 220, 796, 91)
dorm('璞苑', 4, 173, 839, 91)
building('璁苑一号公寓', 'dorm', 130, 1085, 94, 18, 21)
building('璁苑二号公寓', 'dorm', 145, 1126, 73, 18, 21, 'north')
building('璁苑M', 'dorm', 153, 1177, 58, 18, 21, 'north')
building('璁苑N', 'dorm', 160, 1216, 49, 18, 21)
building('璁苑三', 'dorm', 208, 1262, 90, 18, 21, 'north')
building('璁苑四', 'dorm', 203, 1294, 58, 18, 21, 'north')
poi('绿园教师公寓', 411, 1143, '住宿')
for (let i = 0; i < 4; i++) building('绿园' + (i + 1) + '号楼', 'dorm', 351, 1086 + 37 * i, 97, 16, 20)
for (const [i, x, z, width] of [
  [5, 328, 1237, 45],
  [6, 486, 1086, 120],
  [7, 455, 1122, 58],
  [8, 609, 1081, 67],
  [9, 605, 1114, 54],
  [10, 631, 953, 25],
  [11, 631, 981, 25],
  [12, 631, 1019, 25],
  [13, 554, 956, 82],
  [14, 554, 1008, 82],
  [15, 554, 1040, 82],
])
  building('绿园' + i + '号楼', 'dorm', x, z, width, 14, 18)

fields.push({ type: 'track', name: '东田径场', x: 846, z: 416, w: 105, d: 189 })
fields.push({ type: 'track', name: '西田径场', x: 391, z: 716, w: 93, d: 164 })
poi('东田径场', 846, 513, '运动')
poi('西田径场', 391, 801, '运动')
function courts(name, type, x, z, columns, rows) {
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      fields.push({ name, type, x: x + i * 20, z: z + j * 32, w: 16, d: 30 })
    }
  }
  poi(name, x, z + (rows - 1) * 32 + 17, '运动')
}
courts('琇苑篮球场', 'basketball', 750, 415, 2, 4)
courts('西篮球场', 'basketball', 458, 657, 2, 3)
courts('行知篮球场', 'basketball', 444, 549, 3, 2)
courts('网球场', 'tennis', 854, 229, 4, 2)
courts('排球场', 'tennis', 750, 333, 2, 2)

export function inPolygon(x, z, polygon) {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i],
      [xj, zj] = polygon[j]
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside
  }
  return inside
}

export const roadSegments = []
for (const road of roads) {
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1],
      b = road.points[i]
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    roadSegments.push({ road, a, b, dx, dz, lengthSq: dx * dx + dz * dz })
  }
}

export function permits(road, mode) {
  return mode === 'walk' || road.type === 'car' || (mode !== 'car' && road.type === 'bike')
}

export function projection(x, z, { a, dx, dz, lengthSq }) {
  return Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / lengthSq))
}

// Small spatial buckets keep the per-frame collision checks local. Edges of a
// bridge are deliberately distinct from neighbouring shoreline paths.
const cell = (x, z) => Math.floor(x / 32) + 128 * Math.floor(z / 32)
const roadIndex = new Map()
for (const segment of roadSegments) {
  const { a, b, road } = segment,
    pad = road.width / 2 + 12
  for (let x = Math.floor((Math.min(a[0], b[0]) - pad) / 32); x <= (Math.max(a[0], b[0]) + pad) / 32; x++) {
    for (let z = Math.floor((Math.min(a[1], b[1]) - pad) / 32); z <= (Math.max(a[1], b[1]) + pad) / 32; z++) {
      const key = x + 128 * z
      if (!roadIndex.has(key)) roadIndex.set(key, [])
      roadIndex.get(key).push(segment)
    }
  }
}

export function onRoad(x, z, margin = 0, mode = 'walk', bridgesOnly = false) {
  const nearby = margin > 12 ? roadSegments : roadIndex.get(cell(x, z))
  if (!nearby) return false
  for (const s of nearby) {
    if (!permits(s.road, mode) || (bridgesOnly && !s.road.name.includes('桥'))) continue
    const t = projection(x, z, s)
    const dx = x - s.a[0] - t * s.dx,
      dz = z - s.a[1] - t * s.dz
    if (dx * dx + dz * dz <= (s.road.width / 2 + margin) ** 2) return true
  }
  return false
}

export const extraRoofs = [...gateRoofs, ...streetBlocks]
export function inWorld(x,z) {
  return inPolygon(x,z,campus) || onStreet(x,z)
}

const obstacles = [...buildings, { x: 962, z: 700, w: 3, d: 12 }, { x: 906, z: 700, w: 5, d: 8 }]
export function isFree(x, z, mode = 'walk') {
  if (!inWorld(x, z)) return false
  const pad = mode === 'car' ? 1.15 : mode === 'walk' ? 0.27 : 0.55
  if (mode !== 'walk' && !onRoad(x, z, -pad, mode)) return false
  if (gateBlocked(x, z, pad) || streetBlocked(x, z, pad)) return false
  const dx = x - library.x,
    dz = z - library.z,
    r2 = dx * dx + dz * dz
  if (r2 > (library.inner - pad) ** 2 && r2 < (library.outer + pad) ** 2) {
    const angle = (Math.atan2(dz, dx) + Math.PI * 2) % (Math.PI * 2)
    if (angle > library.start - pad / 43 && angle < library.end + pad / 43) return false
  }
  for (const b of obstacles) {
    if (Math.abs(x - b.x) < b.w / 2 + pad && Math.abs(z - b.z) < b.d / 2 + pad) return false
  }
  if (z >= 568 && z <= 997 && lakes.some((lake) => inPolygon(x, z, lake.points))) {
    return onRoad(x, z, -pad, mode, true)
  }
  return true
}
