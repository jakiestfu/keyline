import { clips, motion, render } from './scene.mjs'
const get = (s) => document.querySelector(s)
const stage = get('main'),
  seek = get('input'),
  play = get('#play'),
  hint = get('#hint')
let index = 0,
  time = 0,
  base = performance.now(),
  playing = false,
  frame = 0,
  drag,
  orbit
const held = new Set()
const actions = ['Drag to rotate', 'Hold Z for ZL or X for ZR', 'WASD for L · Arrow keys for R']
const buttons = clips.map(({ label }, i) => {
  const b = document.createElement('button')
  b.textContent = label
  b.addEventListener('click', () => {
    select(i)
    run(true)
  })
  get('nav').appendChild(b)
  return b
})
function select(i) {
  index = i
  buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)))
  hint.textContent = actions[i]
  seek.max = clips[i].duration
  time = 0
  orbit = undefined
  held.clear()
  paint()
}
function paint() {
  const state = motion(index, time)
  if (orbit) Object.assign(state, orbit)
  if (held.size && index === 1) {
    state.lt = +held.has('KeyZ')
    state.rt = +held.has('KeyX')
  }
  if (held.size && index === 2) {
    const axis = (a, b, c, d) => {
      const x = held.has(b) - held.has(a),
        y = held.has(d) - held.has(c)
      const r = Math.hypot(x, y) || 1
      return [x / r, y / r]
    }
    state.ls = axis('KeyA', 'KeyD', 'KeyW', 'KeyS')
    state.rs = axis('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown')
  }
  stage.innerHTML = render(index, state)
  seek.value = time
}
function tick(now) {
  if (!playing) return
  time = Math.max(0, (now - base) / 1000) % clips[index].duration
  paint()
  frame = requestAnimationFrame(tick)
}
function run(on) {
  cancelAnimationFrame(frame)
  playing = on
  if (on) {
    orbit = undefined
    held.clear()
    base = performance.now() - time * 1000
    frame = requestAnimationFrame(tick)
  }
  play.textContent = on ? 'Pause' : 'Play'
}
play.onclick = () => run(!playing)
seek.oninput = () => {
  run(false)
  orbit = undefined
  time = Number(seek.value)
  paint()
}
stage.onpointerdown = (e) => {
  run(false)
  stage.setPointerCapture(e.pointerId)
  const { yaw, pitch } = orbit ?? motion(index, time)
  drag = { x: e.clientX, y: e.clientY, yaw, pitch }
}
stage.onpointermove = (e) => {
  if (!drag) return
  const f = 410 / stage.clientWidth
  orbit = {
    yaw: (((drag.yaw + (e.clientX - drag.x) * f) % 360) + 360) % 360,
    pitch: Math.max(-89, Math.min(89, drag.pitch + (e.clientY - drag.y) * f)),
  }
  paint()
}
stage.onlostpointercapture = () => (drag = undefined)
stage.ondblclick = () => {
  orbit = undefined
  time = 0
  paint()
}
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    if (!e.repeat) run(!playing)
    return
  }
  const i = ['KeyX', 'KeyZ'].includes(e.code)
    ? 1
    : ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(
          e.code,
        )
      ? 2
      : 0
  if (!i || e.altKey || e.metaKey || e.ctrlKey || (e.target === seek && e.code.startsWith('Arrow')))
    return
  e.preventDefault()
  if (e.repeat) return
  run(false)
  if (i !== index) select(i)
  time = 0
  orbit = undefined
  held.add(e.code)
  paint()
})
addEventListener('keyup', (e) => {
  if (held.delete(e.code)) paint()
})
addEventListener('blur', () => {
  if (held.size) {
    held.clear()
    paint()
  }
})
select(0)
run(!matchMedia('(prefers-reduced-motion: reduce)').matches)
