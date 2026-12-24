import * as T from 'three'

export const tau = Math.PI * 2
export const halfPi = Math.PI / 2
export function random(seed = 3717) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function texture(width, height, paint, repeat = false) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'), width, height)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// Batch repeated primitives by material and shape. All dimensions are in metres.
export function kit(group) {
  const boxes = new T.BoxGeometry()
  const pole = new T.CylinderGeometry(0.5, 0.5, 1, 8)
  const bulb = new T.SphereGeometry(0.5, 8, 5)
  const plane = new T.PlaneGeometry()
  const ground = new T.PlaneGeometry().rotateX(-halfPi)
  const white = new T.MeshLambertMaterial()
  const lamp = new T.MeshLambertMaterial({ emissive: 0xffb050 })
  const batches = new Map()
  const rand = random()
  const transform = new T.Object3D()
  const callbacks = []
  // Only horizontal, upward-facing surfaces collect snow. A single uniform
  // updates all roofs, plinths and parapets in the shared masonry batch.
  const snowCover = { value: 0 }
  patch(
    white,
    { snowCover },
    'exposed = max(normal.y,0.);',
    'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82,.87,.94), exposed * snowCover);',
    'uniform float snowCover; varying float exposed;\n',
  )
  callbacks.push(({ snow = 0 }) => {
    snowCover.value = snow * 0.91
  })
  const tint = new T.Color()
  const planeSigns = []
  function put(shape, mat, color, x, y, z, w, h, d, angle = 0, cast = true) {
    mat ||= white
    const key = shape.id + '/' + mat.id + '/' + cast
    if (!batches.has(key)) batches.set(key, { shape, mat, cast, matrices: [], colors: [] })
    const { matrices, colors } = batches.get(key)
    transform.position.set(x, y, z)
    transform.rotation.set(0, angle, 0)
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    matrices.push(...transform.matrix.elements)
    tint.set(color)
    colors.push(tint.r, tint.g, tint.b)
  }
  function finish() {
    // Atlas all the building signs to keep the total number of draw calls low.
    if (planeSigns.length) {
      const cols = 4
      const rows = Math.ceil(planeSigns.length / cols)
      const map = texture(cols * 512, rows * 96, (ctx) => {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        planeSigns.forEach(({ text, ink, back }, i) => {
          const x = (i % cols) * 512,
            y = Math.floor(i / cols) * 96
          ctx.fillStyle = back
          ctx.fillRect(x, y, 512, 96)
          ctx.font = 'bold 68px "STKaiti", "KaiTi", "SimSun", serif'
          ctx.fillStyle = ink
          ctx.fillText(text, x + 256, y + 50, 476)
        })
      })
      const positions = [],
        uvs = [],
        indices = []
      planeSigns.forEach(({ x, y, z, angle, w, h }, i) => {
        const u = (i % cols) / cols,
          v = 1 - Math.floor(i / cols) / rows
        for (const [b, t] of [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ]) {
          positions.push(x + Math.cos(angle) * b * w, y + t * h, z - Math.sin(angle) * b * w)
          uvs.push(u + (0.5 + b * 0.988) / cols, v - (0.5 - t * 0.98) / rows)
        }
        const q = i * 4
        indices.push(q, q + 1, q + 2, q, q + 2, q + 3)
      })
      const signs = new T.BufferGeometry()
      signs.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      signs.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      signs.setIndex(indices)
      signs.computeVertexNormals()
      const mat = new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff })
      callbacks.push(({ night }) => {
        mat.emissiveIntensity = 0.08 + night * 0.6
      })
      group.add(new T.Mesh(signs, mat))
    }
    for (const { shape, mat, matrices, colors, cast } of batches.values()) {
      const mesh = new T.InstancedMesh(shape, mat, colors.length / 3)
      mesh.instanceMatrix.array.set(matrices)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(colors), 3)
      mesh.castShadow = cast
      mesh.receiveShadow = !mat.transparent && !mat.userData.canopy
      group.add(mesh)
    }
    batches.clear()
    return (state) => {
      lamp.emissiveIntensity = state.night * 2.8
      for (const cb of callbacks) cb(state)
    }
  }
  const ao = new T.MeshBasicMaterial({
    map: texture(96, 96, (c) => {
      const g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
      g.addColorStop(0, 'rgba(24,30,43,.4)')
      g.addColorStop(0.52, 'rgba(25,34,41,.25)')
      g.addColorStop(1, 'rgba(28,36,47,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 96, 96)
    }),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  })
  const box = (x, y, z, w, h, d, color, angle = 0, mat = white, cast = true) =>
    put(boxes, mat, color, x, y, z, w, h, d, angle, cast)
  const post = (x, y, z, w, h, color, mat = white) => put(pole, mat, color, x, y, z, w, h, w)
  const ball = (x, y, z, w, h, d, color, mat = white) => put(bulb, mat, color, x, y, z, w, h, d, 0, false)
  const flat = (x, y, z, w, d, color, angle = 0, mat = white) =>
    put(ground, mat, color, x, y, z, w, 1, d, angle, false)
  const shade = (x, z, w, d, angle = 0) => flat(x, 0.014, z, w, d, 0xffffff, angle, ao)
  const sign = (text, x, y, z, angle, w, h, ink = '#fffade', back = '#794d39') =>
    planeSigns.push({ text, x, y, z, angle, w, h, ink, back })
  return {
    put,
    box,
    post,
    ball,
    flat,
    sign,
    shade,
    group,
    plane,
    ground,
    lamp,
    white,
    boxes,
    callbacks,
    finish,
    rand,
  }
}

export function lambert(texture, extra = {}) {
  return new T.MeshLambertMaterial({ map: texture, ...extra })
}

// Extend Three's own shaded materials without replacing fog or shadow passes.
export function patch(mat, uniform, vertex = '', fragment = '', header = '') {
  const id = 'kaiyuan-' + mat.id
  mat.customProgramCacheKey = () => id
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniform)
    shader.vertexShader =
      header + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex)
    shader.fragmentShader =
      header +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + fragment)
  }
}
