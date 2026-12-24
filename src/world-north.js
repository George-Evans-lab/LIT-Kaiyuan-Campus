import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { northAngle, northPoint, northCars } from './gates.js'
import { texture, lambert, random } from './world-kit.js'

const sides = [-1, 1]
const brick = 0xa26955
const stone = 0xd6c6ad
const bronze = 0x56483c
const chalk = 0xf0e9db
const glass = 0x354e57

// Place the entrance, parking bays and windows in the same oblique frame as the map.
function tools(batch) {
  const { white, put, boxes, plane } = batch
  const draw = (shape, material, color, u, y, v, w, h, d, turn = 0, shadow = false) => {
    const [x, z] = northPoint(u, v)
    put(shape, material, color, x, y, z, w, h, d, northAngle + turn, shadow)
  }
  const box = (u, y, v, w, h, d, color, shade = false, material = white) =>
    draw(boxes, material, color, u, y, v, w, h, d, 0, shade)
  const panel = (u, y, v, w, h, face, material) =>
    draw(plane, material, 0xffffff, u, y, v, w, h, 1, face > 0 ? 0 : Math.PI)
  const label = (name, u, y, v, face, w, h, ink, base) => {
    const [x, z] = northPoint(u, v)
    batch.sign(name, x, y, z, northAngle + (face > 0 ? 0 : Math.PI), w, h, ink, base)
  }
  const shadow = (u, v, w, d) => batch.shade(...northPoint(u, v), w, d, northAngle)
  return { ...batch, draw, box, panel, label, shadow }
}

// Small window groups share a day texture and a sparse mask for lights at dusk.
function windows(batch) {
  function paint(night) {
    return texture(768, 512, (ctx, w, h) => {
      const rand = random(377)
      ctx.fillStyle = night ? '#000' : '#324851'
      ctx.fillRect(0, 0, w, h)
      for (let column = 0; column < 8; column++) {
        for (let row = 0; row < 3; row++) {
          const x = column * 96, y = row * 171
          const lit = rand() < .41
          const blind = 10 + rand() * 80
          const sky = ctx.createLinearGradient(0, y, 0, y + 165)
          sky.addColorStop(0, '#547483')
          sky.addColorStop(.53, '#7e999e')
          sky.addColorStop(.54, '#4a616b')
          sky.addColorStop(1, '#314454')
          if (night && !lit) continue
          ctx.fillStyle = night ? '#ffdda5' : sky
          ctx.fillRect(x + 3, y + 3, 89, 164)
          ctx.fillStyle = night ? '#d48b4a' : '#b9b7a55c'
          ctx.fillRect(x + 3, y + 3, 89, blind)
          ctx.fillStyle = night ? '#110e0a' : '#cacec3'
          ctx.fillRect(x + 3, y + 2, 3, 166)
          ctx.fillRect(x + 2, y + 52, 91, 4)
          ctx.fillRect(x + 2, y + 130, 91, 4)
          ctx.fillRect(x + 1, y + 162, 94, 6)
        }
      }
    })
  }
  const material = lambert(paint(false), { emissiveMap: paint(true), emissive: 0xffffff })
  batch.callbacks.push(({ night }) => { material.emissiveIntensity = night * .89 })
  return material
}

function wings(batch, glazing) {
  const { box, panel, label, shadow, lamp } = batch
  // The low blocks on Luoyi Road have brick stair towers and blue-grey window bands.
  for (const end of sides) {
    const center = 72 * end
    box(center, 6.17, 0, 128, 12.34, 16, brick, true)
    box(center, 12.38, 0, 128.4, .26, 16.6, stone, true)
    box(center, 12.53, 0, 128, .14, 16, 0x908c80)
    box(center, .42, 0, 128.1, .85, 16.1, 0x665c54)
    shadow(center, 0, 149, 35)
    for (const face of sides) {
      for (let i = 0; i < 14; i++) {
        const u = (20 + 8 * i) * end
        panel(u, 6.52, 8.02 * face, 7.46, 10.71, face, glazing)
        box(u, 6.48, 8.17 * face, .17, 11.24, .33, stone)
        box(u + 4, 6.48, 8.17 * face, .38, 11.24, .34, 0xbd8570, true)
      }
      for (const y of [1, 4.78, 8.33, 11.99]) {
        box(center, y, 8.21 * face, 112.2, .30, .56, stone, true)
        box(center, y - .24, 8.08 * face, 112.2, .21, .23, bronze)
      }
      for (const y of [12.98, 13.53]) box(center, y, 7.89 * face, 112.5, .065, .09, bronze)
      for (let x = 17; x < 129; x += 3) box(end * x, 13.04, 7.89 * face, .075, 1.1, .075, bronze)
      for (let x = 24; x <= 120; x += 32) {
        box(end * x, 12.99, face * 4.75, 6.3, .8, 2.1, 0xb2ac9b, true)
        box(end * x, 13.42, face * 4.75, 6.42, .12, 2.26, stone)
      }
    }
    for (const u of [end * 12.02, end * 132.02]) {
      box(u, 7, 0, 8, 14, 16.4, brick, true)
      box(u, 14.07, 0, 8.38, .29, 16.76, bronze, true)
      box(u, 14.32, 0, 8.54, .21, 16.85, stone)
      for (const face of sides) {
        panel(u, 6.97, 8.22 * face, 4.6, 10.64, face, glazing)
        for (const edge of sides) box(u + 2.37 * edge, 7, 8.37 * face, .19, 10.95, .51, stone)
        for (const y of [1.5, 5.24, 8.75, 12.39]) box(u, y, 8.34 * face, 4.88, .24, .41, stone)
      }
    }
  }
  // The campus-facing entrance lines up with the walkable north innovation centre POI.
  for (const face of sides) {
    for (const u of [-45, 39]) {
      box(u, 2.37, 8.51 * face, 10.2, 4.74, 1.08, bronze, true)
      box(u, 1.66, 9.09 * face, 8.9, 3.3, .12, glass)
      for (const offset of [-4.42,-2.88,-1.4,0,1.4,2.88,4.42]) {
        box(u + offset, 1.66, 9.19 * face, .081, 3.3, .08, stone)
      }
      for (const edge of sides) {
        box(u + edge * .17, 1.25, 9.26 * face, .048, .76, .09, chalk)
        box(u + edge * 4.95, 2.35, 9.15 * face, .44, 4.7, .44, stone)
        box(u + edge * 4.95, 2.35, 9.38 * face, .077, 4.7, .04, 0xffead7, false, lamp)
      }
      const text = u > 0 ? '高校知识产权运营管理中心' : face > 0 ? '大学生创新创业中心（北区）' : '千度创客空间'
      label(text, u, 3.92, 9.1 * face, face, 8.8, .94, '#ffecbe','#483731')
      box(u, 4.63, 9.6 * face, 10.7, .29, 3.45, stone, true)
      box(u, 4.49, 11.21 * face, 10.67, .09, .1, 0xffe8cc, false, lamp)
      shadow(u, 9.08 * face, 13, 6)
    }
  }
}

function passage(batch) {
  const { box, lamp, panel, callbacks, label, shadow } = batch
  // The roof joins the two stair towers. A clear 13.5 m opening lines up with Wangpu Road.
  box(0, 9.42, 0, 16, 5.89, 15.46, glass, true)
  box(0, 12.58, 0, 16, .44, 16.04, stone, true)
  box(0, 6.48, 0, 16, .19, 15.46, 0x735346)
  for (let v = -7; v < 8; v += 1.5) box(0, 6.29, v, 13.6, .15, .21, bronze)
  for (const side of sides) {
    const u = 7.39 * side
    box(u, 3.28, 0, 1.22, 6.56, 16, brick, true)
    for (const v of [-7,0,7]) {
      box(u, 3.31, v, 1.2, 6.62, 1.9, stone, true)
      box(u, .54, v, 1.25, 1.08, 2.07, bronze)
      box(side * 6.74, 4.15, v, .10, 1.34, .24, 0xffe8ba, false, lamp)
    }
    for (const v of [-4.7,0,4.7]) box(3.2 * side, 6.16, v, 2.86, .096, .29, 0xfff4da, false, lamp)
    box(side * 6.73, 2.42, -.26, .17, 2.4, 4.18, glass)
    for (const v of [-2.32,-.94,.44,1.82]) box(side * 6.64, 2.42, v, .05, 2.45, .06, stone)
    shadow(u, 0, 5, 21)
  }
  const faceplate = texture(1536, 204, (ctx,w,h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#c3af9a')
    g.addColorStop(.18, '#ece2d0')
    g.addColorStop(1, '#dad0bd')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#a92519'
    ctx.font = 'bold 134px KaiTi, STKaiti, serif'
    ctx.shadowColor = '#876852'
    ctx.shadowOffsetY = 3
    ctx.shadowBlur = 4
    Array.from('洛阳理工学院').forEach((c,i)=>ctx.fillText(c,192+i*148,103))
    ctx.shadowColor = 'transparent'
    ctx.fillStyle = '#886a55'
    ctx.fillRect(1045, 44, 3, 116)
    ctx.fillStyle = '#47382e'
    ctx.font = 'bold 65px "Microsoft YaHei", sans-serif'
    ctx.fillText('开元校区', 1242, 64)
    ctx.font = 'bold 74px "Microsoft YaHei", sans-serif'
    ctx.fillText('北  门', 1242, 139)
  })
  const lettering = lambert(faceplate, { emissiveMap: faceplate, emissive: 0xffedd5 })
  callbacks.push(({ night }) => { lettering.emissiveIntensity = .10 + night * .73 })
  for (const face of sides) {
    box(0, 10.43, face * 7.76, 15.8, 3.33, .12, 0x638185)
    for (let i = -8; i <= 8; i++) box(i * .92, 10.43, face * 7.89, .055, 3.65, .19, stone)
    for (const y of [9.2, 11.42, 12.08]) box(0, y, face * 7.89, 15.9, .09, .16, bronze)
    box(0, 7.38, face * 8.17, 16.53, 2.3, 1.52, bronze, true)
    box(0, 8.59, face * 8.31, 16.87, .19, 1.89, stone, true)
    box(0, 6.28, face * 8.34, 16.33, .14, 1.56, stone)
    box(0, 6.16, face * 8.99, 15.7, .076, .083, 0xffedca, false, lamp)
    panel(0, 7.43, face * 8.951, 15.74, 2.04, face, lettering)
    for (const side of sides) {
      const u = 7.39 * side
      box(u, 3.25, face * 8.4, 1.20, 6.46, .82, stone, true)
      box(u, .58, face * 8.47, 1.25, 1.16, .96, bronze)
      box(u, 3.45, face * 8.85, .45, 4.45, .16, bronze)
      box(u, 3.45, face * 8.94, .14, 4.13, .08, 0xffe9bc, false, lamp)
    }
  }
  // Wayfinding faces out toward the two parking courts and in toward the stadium.
  label('← 东田径场', 11.99, 3.30, -8.82, -1, 4.57, .91, '#fffcf0', '#275345')
  label('创客空间 →', -11.99, 3.30, -8.82, -1, 4.57, .91, '#fffcf0', '#275345')
  label('洛 宜 路', -11.99, 3.30, 8.82, 1, 4.57, .91, '#fffcf0', '#2d5e89')
  label('洛 宜 路', 11.99, 3.30, 8.82, 1, 4.57, .91, '#fffcf0', '#2d5e89')
  for (const side of sides) for (const face of sides) box(side * 12, 3.30, face * 8.63, 4.72, 1.04, .32, stone)
}

function parking(batch) {
  const { box, white, draw, ground, shadow } = batch
  const paint = [0xf1f1e9, 0xd1d5d5, 0x47555b, 0x887d76, 0xa65441, 0x475767, 0xf2eee6]
  const rounded = new RoundedBoxGeometry(1,1,1,1,.21)
  const wheel = new T.CylinderGeometry(.5, .5, 1, 10).rotateZ(Math.PI / 2)
  const stripe = new T.MeshLambertMaterial({polygonOffset: true, polygonOffsetFactor:-1,polygonOffsetUnits:-5})
  for (const side of sides) {
    for (let i=0; i<=40; i++) draw(ground, stripe, chalk, side*(12+3*i),.003,-15.5,.10,1,5.03)
    for (const v of [-13,-18]) draw(ground, stripe, chalk, side*72, .003,v,120,1,.11)
    for (let i=0; i<40; i++) {
      const u=side*(13.5+i*3)
      box(u,.08,-13.5,1.68,.16,.17,0x3d4140)
      for (const sign of sides) box(u + sign*.48,.083,-13.5,.24,.17,.195,0xe8bb53)
    }
  }
  for (const [index,u] of northCars.entries()) {
    const v = -15.5
    const color = paint[(index * 3 + Math.floor(index/7)) % paint.length]
    const direction = index % 3 === 0 ? -1 : 1
    shadow(u, v, 3.6, 6.4)
    draw(rounded, white, color, u, .704, v, 1.84, .73, 4.36, 0, true)
    draw(rounded, white, glass, u, 1.12, v+direction*.14, 1.64, .78, 2.64, 0, true)
    draw(rounded, white, color, u, 1.48, v+direction*.14, 1.56, .13, 2.12)
    box(u,.55,v-direction*2.17,.83,.2,.044,0x1f3437)
    for(const s of sides) {
      box(u+s*.59,.79,v-direction*2.15,.52,.13,.07,0xe4eff6)
      box(u+s*.62,.79,v+direction*2.15,.47,.13,.07,0xd62c23)
      box(u+s*.824,1.24,v+direction*.1,.027,.49,.099,0x26363a)
      box(u,.56,v+s*2.197,.43,.12,.023,0x336992)
      for(const k of sides) {
        draw(wheel, white, 0x303032, u+s*.85, .35, v+1.32*k, .19,.67,.67)
        draw(wheel, white, 0x909899, u+s*.95, .35, v+1.32*k, .021,.39,.39)
      }
    }
  }
}

export function northScene(kit) {
  const batch = tools(kit)
  const glazing = windows(batch)
  wings(batch, glazing)
  passage(batch)
  parking(batch)
  return batch.group
}

