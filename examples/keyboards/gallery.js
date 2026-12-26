import { boards as layouts, mount, renderSvg } from 'keyline-ui'
const cases = JSON.parse(document.getElementById('presets').textContent)
const $ = (id) => document.getElementById(id),
  choice = $('case'),
  mode = $('mode'),
  layout = $('layout'),
  art = $('art'),
  action = $('action')
let current, controls, options, view
cases.forEach((c) => choice.add(new Option(c.title, c.id)))
for (const [id, label] of Object.entries(layouts)) layout.add(new Option(label, id))
function select() {
  current = cases.find((c) => c.id === choice.value)
  layout.value = current.options.layout
  mode.value = current.mode
  action.replaceChildren(...current.controls.map((c, i) => new Option(c.label, String(i))))
  action.value = current.options.action || '0'
  $('ref').hidden = !current.source
  $('ref').href = current.source || '#'
  draw()
}
function draw() {
  const rotating = mode.value === 'rotate'
  const single = mode.value === 'single' || (rotating && current.id === 'wasd')
  action.hidden = !single
  controls = current.mac
    ? ['macbook', 'magic', 'magic-wide'].includes(layout.value)
      ? current.mac
      : current.pc
    : current.controls
  options = {
    ...current.options,
    layout: layout.value,
    mode: rotating ? (single ? 'single' : 'full') : mode.value,
    rotatable: rotating || undefined,
    rotation: rotating ? { yaw: -24, pitch: -28 } : undefined,
    labels: rotating ? false : current.options.labels,
    action: single ? action.value : undefined,
  }
  $('help').textContent = rotating
    ? 'Drag to rotate. Press a mapped key to highlight it.'
    : 'Press a mapped key to highlight it.'
  art.className = mode.value
  view?.destroy()
  view = mount(art, controls, options)
  code()
}
function code() {
  document.querySelector('pre').textContent = JSON.stringify({ controls, options }, null, 2)
}
art.addEventListener('controls-rotate', (e) => {
  options.rotation = e.detail
  code()
})
function save(ext, type, body) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([body], { type }))
  a.download = current.id + '-' + layout.value + '-' + mode.value + '.' + ext
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
$('save').onclick = () => save('svg', 'image/svg+xml', renderSvg(controls, options))
$('json').onclick = () => save('json', 'application/json', document.querySelector('pre').textContent)
choice.onchange = select
layout.onchange = mode.onchange = action.onchange = draw
select()
