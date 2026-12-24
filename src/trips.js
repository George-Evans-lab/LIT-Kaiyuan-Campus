export const trips = [
  { name: '初见洛理', mode: 'walk', season: 0, hour: 9, stops: ['东大门', '九九广场', '图书馆'] },
  { name: '龙祥街夜市', mode: 'walk', season: 1, hour: 19.9, stops: ['西门', '龙祥街夜市', '龙祥街'] },
  { name: '上课路上', mode: 'ebike', season: 1, hour: 7.7, stops: ['琇苑一号公寓', '实验A楼', '教学A楼'] },
  { name: '湖畔漫步', mode: 'walk', season: 2, hour: 17.4, stops: ['大明湖', '大明桥', '新月湖'] },
  { name: '青春日常', mode: 'bike', season: 1, hour: 17.8, stops: ['子衿餐厅', '琇苑篮球场', '东田径场'] },
  {
    name: '云上开元',
    mode: 'drone',
    season: 2,
    hour: 17.55,
    stops: ['图书馆', '教学A楼', '琇苑餐厅', '东田径场'],
  },
]

export const rooms = { library: '自然科学书库（一）', cafe: '就餐区', classroom: '教室' }
export const modes = { walk: '步行', bike: '自行车', ebike: '电动车', car: '驾车', drone: '航拍' }
export const modeIcons = { walk: 'Footprints', bike: 'Bike', ebike: 'Zap', car: 'CarFront', drone: 'Drone' }
export const speedLimits = { walk: 3.5, bike: 7, ebike: 10, car: 14, drone: 25 }
export const weatherNames = {
  sunny: '晴天',
  cloudy: '多云',
  overcast: '阴天',
  rain: '小雨',
  storm: '大雨',
  fog: '雾天',
  snow: '降雪',
}
export const weatherIcons = {
  sunny: 'Sun',
  cloudy: 'CloudSun',
  overcast: 'Cloudy',
  rain: 'CloudRain',
  storm: 'CloudRainWind',
  fog: 'CloudFog',
  snow: 'CloudSnow',
}
export const seasons = ['春日', '夏日', '秋日', '冬日']
export const presets = [
  ['春日清晨', 0, 'sunny', 6.8],
  ['盛夏午后', 1, 'sunny', 14],
  ['金秋黄昏', 2, 'sunny', 17 + 26 / 60],
  ['雨夜校园', 1, 'rain', 20.25],
  ['初雪开元', 3, 'snow', 12.5],
]
export function clock(hour) {
  const t = Math.round(hour * 60) % 1440
  return [Math.floor(t / 60), t % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
