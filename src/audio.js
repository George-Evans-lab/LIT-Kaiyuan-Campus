// An original eight-bar phrase. Every pair of bars shares a melodic contour,
// with a different bass line to lead back to the tonic.
const phrase = [
  [
    [50, 57, 64, 66],
    [69, 0, 76, 0, 74, 0, 69, 0],
  ],
  [
    [47, 54, 62, 66],
    [71, 0, 0, 69, 66, 0, 62, 0],
  ],
  [
    [43, 50, 59, 62],
    [64, 0, 69, 0, 71, 74, 0, 0],
  ],
  [
    [45, 52, 61, 64],
    [73, 0, 69, 0, 64, 0, 0, 0],
  ],
  [
    [50, 57, 64, 66],
    [66, 0, 69, 0, 76, 0, 78, 0],
  ],
  [
    [42, 49, 57, 61],
    [76, 0, 0, 73, 69, 0, 66, 0],
  ],
  [
    [43, 50, 59, 62],
    [67, 0, 71, 0, 69, 0, 64, 0],
  ],
  [
    [45, 52, 59, 64],
    [62, 0, 0, 64, 0, 0, 0, 0],
  ],
]
const eighth = 60 / 73 / 2
const arpeggio = [0, -1, 1, 2, 3, -1, 2, -1]
const clamp = (value, limit = 1) => Math.min(limit, Math.max(0, value))

// Synthesise two sample anchors once. The hammer decays rapidly, while the
// paired, slightly detuned strings ring out beneath the following notes.
function pianoSample(context, key) {
  const rate = 22050
  const buffer = context.createBuffer(1, rate * 3, rate)
  const data = buffer.getChannelData(0)
  const frequency = 440 * 2 ** ((key - 69) / 12)
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const a = t * frequency * Math.PI * 2
    const body = 0.42 * Math.sin(a) + 0.21 * Math.sin(a * 1.0019)
    const bright = 0.216 * Math.sin(a * 2.0008) + 0.109 * Math.sin(a * 3.004)
    const hammer = 0.092 * Math.sin(a * 4.007) + 0.058 * Math.sin(a * 5.013) + 0.05 * (Math.random() - 0.5)
    const damp = Math.exp(-t * 1.7)
    const attack = Math.min(1, t / 0.006, (3 - t) / 0.16)
    data[i] = attack * (body * damp + bright * damp ** 2 + hammer * Math.exp(-t * 17))
  }
  return buffer
}

function soundscape(context, musicVolume) {
  const output = context.createGain()
  output.gain.value = 0
  output.connect(context.destination)
  function bus(target, level) {
    const node = context.createGain()
    node.gain.value = level
    node.connect(target)
    return node
  }
  function glide(parameter, value, duration = 0.14) {
    parameter.setTargetAtTime(value, context.currentTime, duration)
  }
  const music = bus(output, musicVolume)
  const outdoors = bus(output, 0.72)
  const movement = bus(output, 0)
  const samples = [pianoSample(context, 50), pianoSample(context, 69)]
  const white = context.createBuffer(1, 3 * context.sampleRate, context.sampleRate)
  const noise = white.getChannelData(0)
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1

  // Two quiet, non-recursive reflections keep the note tails light on phones.
  for (const seconds of [0.121, 0.318]) {
    const echo = context.createDelay()
    echo.delayTime.value = seconds
    echo.connect(bus(output, seconds > 0.2 ? 0.069 : 0.11))
    music.connect(echo)
  }
  function playKey(key, at, volume) {
    const source = context.createBufferSource()
    const upper = key > 59
    source.buffer = samples[upper ? 1 : 0]
    source.playbackRate.value = 2 ** ((key - (upper ? 69 : 50)) / 12)
    source.connect(bus(music, volume))
    source.start(at)
  }
  function filteredNoise(target, filterType, frequency, level) {
    const source = context.createBufferSource()
    source.buffer = white
    const filter = context.createBiquadFilter()
    filter.type = filterType
    filter.frequency.value = frequency
    const gain = bus(target, level)
    source.connect(filter).connect(gain)
    return { source, filter, gain: gain.gain }
  }
  function loopNoise(target, type, hz) {
    const channel = filteredNoise(target, type, hz, 0)
    channel.source.loop = true
    channel.source.start(0, Math.random() * 2)
    return channel
  }
  function puff(target, at, hz, volume, duration) {
    const { source, gain } = filteredNoise(target, 'lowpass', hz, 0)
    gain.setValueAtTime(0, at)
    gain.linearRampToValueAtTime(volume, at + duration * 0.085)
    gain.exponentialRampToValueAtTime(0.00001, at + duration)
    source.start(at, Math.random() * 0.54)
    source.stop(at + duration)
  }
  function tone(target, at, freq, end, volume, duration) {
    const voice = context.createOscillator()
    const gain = bus(target, 0)
    voice.connect(gain)
    voice.frequency.setValueAtTime(freq, at)
    voice.frequency.exponentialRampToValueAtTime(end, at + duration)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume, at + duration * 0.22)
    gain.gain.exponentialRampToValueAtTime(0.00001, at + duration)
    voice.start(at)
    voice.stop(at + duration)
  }
  const wind = loopNoise(outdoors, 'lowpass', 480)
  const rain = loopNoise(outdoors, 'highpass', 1850)
  const road = loopNoise(movement, 'bandpass', 430)
  const motor = context.createOscillator()
  motor.type = 'triangle'
  const motorLevel = bus(movement, 0)
  motor.connect(motorLevel)
  motor.start()

  let slot = 0,
    nextNote = 0,
    nextBird = 0.63,
    nextStep = 0,
    nextThunder = 0.31
  function score(now) {
    if (nextNote < now) nextNote = now + 0.028
    while (nextNote < now + 0.33) {
      const bar = Math.floor(slot / 8) % phrase.length
      const beat = slot % 8
      const [chord, line] = phrase[bar]
      const bass = chord[arpeggio[beat]]
      if (bass) playKey(bass, nextNote, beat === 0 ? 0.151 : 0.088)
      if (line[beat]) playKey(line[beat], nextNote + 0.023, beat === 0 ? 0.155 : 0.129)
      slot++
      nextNote += eighth
    }
  }
  function ambience(now, { hour = 17, season = 2, weather = 'sunny', indoor, menu, time = now }) {
    const storm = weather === 'storm'
    const wet = storm || weather === 'rain'
    const day = hour >= 5.4 && hour <= 19.35
    const breeze = 0.82 + 0.13 * Math.sin(time * 0.82) + 0.11 * Math.sin(time * 0.35)
    glide(outdoors.gain, indoor ? 0.12 : menu ? 0.48 : 0.86, 0.34)
    glide(wind.gain, (storm ? 0.265 : season === 3 ? 0.084 : 0.122) * breeze, 0.33)
    glide(wind.filter.frequency, (season === 2 ? 665 : 454) * breeze, 0.22)
    glide(rain.gain, wet ? (storm ? 0.081 : 0.042) : 0, 0.35)
    if (wet && !menu) puff(outdoors, now, 2400 + 1300 * Math.random(), 0.034, 0.13)
    if (storm && !menu && now >= nextThunder) {
      puff(outdoors, now, 133, 0.607, 2.22)
      puff(outdoors, now + 0.29, 80, 0.552, 2.11)
      nextThunder = now + 9 + Math.random() * 17
    }
    if (now < nextBird || wet || season === 3 || indoor) return
    if (day) {
      const base = 1570 + Math.random() * 660
      tone(outdoors, now, base, base * 1.47, 0.016, 0.177)
      tone(outdoors, now + 0.194, base * 1.27, base * 0.84, 0.012, 0.153)
      nextBird = now + (season === 0 ? 2 : 4) + Math.random() * 5
    } else if (season === 1) {
      for (let i = 0; i < 4; i++) tone(outdoors, now + i * 0.094, 3497, 3795, 0.006, 0.066)
      nextBird = now + 0.94 + Math.random() * 2
    }
  }
  function motion(now, { speed = 0, mode = 'walk', menu, indoor, weather }) {
    const velocity = clamp(Math.abs(speed), 25)
    const walking = mode === 'walk'
    const rpm = { ebike: 114, car: 49, drone: 137 }[mode]
    glide(movement.gain, menu ? 0 : 0.72, 0.068)
    glide(road.gain, walking ? 0 : clamp(velocity * 0.019, 0.168))
    glide(road.filter.frequency, 270 + velocity * 32)
    glide(motorLevel.gain, rpm ? 0.024 + velocity * 0.001 : 0)
    glide(motor.frequency, (rpm || 90) + velocity * 5)
    if (menu || !walking || velocity < 0.31 || now < nextStep) return
    const snowy = !indoor && weather === 'snow'
    puff(movement, now, snowy ? 1436 : indoor ? 491 : 811, snowy ? 0.27 : 0.375, 0.153)
    puff(movement, now + 0.064, indoor ? 1364 : 2230, 0.081, 0.101)
    tone(movement, now, 119, 72, 0.063, 0.113)
    nextStep = now + Math.max(0.265, 0.831 / velocity)
  }
  return {
    volume(value) {
      glide(music.gain, value)
    },
    fade(value) {
      glide(output.gain, value, 0.022)
    },
    tick(state) {
      const now = context.currentTime
      score(now)
      ambience(now, state)
      motion(now, state)
    },
  }
}

// The clock is independent of the 3D frame rate. Construct the audio graph only
// after explicit user input and suspend it when the tab is out of sight.
export function createAudio() {
  let context, sound, timer, pause
  let enabled = false,
    volume = 0.56,
    state = { menu: true }
  function tick() {
    if (context.state === 'running') sound.tick(state)
  }
  function sync() {
    if (!context) return
    clearTimeout(pause)
    clearInterval(timer)
    if (enabled && !document.hidden) {
      context
        .resume()
        .then(tick)
        .catch(() => {})
      sound.fade(0.86)
      timer = setInterval(tick, 85)
    } else {
      sound.fade(0)
      const suspend = () => context.suspend().catch(() => {})
      if (document.hidden) suspend()
      else pause = setTimeout(suspend, 145)
    }
  }
  return {
    enable(on) {
      enabled = Boolean(on)
      if (enabled && !context) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return false
        context = new Audio()
        sound = soundscape(context, volume)
        document.addEventListener('visibilitychange', sync)
      }
      sync()
      return enabled
    },
    setVolume(value) {
      if (!Number.isFinite(value)) return
      volume = clamp(value)
      sound?.volume(volume)
    },
    update(current) {
      state = current
    },
  }
}
