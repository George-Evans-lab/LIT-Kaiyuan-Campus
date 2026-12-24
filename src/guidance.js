import * as T from 'three'
import { texture } from './world-kit.js'

// Signed UV distance is anchored at the destination. Recalculating the first
// few metres of a moving route therefore never restarts the arrow animation.
const ribbonVertex = /* glsl */ `
  varying vec2 route;
  attribute vec2 edge;
  uniform float halfWidth;
  void main() {
    route = uv;
    vec3 surface = position;
    surface.xz += edge * halfWidth;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(surface, 1.0);
  }
`

const ribbonFragment = /* glsl */ `
  varying vec2 route;
  uniform float time;
  uniform float night;
  uniform float halfWidth;
  void main() {
    float x = abs(route.x);
    float span = 2.45 + halfWidth * 1.65;
    float cycle = (route.y - time * 1.3 + x * halfWidth * .92) / span;
    float distanceToArrow = abs(fract(cycle + .5) - .5) * span;
    float blur = clamp(fwidth(cycle) * span, .016, .32);
    float arrow = (1. - smoothstep(.07, .07 + blur, distanceToArrow))
                  * (1. - smoothstep(.32, .385, x))
                  * (1. - smoothstep(.11, .38, blur));
    float body = 1. - smoothstep(.42,.53,x);
    float halo = 1. - smoothstep(.34,1.,x);
    vec3 blue = mix(vec3(.006,.22,.93),vec3(.026,.59,1.),x * 1.74);
    vec3 paint = mix(vec3(.07,.61,.96),blue,body);
    paint = mix(paint,vec3(.86,1.,1.),arrow);
    float alpha = mix(.29 * halo,.78,body) + arrow*.21;
    gl_FragColor = vec4(paint * (1. - night*.24),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function destinationSprite() {
  const map = texture(192, 224, (c) => {
    c.shadowBlur = 14
    c.shadowColor = 'rgba(16, 55, 102, .55)'
    c.fillStyle = '#147bee'
    c.strokeStyle = 'white'
    c.lineWidth = 9
    c.beginPath()
    c.moveTo(96, 204)
    c.bezierCurveTo(85, 188, 23, 133, 23, 91)
    c.arc(96, 91, 73, Math.PI, 2 * Math.PI)
    c.bezierCurveTo(169, 133, 107, 188, 96, 204)
    c.closePath()
    c.fill()
    c.stroke()
    c.shadowBlur = 0
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(96, 89, 29, 0, Math.PI * 2)
    c.fill()
  })
  return new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, transparent: true, fog: false }))
}

function destinationRing() {
  const map = texture(192, 192, (c) => {
    const halo = c.createRadialGradient(96, 96, 0, 96, 96, 96)
    halo.addColorStop(0, 'rgba(60,186,255,.28)')
    halo.addColorStop(0.59, 'rgba(19,120,255,.65)')
    halo.addColorStop(0.62, 'white')
    halo.addColorStop(0.675, 'white')
    halo.addColorStop(0.7, 'rgba(25,141,255,.83)')
    halo.addColorStop(1, 'rgba(30,182,255,0)')
    c.fillStyle = halo
    c.fillRect(0, 0, 192, 192)
  })
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -19,
    fog: false,
  })
  return new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI * 0.5), material)
}

function ribbonGeometry(capacity) {
  const geometry = new T.BufferGeometry()
  const indices = []
  for (let i = 0; i < capacity - 1; i++) {
    const left = i * 2
    indices.push(left, left + 1, left + 2, left + 1, left + 3, left + 2)
  }
  geometry.setIndex(indices)
  for (const [name, size] of [
    ['position', 3],
    ['uv', 2],
    ['edge', 2],
  ]) {
    const array = new Float32Array(size * capacity * 2)
    geometry.setAttribute(name, new T.BufferAttribute(array, size).setUsage(T.DynamicDrawUsage))
  }
  return geometry
}

function trace(geometry, points) {
  const { position, uv, edge } = geometry.attributes
  let remaining = 0
  let nextNormal
  for (let i = points.length - 1; i >= 0; i--) {
    const [x, z] = points[i]
    let normal = nextNormal
    if (i > 0) {
      const dx = x - points[i - 1][0],
        dz = z - points[i - 1][1]
      const length = Math.hypot(dx, dz)
      normal = [-dz / length, dx / length]
    }
    if (!nextNormal) nextNormal = normal
    // Clamp the miter at hairpins so it stays within the road boundary.
    const dot = normal[0] * nextNormal[0] + normal[1] * nextNormal[1]
    const denom = Math.max(0.55, 1 + dot)
    const nx = (normal[0] + nextNormal[0]) / denom
    const nz = (normal[1] + nextNormal[1]) / denom
    for (const side of [-1, 1]) {
      const vertex = i * 2 + Number(side > 0)
      position.setXYZ(vertex, x, 0.036, z)
      uv.setXY(vertex, side, -remaining)
      edge.setXY(vertex, nx * side, nz * side)
    }
    nextNormal = normal
    if (i > 0) remaining += Math.hypot(x - points[i - 1][0], z - points[i - 1][1])
  }
  geometry.setDrawRange(0, 6 * (points.length - 1))
  for (const attr of [position, uv, edge]) attr.needsUpdate = true
}

export function createGuidance(scene) {
  const uniforms = { time: { value: 0 }, night: { value: 0 }, halfWidth: { value: 0.63 } }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: ribbonVertex,
    fragmentShader: ribbonFragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -18,
  })
  const group = new T.Group()
  group.name = '导航路线'
  group.visible = false
  const ribbon = new T.Mesh(ribbonGeometry(32), material)
  ribbon.frustumCulled = false
  const pin = destinationSprite()
  const ring = destinationRing()
  ribbon.renderOrder = 5
  ring.renderOrder = 6
  pin.renderOrder = 7
  group.add(ribbon, ring, pin)
  scene.add(group)

  function set(path) {
    const points = []
    for (const [x, z] of path ?? []) {
      const last = points.at(-1)
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue
      if (!last || Math.hypot(last[0] - x, last[1] - z) > 0.005) points.push([x, z])
    }
    group.visible = points.length >= 2
    if (!group.visible) {
      ribbon.geometry.setDrawRange(0, 0)
      return
    }
    if (points.length * 2 > ribbon.geometry.attributes.position.count) {
      ribbon.geometry.dispose()
      ribbon.geometry = ribbonGeometry(T.MathUtils.ceilPowerOfTwo(points.length))
    }
    trace(ribbon.geometry, points)
    const [x, z] = points.at(-1)
    ring.position.set(x, 0.04, z)
    pin.position.set(x, 0.98, z)
  }

  function update(time, camera, night = 0) {
    if (!group.visible) return
    uniforms.time.value = time
    uniforms.night.value = night
    const altitude = Math.max(0, camera.position.y - 2)
    uniforms.halfWidth.value = 0.59 + Math.min(3.2, altitude * 0.038)
    const distance = camera.position.distanceTo(ring.position)
    const size = T.MathUtils.clamp(distance * 0.053, 0.54, 8.5)
    pin.scale.set(size * 0.86, size, 1)
    pin.position.y = 0.66 + size * 0.66 + Math.sin(time * 2.35) * 0.1
    pin.material.opacity = T.MathUtils.smoothstep(distance, 0.9, 1.9)
    ring.scale.setScalar(1.86 + Math.min(3, altitude * 0.06) + Math.sin(time * 2.35) * 0.15)
  }
  return { set, update }
}
