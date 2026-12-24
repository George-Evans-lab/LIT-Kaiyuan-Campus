import * as T from 'three'
import { random } from './world-kit.js'

const { smoothstep, lerp, clamp } = T.MathUtils

// A tiled noise atlas powers both cirrus and thicker low clouds. Filtering and
// mipmaps are especially useful where the sky meets the horizon.
function skyNoise() {
  const side = 256
  const rnd = random(7284)
  const bytes = new Uint8Array(side * side)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(rnd() * 256)
  const map = new T.DataTexture(bytes, side, side, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const skyVertex = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    vec4 projected = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = projected.xyww;
  }
`

const skyFragment = /* glsl */ `
  varying vec3 direction;
  uniform sampler2D noiseMap;
  uniform vec3 zenith, horizon, cloudTop, cloudBase, sunDir, moonDir;
  uniform float seconds, cover, night, twilight, sunlight, detail;

  float noise2d(vec2 uv) { return texture2D(noiseMap, uv / 256.0).r; }
  float clouds(vec2 uv) {
    mat2 shift = mat2(1.81, 1.15, -1.15, 1.81);
    float p = 0.53 * noise2d(uv);
    uv = shift * uv;
    p += 0.26 * noise2d(uv);
    uv = shift * uv;
    p += 0.13 * noise2d(uv);
    if (detail > 0.5) {
      uv = shift * uv;
      p += 0.06 * noise2d(uv) + 0.02 * noise2d(shift * uv);
    } else p += 0.04;
    return p;
  }
  void main() {
    vec3 n = normalize(direction);
    float height = clamp(n.y, 0.0, 1.0);
    float skyFade = 1.0 - exp(-height * 3.25);
    vec3 base = mix(horizon, zenith, skyFade);
    float sunDistance = length(sunDir - n);
    float halo = exp(-sunDistance * 5.2);
    vec3 glow = mix(vec3(1.0, 0.82, 0.47), vec3(1.0, 0.48, 0.13), twilight);
    base += (halo * 0.75 + exp(-sunDistance * 16.0) * 1.3) * sunlight * glow;
    float disc = 1.0 - smoothstep(0.020, 0.0225, sunDistance);
    base += vec3(2.2, 1.95, 1.35) * disc * sunlight;
    if (night > 0.01) {
      float moonDistance = length(moonDir - n);
      float moon = 1.0 - smoothstep(0.024, 0.026, moonDistance);
      base += vec3(0.73, 0.86, 1.0) * night * (moon + exp(-moonDistance * 14.0) * 0.24);
      vec2 uv = n.xz / (0.32 + height) * 102.0;
      float starRand = noise2d(floor(uv) + 0.5);
      float spark = 1.0 - smoothstep(0.0, 0.16, length(fract(uv) - 0.5));
      float sparkle = 0.7 + 0.3 * sin(seconds * 1.4 + starRand * 512.0);
      base += step(0.974, starRand) * spark * sparkle * night * smoothstep(0.05, 0.24, height);
    }
    if (n.y > 0.0) {
      // Project onto a distant deck of clouds with a faint directional rim.
      vec2 p = n.xz * (2.1 / (0.13 + n.y));
      p += vec2(seconds * 0.012, seconds * 0.004) + vec2(87.2, 156.5);
      float cloud = clouds(p);
      float threshold = mix(0.61, 0.26, cover);
      float amount = smoothstep(threshold - 0.08, threshold + 0.15, cloud);
      float edge = cloud - clouds(p - vec2(0.11, 0.045));
      float rim = clamp(0.59 - 0.71 * (cloud - threshold) + 1.45 * edge, 0.0, 1.0);
      vec3 body = mix(cloudBase, cloudTop, rim);
      body += sunlight * halo * vec3(0.73, 0.48, 0.19);
      float opacity = mix(0.81, 0.99, cover);
      amount *= 1.0 - (1.0 - cover) * exp(-sunDistance * 9.0);
      base = mix(base, body, amount * smoothstep(0.01, 0.15, height) * opacity);
    }
    gl_FragColor = vec4(base, 1.0);
    #include <colorspace_fragment>
  }
`

const particleVertex = /* glsl */ `
  attribute vec4 seed;
  varying vec2 surface;
  varying float opacity;
  varying vec3 tint;
  uniform float seconds, weight, season, style, night;
  void main() {
    float t = seconds + seed.x * 72.0;
    float leaf = 1.0 - step(0.5, style);
    float rain = step(1.5, style);
    float spin = sin(t * 2.8 + seed.w * 36.0);
    float speed = mix(mix(1.1, 0.8, leaf), 15.0, rain) * (0.7 + seed.w * 0.66);
    vec3 volume = vec3(42.0, 20.0, 42.0);
    vec3 drift = vec3(0.85 * t + sin(t) * 0.32, -speed * t, 0.31 * t);
    drift.x += rain * t * 1.8;
    vec3 local = mod(seed.xyz * volume + drift - cameraPosition, volume) - volume * 0.5;
    float height = local.y + cameraPosition.y;
    float fade = 1.0 - smoothstep(0.74, 1.0, length(local / volume) * 2.0);
    vec4 mv = viewMatrix * vec4(local + cameraPosition, 1.0);
    // Recover WebGL's perspective near plane and allow for half a rain streak.
    float clipNear = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
    float fadeStart = max(0.55, clipNear + rain * 0.32);
    float nearFade = smoothstep(fadeStart, max(2.4, fadeStart + 1.0), -mv.z);
    opacity = weight * fade * smoothstep(0.0, 0.28, height) * nearFade;
    float r = (0.4 + 0.8 * seed.w) * (0.054 + leaf * 0.054);
    vec2 quad = position.xy * r;
    if (rain > 0.5) {
      mv.xy += vec2(quad.x * 0.45, 0.0);
      mv.xyz += mat3(viewMatrix) * vec3(-0.2, 1.0, -0.02) * 9.2 * quad.y;
      opacity *= 0.48;
    } else {
      float angle = t * 1.9;
      quad.x *= 1.0 - leaf * abs(spin) * 0.63;
      mv.xy += mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * quad;
    }
    if (leaf > 0.5) {
      tint = season < 0.5 ? vec3(1.0, 0.56, 0.72) : mix(vec3(0.98, 0.24, 0.05), vec3(1.0, 0.70, 0.12), seed.w);
      if (season > 0.5 && season < 1.5) tint = vec3(0.38, 0.69, 0.17);
      tint *= 0.82 + 0.18 * spin;
    } else tint = mix(vec3(0.96, 0.99, 1.0), vec3(0.64, 0.77, 0.90), rain);
    tint *= 1.0 - night * 0.61;
    surface = position.xy;
    gl_Position = projectionMatrix * mv;
  }
`

const particleFragment = /* glsl */ `
  varying vec2 surface;
  varying float opacity;
  varying vec3 tint;
  void main() {
    float alpha = (1.0 - smoothstep(0.28, 0.51, length(surface))) * opacity;
    if (alpha < 0.016) discard;
    gl_FragColor = vec4(tint, alpha);
    #include <colorspace_fragment>
  }
`

// Each layer draws instanced quads in one pass. The volume follows the camera,
// but each particle retains a world-space trajectory while the player moves.
function particles(scene, style, limit) {
  const rng = random(347 + style)
  const plane = new T.PlaneGeometry(1, 1)
  const shape = new T.InstancedBufferGeometry()
  shape.index = plane.index
  shape.setAttribute('position', plane.attributes.position)
  const seeds = Float32Array.from({ length: 4 * limit }, () => rng())
  shape.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
  const uniforms = {
    style: { value: style },
    seconds: { value: 0 },
    weight: { value: 0 },
    season: { value: 0 },
    night: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: particleVertex,
    fragmentShader: particleFragment,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const mesh = new T.Mesh(shape, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 20
  scene.add(mesh)
  return (time, weight, season, night, quality) => {
    mesh.visible = weight > 0.01
    if (!mesh.visible) return
    uniforms.seconds.value = time
    uniforms.weight.value = Math.min(1, weight * 1.5)
    uniforms.season.value = season
    uniforms.night.value = night
    shape.instanceCount = Math.ceil(limit * Math.sqrt(weight) * [0.37, 0.55, 0.78, 1][quality])
  }
}

const weatherProfiles = {
  sunny: { cover: 0.04, haze: 0.0016, rain: 0, snow: 0, wet: 0 },
  cloudy: { cover: 0.43, haze: 0.0019, rain: 0, snow: 0, wet: 0 },
  overcast: { cover: 0.85, haze: 0.0025, rain: 0, snow: 0, wet: 0 },
  rain: { cover: 0.86, haze: 0.0042, rain: 0.42, snow: 0, wet: 0.75 },
  storm: { cover: 1, haze: 0.0078, rain: 1, snow: 0, wet: 1 },
  fog: { cover: 0.69, haze: 0.0128, rain: 0, snow: 0, wet: 0.15 },
  snow: { cover: 0.81, haze: 0.0057, rain: 0, snow: 1, wet: 0.06 },
}

// A shallow view can see where the shadow camera clips in depth as well as
// at the edges of the map. Fade only the shadow, before Three's hard cutoff.
function fadeShadowEdges(scene) {
  const aerialShadows = { value: false }
  const fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(
    'shadowCoord.z += shadowBias;',
    /* glsl */ `
      shadowCoord.z += shadowBias;
      if (aerialShadows) {
        vec3 edge = abs(2.0 * shadowCoord.xyz - 1.0);
        shadowIntensity *= 1.0 - smoothstep(0.75, 1.0, max(max(edge.x, edge.y), edge.z));
      }`,
  )
  const materials = new Set()
  scene.traverse(({ receiveShadow, material }) => {
    if (receiveShadow && material?.isMeshLambertMaterial) materials.add(material)
  })
  for (const material of materials) {
    const compile = material.onBeforeCompile
    const cacheKey = material.customProgramCacheKey()
    material.customProgramCacheKey = () => cacheKey + '-shadow-fade'
    material.onBeforeCompile = (shader, renderer) => {
      compile.call(material, shader, renderer)
      shader.uniforms.aerialShadows = aerialShadows
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <shadowmap_pars_fragment>',
        'uniform bool aerialShadows;\n' + fragment,
      )
    }
  }
  return aerialShadows
}

function snapShadowAxis(center, axis, texel) {
  const offset = center.dot(axis)
  center.addScaledVector(axis, Math.round(offset / texel) * texel - offset)
}

export function createAtmosphere(scene, renderer) {
  const hemisphere = new T.HemisphereLight(0xfff5eb, 0xabadac, 1.65)
  const key = new T.DirectionalLight(0xffe4bb, 2.1)
  // Soft reflected light keeps the east-facing stone and colonnade readable at sunset.
  const bounce = new T.DirectionalLight(0xffdfbd, 0)
  bounce.position.set(1, 0.53, 0.34)
  const fog = new T.FogExp2(0xffecd4, 0.0016)
  scene.fog = fog
  const u = {
    noiseMap: { value: skyNoise() },
    zenith: { value: new T.Color() },
    horizon: { value: fog.color },
    cloudTop: { value: new T.Color() },
    cloudBase: { value: new T.Color() },
    sunDir: { value: new T.Vector3() },
    moonDir: { value: new T.Vector3() },
    night: { value: 0 },
    twilight: { value: 0 },
    sunlight: { value: 1 },
    seconds: { value: 0 },
    cover: { value: 0 },
    detail: { value: 1 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 32, 16),
    new T.ShaderMaterial({
      uniforms: u,
      side: T.BackSide,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      depthWrite: false,
      fog: false,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 999
  scene.add(key, key.target, bounce, hemisphere, sky)
  const leaves = particles(scene, 0, 410)
  const flurries = particles(scene, 1, 5700)
  const drops = particles(scene, 2, 6200)
  const forward = new T.Vector3()
  const right = new T.Vector3()
  const up = new T.Vector3()
  const aerialShadows = fadeShadowEdges(scene)
  const scratch = new T.Color()
  const shadow = key.shadow
  shadow.bias = -0.00022
  shadow.normalBias = 0.042
  renderer.shadowMap.type = T.PCFSoftShadowMap
  let priorQuality = -1
  let climate

  function updateShadows(quality, camera, night, airborne) {
    if (quality !== priorQuality) {
      renderer.shadowMap.enabled = key.castShadow = quality > 0
      const size = quality > 1 ? 2048 : 1024
      if (shadow.mapSize.x !== size) {
        shadow.map?.dispose()
        shadow.map = null
        shadow.mapSize.set(size, size)
      }
      priorQuality = quality
    }
    aerialShadows.value = airborne
    const altitude = camera.position.y
    const span = clamp(99 + altitude * 0.82, 98, 315)
    // Keep a constant texel size throughout climbs and descents.
    const extent = airborne ? 320 : Math.round(span / 8) * 8
    if (shadow.camera.top !== extent) {
      Object.assign(shadow.camera, {
        left: -extent,
        right: extent,
        top: extent,
        bottom: -extent,
        near: 1,
        far: 1000,
      })
      shadow.camera.updateProjectionMatrix()
    }
    camera.getWorldDirection(forward)
    const look = airborne ? 200 : Math.min(117, 48 + altitude * 0.76)
    const center = key.target.position
    center.set(camera.position.x + look * forward.x, 6, camera.position.z + look * forward.z)
    // Share azimuth with the sky disc. Keep the shadow camera above the
    // horizon while the sun and moon trade places at dawn and dusk.
    const direction = key.position.copy(u.sunDir.value).lerp(u.moonDir.value, night)
    direction.y = Math.hypot(direction.y, 0.32)
    direction.normalize()
    if (airborne) {
      // Match the shadow camera's lookAt basis so fixed geometry stays on
      // the same texel grid even while the drone pans or turns.
      right.crossVectors(shadow.camera.up, direction).normalize()
      up.crossVectors(direction, right)
      const texel = (2 * extent) / shadow.mapSize.x
      snapShadowAxis(center, right, texel)
      snapShadowAxis(center, up, texel)
    }
    direction.multiplyScalar(448).add(center)
  }

  function update({
    season = 2,
    hour = 17.43,
    weather = 'sunny',
    quality = 1,
    camera,
    time = 0,
    dt = 0.016,
    indoor = false,
    airborne = false,
  }) {
    const target = weatherProfiles[weather] ?? weatherProfiles.sunny
    if (!climate) climate = { ...target }
    const ease = 1 - Math.exp(-dt * 2.5)
    for (const k in target) climate[k] = lerp(climate[k], target[k], ease)
    const { cover, haze, rain, snow, wet } = climate
    const angle = ((hour - 6) * Math.PI) / 12
    const height = Math.sin(angle) + [0.05, 0.12, 0.03, -0.09][season]
    const night = 1 - smoothstep(height, -0.23, 0.08)
    const dusk = (1 - smoothstep(Math.abs(height), 0.035, 0.44)) * (1 - cover * 0.84)
    const daylight = smoothstep(height, -0.045, 0.15)
    const grey = smoothstep(cover, 0.14, 1)
    const sun = daylight * (1 - grey * 0.88)
    const mix = (color, hex, ratio) => color.lerp(scratch.setHex(hex), ratio)

    u.sunDir.value.set(Math.cos(angle), height * 0.89, 0.28).normalize()
    u.moonDir.value.set(-Math.cos(angle), -height * 0.86, -0.42).normalize()
    u.seconds.value = time
    u.night.value = night
    u.sunlight.value = sun
    u.twilight.value = dusk
    u.cover.value = cover
    u.detail.value = quality
    const top = u.zenith.value.setHex(0x398cd8)
    mix(top, 0x578bc5, dusk)
    mix(top, 0x536e87, grey)
    mix(top, 0x06102a, night)
    fog.color.setHex(0xdceff7)
    mix(fog.color, 0xffc583, dusk)
    mix(fog.color, 0xa2b4c5, grey)
    mix(fog.color, 0xddedf2, snow * 0.78)
    mix(fog.color, 0xc3d1d2, smoothstep(haze, 0.009, 0.013))
    mix(fog.color, 0x263e62, night)
    fog.density = haze * clamp(1.12 - camera.position.y / 560, 0.53, 1.1)
    const base = u.cloudBase.value.setHex(0xc9dcec)
    mix(base, 0xf3bd9e, dusk)
    mix(base, 0x5b6d84, grey)
    mix(base, 0x101c3a, night)
    const topCloud = u.cloudTop.value.setHex(0xfffefa)
    mix(topCloud, 0xffe8be, dusk)
    mix(topCloud, 0xbfceda, grey)
    mix(topCloud, 0x253961, night)
    hemisphere.color.setHex(0xfff5eb)
    mix(hemisphere.color, 0xe7f4ff, grey)
    mix(hemisphere.color, 0x9abff3, night)
    hemisphere.groundColor.setHex(0xabadac)
    mix(hemisphere.groundColor, 0x7487ad, night)
    hemisphere.intensity = lerp(1.65 + grey * 0.1, 0.66, night)
    key.color.setHex(0xfff1de)
    mix(key.color, 0xffdbaa, dusk)
    mix(key.color, 0xd1e8ff, grey)
    mix(key.color, 0x82a8ff, night)
    const lowSun = 1 - smoothstep(height, 0.16, 0.72)
    const west = smoothstep(-u.sunDir.value.x, -0.13, 0.86)
    bounce.intensity = (0.18 + west * (0.35 + lowSun * 0.75)) * sun
    key.intensity = lerp(0.33 + sun * (1.77 - lowSun * 0.23), 0.4, night)
    shadow.intensity = (1 - 0.68 * grey) * (1 - night * 0.48)
    updateShadows(quality, camera, night, airborne)
    const leafCount = (1 - grey) * [0.88, 0.08, 1, 0][season] * (1 - night * 0.72)
    leaves(time, indoor ? 0 : leafCount, season, night, quality)
    flurries(time, indoor ? 0 : snow, season, night, quality)
    drops(time, indoor ? 0 : rain, season, night, quality)
    return { night, snow, wet }
  }
  return { update }
}
