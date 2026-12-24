// Keyboard, pointer look and the mobile stick share a single input sample.
export function bindControls({ canvas, perform, look, enabled, jump }) {
  const pressed = new Set()
  const stick = document.querySelector('#stick')
  const knob = stick.firstElementChild
  const pad = { forward: 0, side: 0 }
  let dragging = null,
    stickId = null,
    lastX,
    lastY
  const modes = ['walk', 'bike', 'ebike', 'car', 'drone']
  const shortcuts = {
    KeyH: 'hide',
    KeyF: 'interact',
    KeyM: 'map',
    KeyV: 'view',
    KeyP: 'photo',
    Escape: 'escape',
    KeyR: 'autorun',
    KeyO: 'env',
  }
  function center() {
    pad.forward = pad.side = 0
    knob.style.transform = ''
    stickId = null
  }
  function clear() {
    pressed.clear()
    dragging = null
    center()
    canvas.classList.remove('looking')
  }
  window.addEventListener('keydown', (e) => {
    if (!enabled() || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
    const code = e.code
    if (e.target.closest?.('input,textarea,select')) return
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault()
    if (e.repeat || pressed.has(code)) return
    pressed.add(code)
    if (code === 'Space') jump()
    if (shortcuts[code]) {
      e.preventDefault()
      perform(shortcuts[code])
    } else if (/^Digit[1-5]$/.test(code)) perform('mode', modes[Number(code.at(-1)) - 1])
  })
  window.addEventListener('keyup', (e) => pressed.delete(e.code))
  window.addEventListener('blur', clear)
  document.addEventListener('visibilitychange', clear)
  canvas.addEventListener('pointerdown', (e) => {
    if (dragging !== null || !enabled()) return
    dragging = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    canvas.setPointerCapture(e.pointerId)
    canvas.classList.add('looking')
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragging || !enabled()) return
    const scale = 2.45 / Math.min(780, Math.max(405, innerWidth))
    look((e.clientX - lastX) * scale, (e.clientY - lastY) * scale)
    lastX = e.clientX
    lastY = e.clientY
  })
  canvas.addEventListener('lostpointercapture', (e) => {
    if (e.pointerId === dragging) {
      dragging = null
      canvas.classList.remove('looking')
    }
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  function steer(e) {
    if (e.pointerId !== stickId) return
    const rect = stick.getBoundingClientRect()
    const reach = rect.width * 0.34
    const dx = (e.clientX - rect.x - rect.width / 2) / reach
    const dy = (e.clientY - rect.y - rect.height / 2) / reach
    const length = Math.max(1, Math.hypot(dx, dy))
    pad.forward = -dy / length
    pad.side = dx / length
    knob.style.transform = `translate(${pad.side * reach}px,${-pad.forward * reach}px)`
  }
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId
    stick.setPointerCapture(stickId)
    steer(e)
  })
  stick.addEventListener('pointermove', steer)
  stick.addEventListener('lostpointercapture', center)
  document.querySelectorAll('[data-hold]').forEach((button) => {
    const code = button.dataset.hold
    button.addEventListener('pointerdown', (e) => {
      button.setPointerCapture(e.pointerId)
      pressed.add(code)
      if (code === 'Space') jump()
    })
    button.addEventListener('lostpointercapture', () => pressed.delete(code))
  })
  const key = (...codes) => Number(codes.some((code) => pressed.has(code)))
  function sample() {
    const forward = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + pad.forward
    const side = key('KeyD') - key('KeyA') + pad.side
    const length = Math.max(1, Math.hypot(forward, side))
    return {
      forward: forward / length,
      side: side / length,
      turn: key('ArrowRight') - key('ArrowLeft'),
      lift: key('KeyE') - key('KeyQ'),
      boost: key('ShiftLeft', 'ShiftRight') || Math.hypot(pad.forward, pad.side) > 0.95,
      brake: !!key('Space'),
    }
  }
  return { clear, sample }
}
