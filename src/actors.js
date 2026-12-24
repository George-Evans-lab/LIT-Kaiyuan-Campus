import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { fields, roads } from './atlas.js'
import { streetPoint } from './street.js'
import { northPoint, southX, southZ } from './gates.js'

const { sin, cos, abs, hypot, PI } = Math
const sides = [-1, 1]
const tau = PI * 2
const ink = 0x202935,
  rubber = 0x22262d,
  silver = 0xbdcbd2,
  white = 0xf9f4e9
const shirts = [0x28688b, 0xf0bc5b, 0xc9745a, 0x548273, 0xf3eddb, 0x9b9aba, 0x994957, 0x377f89]
const pants = [0x253448, 0x405874, 0x394751, 0x5d635f, 0x746352]
const paint = [0xf8f8ed, 0x3e657c, 0x609b98, 0xa44242, 0x273342, 0xabbccc]
const facings = [0xf2bc93, 0xe7a881, 0xffc7a2]

// Small, generated alpha maps for contact shadows and the pool of light on the road.
function softMap(headlight) {
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; ++i) {
    const x = (((i % size) + 0.5) * 2) / size - 1
    const v = (Math.floor(i / size) + 0.5) / size
    const mask = headlight
      ? Math.exp(-3.2 * (x / (0.18 + 0.88 * v)) ** 2) * (1 - v) ** 0.9 * Math.min(1, v * 20)
      : Math.max(0, 1 - x * x - (2 * v - 1) ** 2) ** 2
    data.set([255, 255, 255, mask * 255], i * 4)
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

// One dynamic instance buffer per primitive, shared by every rig on campus.
function actorPainter(group) {
  const opaque = new THREE.MeshLambertMaterial()
  const batches = []
  function batch(geometry, capacity, material = opaque) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity)
    mesh.count = 0
    mesh.frustumCulled = false // agents have already been culled as a whole
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.setColorAt(0, new THREE.Color())
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
    mesh.castShadow = mesh.receiveShadow = material === opaque
    batches.push(mesh)
    group.add(mesh)
    return mesh
  }
  function projected(headlight) {
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      map: softMap(headlight),
      blending: headlight ? THREE.AdditiveBlending : THREE.NormalBlending,
      opacity: headlight ? 0.5 : 0.53,
    })
    return batch(new THREE.PlaneGeometry().rotateX(-PI / 2), 160, material)
  }
  const shapes = {
    block: batch(new THREE.BoxGeometry(), 800),
    soft: batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.225), 520),
    round: batch(new THREE.SphereGeometry(0.5, 10, 7), 640),
    pole: batch(new THREE.CylinderGeometry(0.5, 0.5, 1, 9), 1280),
    tire: batch(new THREE.TorusGeometry(0.469, 0.031, 6, 24).rotateY(PI / 2), 48),
    glow: batch(new THREE.BoxGeometry(), 120, new THREE.MeshBasicMaterial()),
    shade: projected(false),
    beam: projected(true),
  }
  const root = new THREE.Matrix4(),
    local = new THREE.Matrix4()
  const translation = new THREE.Vector3(),
    dimensions = new THREE.Vector3()
  const rotation = new THREE.Quaternion(),
    euler = new THREE.Euler()
  const unitY = new THREE.Vector3(0, 1, 0),
    direction = new THREE.Vector3()
  const color = new THREE.Color()

  function place(shape, tint, x, y, z, w, h, d) {
    const mesh = shapes[shape]
    if (mesh.count === mesh.instanceMatrix.count) return
    local.compose(translation.set(x, y, z), rotation, dimensions.set(w, h, d))
    mesh.setMatrixAt(mesh.count, local.premultiply(root))
    mesh.setColorAt(mesh.count++, color.setHex(tint))
  }

  function part(shape, tint, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    rotation.setFromEuler(euler.set(rx, ry, rz))
    place(shape, tint, x, y, z, w, h, d)
  }

  function rod(tint, width, a, b, overlap = 0, shape = 'pole') {
    direction.set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const length = direction.length()
    rotation.setFromUnitVectors(unitY, direction.normalize())
    place(
      shape,
      tint,
      a[0] + (direction.x * length) / 2,
      a[1] + (direction.y * length) / 2,
      a[2] + (direction.z * length) / 2,
      width,
      length + overlap,
      width,
    )
  }

  return {
    part,
    rod,
    origin(x, y, z, yaw, scale = 1) {
      root.makeRotationY(-yaw).scale(dimensions.setScalar(scale)).setPosition(x, y, z)
    },
    begin(night) {
      for (const mesh of batches) mesh.count = 0
      shapes.beam.material.opacity = night * 0.59
    },
    finish() {
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0
        if (!mesh.visible) continue
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          attribute.clearUpdateRanges()
          attribute.addUpdateRange(0, mesh.count * attribute.itemSize)
          attribute.needsUpdate = true
        }
      }
    },
  }
}

function headlights({ part }, mode, night, near) {
  if (night < 0.02 || !near) return
  if (mode === 'car') {
    for (const s of sides) part('beam', 0xffefbf, 0.63 * s, 0.027, -8, 6.2, 1, 12, 0, -0.07 * s)
  } else if (mode === 'ebike' || mode === 'bike') {
    part('beam', 0xffedc1, 0, 0.027, -4.5, 4, 1, 7.7)
  }
}

function car(painter, color, spin, night, detail) {
  const { part, rod } = painter
  const body = detail ? 'soft' : 'block'
  const lamps = night > 0.3 ? 'glow' : 'block'
  const glass = 0x324855
  part('shade', 0x090f17, 0, 0.021, 0, 3.4, 1, 6.45)
  part(body, ink, 0, 0.373, 0, 1.77, 0.31, 4.17)
  part(body, color, 0, 0.697, 0, 1.81, 0.687, 4.24)
  part(body, glass, 0, 1.122, 0.16, 1.61, 0.65, 2.77)
  part(body, color, 0, 1.421, 0.21, 1.56, 0.11, 2.13)
  part('block', ink, 0, 0.519, -2.104, 1.21, 0.22, 0.06)
  part(lamps, 0xdb2322, 0, 0.78, 2.118, 1.45, 0.05, 0.016)
  for (const s of sides) {
    part(lamps, 0xfff8de, 0.624 * s, 0.784, -2.088, 0.434, 0.094, 0.061)
    part(lamps, 0xf03831, 0.659 * s, 0.789, 2.092, 0.352, 0.134, 0.063)
    for (const z of [-1.33, 1.33]) {
      part('pole', rubber, 0.851 * s, 0.329, z, 0.657, 0.212, 0.657, 0, 0, PI / 2)
      if (detail) {
        part('pole', silver, 0.953 * s, 0.329, z, 0.427, 0.025, 0.427, 0, 0, PI / 2)
        part('pole', ink, 0.964 * s, 0.329, z, 0.36, 0.019, 0.36, 0, 0, PI / 2)
        for (let k = 0; k < 3; k++) {
          part('block', silver, 0.978 * s, 0.329, z, 0.014, 0.396, 0.053, spin + (k * PI) / 3)
        }
      }
    }
    if (!detail) continue
    part('soft', color, 0.95 * s, 1.002, -0.83, 0.263, 0.119, 0.173)
    part('block', ink, 0.805 * s, 1.162, 0.154, 0.045, 0.436, 0.1)
    rod(color, 0.088, [0.805 * s, 0.98, -1.225], [0.724 * s, 1.426, -0.805])
    rod(color, 0.112, [0.805 * s, 0.976, 1.55], [0.723 * s, 1.402, 1.18])
    part('block', silver, 0.878 * s, 0.951, 0.12, 0.026, 0.035, 2.63)
    part('block', ink, 0.909 * s, 0.65, 0.159, 0.011, 0.493, 0.014)
    for (const z of [-0.08, 0.902]) part('soft', silver, 0.904 * s, 0.85, z, 0.023, 0.04, 0.171)
  }
  if (!detail) return
  part('soft', glass, 0, 1.473, 0.12, 1.15, 0.023, 1.51)
  part('soft', color, 0, 0.957, 1.938, 1.647, 0.077, 0.251)
  part('block', silver, 0, 0.331, 2.064, 1.425, 0.084, 0.054)
  part('round', silver, 0, 0.71, 2.124, 0.106, 0.106, 0.013)
  for (const s of sides) {
    part('block', 0x316197, 0, 0.542, 2.133 * s, 0.462, 0.133, 0.028)
    for (let k = -2; k <= 2; k++) part('block', white, k * 0.079, 0.544, 2.15 * s, 0.027, 0.067, 0.009)
  }
}

function twoWheeler(painter, electric, color, crank, spin, night, detail) {
  const { rod, part } = painter
  const hub = electric ? 0.235 : 0.332
  const tube = electric ? 0.072 : 0.045
  for (const s of sides) {
    const z = 0.53 * s
    if (detail) {
      if (electric) {
        part('pole', rubber, 0, hub, z, hub * 2, 0.125, hub * 2, 0, 0, PI / 2)
        part('pole', silver, 0, hub, z, 0.325, 0.13, 0.325, 0, 0, PI / 2)
        part('pole', ink, 0, hub, z, 0.253, 0.143, 0.253, 0, 0, PI / 2)
      } else {
        part('tire', rubber, 0, hub, z, 1, 0.664, 0.664)
        part('tire', silver, 0, hub, z, 0.42, 0.607, 0.607)
      }
      for (let k = 0; k < (electric ? 3 : 7); ++k) {
        part(
          'block',
          silver,
          0,
          hub,
          z,
          electric ? 0.15 : 0.008,
          electric ? 0.275 : 0.586,
          electric ? 0.033 : 0.007,
          spin + (PI * k) / (electric ? 3 : 7),
        )
      }
      part('pole', rubber, 0, hub, z, 0.064, 0.164, 0.064, 0, 0, PI / 2)
    } else {
      part('tire', rubber, 0, hub, z, electric ? 2 : 1, hub * 2, hub * 2)
    }
  }
  const barZ = electric ? -0.352 : -0.411
  const barY = electric ? 1.01 : 1.027
  rod(ink, 0.036, [-0.296, barY, barZ], [0.296, barY, barZ])
  rod(silver, tube, [0, barY, barZ], [0, 0.58, -0.473])
  for (const s of sides) {
    rod(color, tube * 0.6, [s * 0.063, hub, -0.53], [s * 0.035, 0.771, -0.438])
    if (detail) rod(rubber, 0.05, [s * 0.19, barY, barZ], [s * 0.318, barY, barZ])
  }
  if (electric) {
    part('soft', ink, 0, 0.225, 0, 0.348, 0.124, 0.837)
    part('soft', color, 0, 0.506, 0.325, 0.389, 0.386, 0.697)
    part('soft', color, 0, 0.58, -0.41, 0.371, 0.698, 0.209, 0.159)
    part('soft', rubber, 0, 0.721, 0.274, 0.404, 0.134, 0.687)
    part('soft', color, 0, 0.486, -0.55, 0.195, 0.066, 0.394)
    if (detail) {
      for (const s of sides) {
        rod(silver, 0.016, [s * 0.214, 1.025, -0.37], [s * 0.325, 1.225, -0.465])
        part('soft', ink, s * 0.325, 1.225, -0.465, 0.168, 0.083, 0.034, 0, s * -0.26)
      }
      part('round', color, 0, 0.993, -0.453, 0.387, 0.224, 0.296)
    }
  } else {
    const pedal = [0, 0.315, 0.019],
      saddle = [0, 0.856, 0.172]
    rod(color, tube, pedal, saddle)
    rod(color, tube, pedal, [0, 0.702, -0.45])
    rod(color, tube, [0, 0.738, 0.14], [0, 0.761, -0.44])
    part('soft', rubber, 0, 0.853, 0.167, 0.193, 0.068, 0.257)
    for (const s of sides) {
      rod(color, 0.028, [s * 0.064, hub, 0.53], [s * 0.064, 0.661, 0.106])
      rod(color, 0.026, [s * 0.064, hub, 0.53], [s * 0.064, 0.315, 0.019])
      const end = [0.088 * s, 0.315 + 0.152 * cos(crank) * s, 0.019 - 0.152 * sin(crank) * s]
      rod(silver, 0.024, [s * 0.086, 0.315, 0.019], end)
      part('block', rubber, s * 0.142, end[1], end[2], 0.119, 0.029, 0.074)
    }
  }
  const lamp = night > 0.3 ? 'glow' : 'soft'
  part(
    lamp,
    0xfff9d4,
    0,
    electric ? 0.992 : 0.873,
    electric ? -0.585 : -0.466,
    electric ? 0.218 : 0.072,
    electric ? 0.103 : 0.07,
    0.048,
  )
  part(
    lamp,
    0xed3a38,
    0,
    electric ? 0.613 : 0.82,
    electric ? 0.668 : 0.281,
    electric ? 0.22 : 0.058,
    0.047,
    0.035,
  )
}

function studentOutfit(index, girl, sports, hero = false) {
  return {
    girl,
    sports,
    top: hero ? (girl ? 0xf0b073 : 0xe7ede9) : shirts[index % shirts.length],
    bottom: hero ? (girl ? 0x3d536c : 0x2d3e51) : pants[index % pants.length],
    hair: girl ? 0x392827 : index % 4 === 1 ? 0x4a3229 : 0x24232a,
    bag: hero ? (girl ? 0x276765 : 0x21435f) : pants[(index + 2) % pants.length],
    skin: hero ? 0xfac19a : facings[index % facings.length],
    trim: hero ? (girl ? 0xffe6be : 0xec8d37) : white,
  }
}

function head(painter, outfit, y, z, time, detail) {
  const { part } = painter
  const { girl, hair, skin, trim } = outfit
  part('round', skin, 0, y, z, 0.284, 0.327, 0.281)
  part('round', hair, 0, y + 0.071, z + 0.018, 0.321, 0.266, 0.324)
  if (!detail) {
    if (girl) part('round', hair, 0, y - 0.035, z + 0.193, 0.162, 0.312, 0.123, -0.29)
    return
  }
  part('round', hair, 0, y + 0.016, z + 0.072, 0.302, 0.266, 0.22)
  for (const s of sides) {
    part('round', skin, 0.138 * s, y - 0.012, z + 0.004, 0.046, 0.078, 0.049)
    part('round', hair, 0.132 * s, y + 0.051, z - 0.039, 0.05, 0.159, 0.118, s * 0.23)
    part('round', ink, 0.056 * s, y - 0.012, z - 0.13, 0.021, 0.034, 0.017)
    part('round', white, 0.056 * s, y - 0.006, z - 0.139, 0.008, 0.009, 0.004)
    part('round', hair, 0.064 * s, y + 0.087, z - 0.103, 0.19, 0.158, 0.094, -0.09, -0.21 * s, s * -0.63)
    part('round', 0xeb9d80, 0.088 * s, y - 0.049, z - 0.101, 0.045, 0.023, 0.009, 0, s * -0.61)
  }
  part('round', 0xb26658, 0, y - 0.086, z - 0.117, 0.045, 0.011, 0.012)
  if (girl) {
    const swing = sin(time * 5.2)
    part('round', trim, 0, y + 0.062, z + 0.179, 0.143, 0.106, 0.084)
    part('round', hair, 0.019 * swing, y - 0.071, z + 0.222, 0.161, 0.356, 0.13, -0.23, 0, swing * 0.119)
  } else {
    for (let k = -2; k <= 2; k++) {
      part('round', hair, k * 0.044, y + 0.116, z + 0.027, 0.11, 0.16, 0.238, 0.38, 0, -0.49)
    }
  }
}

function backpack(painter, outfit, waist, centerZ, lean, detail) {
  const { part, rod } = painter
  const { bag, trim } = outfit
  const y = waist + 0.266,
    z = centerZ + 0.177
  part(detail ? 'soft' : 'block', bag, 0, y, z, 0.352, 0.457, 0.204, -lean)
  if (!detail) return
  part('soft', 0x14293b, 0, y - 0.09, z + 0.084 + lean * 0.1, 0.32, 0.195, 0.085, -lean)
  part('soft', bag, 0, y - 0.097, z + 0.093 + lean * 0.1, 0.32, 0.184, 0.085, -lean)
  part('block', trim, 0, y - 0.072, z + 0.137 + lean * 0.1, 0.241, 0.019, 0.011, -lean)
  part('soft', trim, 0, y + 0.081, z + 0.102 - lean * 0.081, 0.085, 0.064, 0.012, -lean)
  part('block', white, 0.103, y - 0.098, z + 0.147 + lean * 0.1, 0.011, 0.041, 0.009, -lean)
  for (const s of sides) {
    const strap = [s * 0.139, waist + 0.342, centerZ - 0.15 - lean * 0.096]
    rod(bag, 0.045, [s * 0.129, waist + 0.538, centerZ - 0.095 - lean * 0.286], strap)
    rod(bag, 0.041, strap, [s * 0.154, waist + 0.114, centerZ - 0.139 + lean * 0.146])
    rod(bag, 0.041, [s * 0.154, waist + 0.114, centerZ - 0.139 + lean * 0.146], [s * 0.213, waist + 0.095, z])
  }
  part('pole', silver, 0.179, y - 0.042, z, 0.072, 0.206, 0.072, -lean)
  part('pole', trim, 0.179, y + 0.061, z - lean * 0.098, 0.049, 0.043, 0.049, -lean)
}

// Compute a bent knee between the hip and foot. Fixed pedal positions keep the
// shoes on the crank throughout each rotation, including while rolling backwards.
function drawLeg(painter, outfit, side, waist, hipZ, footY, footZ, anklex, detail) {
  const { part, rod } = painter
  const { skin, sports, bottom, trim } = outfit
  const dy = waist - footY,
    dz = footZ - hipZ
  const length = hypot(dy, dz)
  const bend = Math.sqrt(Math.max(0.003, 0.416 ** 2 - (length * length) / 4)) / length
  const hip = [side * 0.101, waist, hipZ]
  const knee = [side * anklex, waist - dy / 2 - dz * bend, (hipZ + footZ) / 2 - dy * bend]
  const heel = [side * anklex, footY, footZ]
  rod(bottom, 0.159, hip, knee, 0.072)
  rod(sports ? skin : bottom, 0.131, knee, heel, 0.043)
  if (detail) {
    part('round', bottom, knee[0], knee[1], knee[2], 0.16, 0.159, 0.159)
    part('soft', white, heel[0], footY - 0.037, footZ - 0.054, 0.143, 0.128, 0.277)
    part('soft', ink, heel[0], footY - 0.089, footZ - 0.054, 0.144, 0.03, 0.279)
    part('block', trim, heel[0], footY - 0.027, footZ + 0.083, 0.085, 0.034, 0.013)
  } else part('block', white, heel[0], footY - 0.056, footZ - 0.039, 0.139, 0.103, 0.236)
}

function student(painter, outfit, mode, speed, phase, time, detail) {
  const { part, rod } = painter
  const { top, bottom, skin, sports, trim } = outfit
  const riding = mode === 'bike' || mode === 'ebike'
  const electric = mode === 'ebike',
    dribbling = mode === 'basketball'
  const gait = mode === 'walk' ? Math.min(1, abs(speed) * 0.91) : 0
  const running = Math.min(1, Math.max(0, (abs(speed) - 1.65) * 0.38)) * gait
  const step = sin(phase) * gait
  const bounce = 0.007 * sin(time * 2.4) + (step * step - 0.5) * (0.041 + 0.037 * running)
  const lean = riding ? (electric ? 0.17 : 0.392) : 0.047 + 0.197 * running + (dribbling ? 0.153 : 0)
  const waist = (riding ? (electric ? 0.86 : 0.94) : dribbling ? 0.805 : 0.897) + bounce
  const hipZ = riding ? 0.134 : 0.009
  const torsoZ = hipZ - 0.26 * lean
  const shoulderZ = hipZ - 0.478 * lean
  const shoulderY = waist + 0.468 - lean * 0.095
  const headY = shoulderY + 0.237
  const rounded = detail ? 'soft' : 'block'

  part('shade', 0x0f171d, 0, 0.023, 0.01, 1.23, 1, riding ? 2.99 : 1.09)
  part(rounded, bottom, 0, waist + 0.006, hipZ, 0.368, 0.202, 0.237)
  part(rounded, top, 0, waist + 0.256, torsoZ, 0.412, 0.548, 0.267, -lean)
  if (detail) {
    part('pole', skin, 0, shoulderY + 0.076, shoulderZ, 0.15, 0.137, 0.15)
    part('soft', trim, 0, waist + 0.011, hipZ, 0.411, 0.038, 0.258, -lean)
    if (!sports) {
      part('round', top, 0, shoulderY + 0.035, shoulderZ + 0.108, 0.39, 0.139, 0.235)
      part('soft', trim, -0.081, shoulderY - 0.112, shoulderZ - 0.104, 0.076, 0.052, 0.022, -lean)
    }
  }
  head(painter, outfit, headY, shoulderZ - 0.024, time, detail)
  if (!sports) backpack(painter, outfit, waist, torsoZ, lean, detail)
  const ballY = 0.134 + 0.756 * abs(sin(phase))
  for (const s of sides) {
    let footY = 0.108 + Math.max(0, s * cos(phase)) * gait * (0.124 + 0.117 * running)
    let footZ = -step * s * (0.255 + 0.151 * running)
    if (riding) {
      footY = electric ? 0.403 : 0.435 + s * 0.152 * cos(phase)
      footZ = electric ? -0.161 : 0.073 - 0.152 * sin(phase) * s
    } else if (dribbling) footZ = s * 0.214
    drawLeg(painter, outfit, s, waist, hipZ, footY, footZ, riding ? 0.139 : 0.108, detail)
    const shoulder = [s * 0.219, shoulderY, shoulderZ]
    const elbow = [s * 0.255, shoulderY - 0.272, shoulderZ + s * step * 0.14 + 0.049]
    const wrist = [
      s * 0.24,
      shoulderY - 0.549 + 0.148 * running + 0.039 * step ** 2,
      shoulderZ + s * step * 0.295 - 0.066 - 0.173 * running,
    ]
    if (riding) {
      elbow[2] = electric ? -0.079 : -0.193
      wrist[1] = electric ? 1.023 : 1.04
      wrist[2] = electric ? -0.345 : -0.405
    } else if (dribbling && s === 1) {
      elbow[2] -= 0.046
      wrist[1] = 0.789 + (ballY - 0.134) * 0.331
      wrist[2] = -0.364
      wrist[0] = 0.34
    }
    rod(top, 0.137, shoulder, elbow, 0.079)
    rod(sports ? skin : top, 0.116, elbow, wrist, 0.024)
    if (detail) {
      part('round', top, ...shoulder, 0.142, 0.14, 0.161)
      part('round', top, ...elbow, 0.131, 0.131, 0.131)
      part('round', skin, ...wrist, 0.096, 0.138, 0.096, riding ? -0.982 : -0.27)
    }
  }
  if (dribbling) {
    part('round', 0xdb6328, 0.34, ballY, -0.364, 0.251, 0.251, 0.251)
    if (detail) {
      part('round', rubber, 0.34, ballY, -0.364, 0.257, 0.014, 0.257)
      part('round', rubber, 0.34, ballY, -0.364, 0.014, 0.257, 0.257)
    }
  }
}

function makeRoute(points) {
  const segments = []
  let distance = 0
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1]
    const dx = points[i][0] - x,
      dz = points[i][1] - z
    const length = hypot(dx, dz)
    if (length < 0.01) continue
    segments.push({ x, z, dx: dx / length, dz: dz / length, start: distance })
    distance += length
  }
  const loop = hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 0.02
  return { segments, distance, loop }
}

function navigate(actor, time) {
  const { route, lane, speed } = actor
  if (!route) return
  const period = route.loop ? route.distance : route.distance * 2
  const travel = (time * speed + actor.offset) % period
  const forward = travel <= route.distance ? 1 : -1
  const distance = forward > 0 ? travel : period - travel
  let index = 0
  while (index + 1 < route.segments.length && route.segments[index + 1].start < distance) index++
  const { x, z, dx, dz, start } = route.segments[index]
  // Reverse via a semicircle on the same road. No side-to-side jump at the ends.
  const turn = route.loop ? 1 : Math.min(1, Math.min(distance, route.distance - distance) / 4)
  const side = lane * forward * sin((turn * PI) / 2)
  actor.x = x + dx * (distance - start) - dz * side
  actor.z = z + dz * (distance - start) + dx * side
  actor.yaw = Math.atan2(dx * forward, -dz * forward)
  if (turn < 1) actor.yaw += (forward * (distance < 4 ? 1 : -1) * (1 - turn) * PI) / 2
}

function campusLife() {
  // A seeded population keeps the same clothes, lanes and groupings on reload.
  let seed = 41
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const agents = []
  function add(mode, route, speed, lane, fraction, area = '') {
    const index = Math.floor(random() * 5000)
    const sports = mode === 'basketball' || area === 'track'
    const agent = {
      mode,
      route,
      speed,
      lane,
      area,
      offset: fraction * (route?.distance || 0),
      x: 0,
      z: 0,
      yaw: 0,
      phase: random() * tau,
      nightOwl: random(),
      paint: paint[index % paint.length],
      outfit: studentOutfit(index, random() < 0.5, sports),
    }
    agents.push(agent)
    return agent
  }
  for (const { points, type, width, name, street } of roads) {
    if (street || /北门|南门|北区/.test(name)) continue
    const route = makeRoute(points)
    if (route.distance < 28) continue
    const area = /教学|问礼|实验/.test(name) ? 'class' : /子衿|琇苑|大学广场/.test(name) ? 'lunch' : ''
    const busy = /东门|九九|大明路|教学|子衿|问礼/.test(name)
    const count = Math.ceil(route.distance / (busy ? 26 : 57))
    for (let i = 0; i < count; ++i) {
      const lane = width * (0.27 + 0.132 * random())
      const speed = 1.08 + random() * 0.52
      const start = (i + random()) / count + (i % 2 && !route.loop ? 1 : 0)
      add('walk', route, speed, lane, start, area)
      if (random() < 0.23 && width > 4)
        add('walk', route, speed, lane - 0.86, start + 0.26 / route.distance, area)
    }
    if (type !== 'walk' && route.distance >= 50) {
      const count = Math.ceil(route.distance / 143)
      for (let i = 0; i < count; ++i) {
        const electric = random() < 0.42
        add(
          electric ? 'ebike' : 'bike',
          route,
          (electric ? 5 : 3.2) + random(),
          width * 0.229,
          (i + 0.4) / count,
          area,
        )
      }
    }
    if (type === 'car' && route.distance > 125 && width >= 10) {
      add('car', route, 5.2 + random() * 1.9, width * 0.124, 0.52)
    }
  }
  for (const field of fields) {
    if (field.type === 'track') {
      const half = field.d / 2 - field.w / 2
      const points = []
      for (const side of sides) {
        for (let i = 0; i <= 24; ++i) {
          const angle = (i * PI) / 24
          points.push([
            field.x + side * cos(angle) * (field.w / 2 - 4),
            field.z + side * (half + sin(angle) * (field.w / 2 - 4)),
          ])
        }
      }
      points.push(points[0])
      const loop = makeRoute(points)
      for (let i = 0; i < 9; i++) add('walk', loop, 2.67 + random() * 0.89, i % 3, random(), 'track')
    } else if (field.type === 'basketball' && random() < 0.65) {
      for (const s of sides) {
        const player = add('basketball', null, 0, 0, 0)
        player.x = field.x + (random() - 0.5) * 6
        player.z = field.z + s * (5 + random() * 4)
        player.yaw = Math.atan2(field.x - player.x, player.z - field.z - s * (field.d / 2 - 2))
      }
    }
  }
  // Keep the central lanes open, with foot traffic between shops and stalls.
  for (const s of sides) {
    const pavement = makeRoute([streetPoint(s * 10.88, -131), streetPoint(s * 10.88, 267)])
    const market = makeRoute([streetPoint(s * 4.68, -139), streetPoint(s * 4.68, 267)])
    for (let i=0; i<26; i++) {
      const fraction = (i + random()) / 26 + i % 2
      add('walk', pavement, 1.08+random()*.42, 0.56, fraction)
      add('walk', market, 0.96+random()*.44, 0.44, fraction+.09, 'market')
    }
    const bikes = makeRoute([streetPoint(s * 2.85, -139), streetPoint(s * 2.85, 270)])
    for (let i=0; i<6; i++) add(i%3?'ebike':'bike',bikes,3.8+random()*1.23,.27,random()*2)
    const south = makeRoute([[southX+s*8, southZ+17],[southX+s*8, southZ-12]])
    const north = makeRoute([northPoint(s*4.68,-27),northPoint(s*4.68,16)])
    for(let i=0;i<3;i++) {
      add('walk',south,1.15+.22*random(),.52,i*.67+.11+(s+1)*.23)
      add('walk',north,1.18+.28*random(),.46,i*.66+.1+s*.08)
    }
  }
  const west = makeRoute([[100,1059],[24,1059]])
  for(let i=0;i<7;i++) add('walk',west,1+random()*.45,3.7+random()*.55, i*.286+.06)
  return agents
}

function showAgent(agent, hour) {
  if (hour < 5.8 || hour > 22.8) return agent.mode !== 'basketball' && agent.nightOwl < 0.08
  if (agent.area === 'market' && hour < 16) return agent.nightOwl < 0.34
  if (agent.area === 'class' && hour > 20) return agent.nightOwl < 0.4
  if (agent.area === 'lunch' && abs(hour - 12) > 1.5 && abs(hour - 18) > 1.5) return agent.nightOwl < 0.59
  return true
}

function animateCampus(painter, agents, time, night, hour, position, quality) {
  const active = []
  const range = [65, 98, 137, 180][quality]
  const rangeSq = range * range
  for (const agent of agents) {
    if (!showAgent(agent, hour)) continue
    navigate(agent, time)
    const distanceSq = (agent.x - position.x) ** 2 + (agent.z - position.z) ** 2 + position.y ** 2
    if (distanceSq > rangeSq || distanceSq < 0.68) continue
    agent.distanceSq = distanceSq
    active.push(agent)
  }
  active.sort((a, b) => a.distanceSq - b.distanceSq)
  const count = Math.min(active.length, [12, 21, 30, 40][quality])
  let wheels = 0
  for (let i = 0; i < count; i++) {
    const { x, z, yaw, mode, speed, phase, outfit, paint, distanceSq } = active[i]
    const distance = time * speed
    const detail = i < 9 && distanceSq < (quality === 0 ? 9 : 19) ** 2
    painter.origin(x, 0.004, z, yaw, outfit.girl && mode === 'walk' ? 0.936 : 1)
    headlights(painter, mode, night, distanceSq < 2400)
    if (mode === 'car') car(painter, paint, -distance / 0.325, night, detail)
    else {
      const riding = mode === 'bike' || mode === 'ebike'
      if (riding && ++wheels > 15) continue
      const cadence =
        mode === 'basketball' ? time * 5.66 : distance * (riding ? 1.22 : speed > 2.3 ? 2.86 : 4.36)
      if (riding)
        twoWheeler(painter, mode === 'ebike', paint, phase + cadence, -distance / 0.32, night, detail)
      student(painter, outfit, mode, speed, phase + cadence, time, detail)
    }
  }
}

export function createActors(scene) {
  const group = new THREE.Group()
  group.name = '校园生活'
  scene.add(group)
  const painter = actorPainter(group)
  const students = {
    male: studentOutfit(0, false, false, true),
    female: studentOutfit(1, true, false, true),
  }
  const agents = campusLife()
  let phase = 0,
    wheel = 0,
    lastTime = 0
  return {
    update({
      x,
      z,
      y = 0,
      yaw = 0,
      mode = 'walk',
      speed = 0,
      gender = 'male',
      hidden = false,
      time = 0,
      night = 0,
      hour = 15,
      camera,
      quality = 1,
      indoor = false,
    }) {
      const dt = THREE.MathUtils.clamp(time - lastTime, 0, 0.15)
      lastTime = time
      const riding = mode === 'bike' || mode === 'ebike'
      const distance = dt * speed
      const radius = mode === 'ebike' ? 0.235 : 0.332
      phase += distance * (riding ? 1.27 : abs(speed) > 2.32 ? 2.93 : 4.31)
      wheel -= distance / radius

      painter.begin(night)
      const outfit = students[gender] ?? students.male
      painter.origin(x, y + 0.002, z, yaw, outfit.girl && mode === 'walk' ? 0.941 : 1)
      if (!indoor) headlights(painter, mode, night, true)
      if (!hidden && mode !== 'drone') {
        if (mode === 'car') car(painter, 0x558a91, wheel, night, true)
        else {
          if (riding)
            twoWheeler(
              painter,
              mode === 'ebike',
              mode === 'ebike' ? 0xf1b954 : 0x289487,
              phase,
              wheel,
              night,
              true,
            )
          student(painter, outfit, mode, speed, phase, time, true)
        }
      }
      if (!indoor) animateCampus(painter, agents, time, night, hour, camera?.position ?? { x, y, z }, quality)
      painter.finish()
    },
  }
}
