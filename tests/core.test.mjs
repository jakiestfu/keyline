import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import {
  Controls,
  boards,
  triggerPresets,
  pads,
  buttons,
  renderSvg,
  family,
  platformLayout,
} from '../packages/core/dist/index.js'
import { Viewer } from '../packages/react/dist/index.js'
import { keyboard } from '../packages/core/dist/boards.js'
import { gamepad } from '../packages/core/dist/pads.js'

const sample = new Controls([
  { id: 'move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], label: 'Move', gamepad: { stick: 'left' } },
  { id: 'equip', label: 'Equip', key: 'e', gamepad: { button: 'south' } },
])
const bound = (s) => [...s.matchAll(/data-input="([^"]*)" data-bound/g)].map((m) => m[1])

test('same deterministic SVG in Node and server-rendered React', () => {
  const opts = { mode: 'fitted', layout: 'macbook' }
  const svg = renderSvg(sample, opts)
  assert.equal(svg, renderSvg(sample, opts))
  assert.equal(
    renderToString(createElement(Viewer, { controls: sample, ...opts })),
    '<div>' + svg + '</div>',
  )
  assert.equal((svg.match(/>Move<\/text>/g) || []).length, 1)
  assert.deepEqual(bound(svg), ['KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD'])
  assert(!svg.includes('>P</text>'))
  assert.match(renderSvg(sample, { mode: 'full' }), />P<\/text>/)
  assert(!renderSvg(sample, { labels: false }).includes('>Move<'))
  assert.equal(typeof window, 'undefined')
})

test('default views fit head-on and fade only the surrounding device', () => {
  for (const profile of [
    ...Object.keys(boards).map((layout) => ({ layout })),
    ...Object.keys(pads).map((controller) => ({ device: 'gamepad', controller })),
  ]) {
    const svg = renderSvg(sample, profile)
    assert.equal(svg, renderSvg(sample, { ...profile, mode: 'fitted' }))
    assert.match(svg, /<radialGradient id="fit-/)
    assert.doesNotMatch(svg, /data-yaw|data-shoulder/)
    assert.doesNotMatch(renderSvg(sample, { ...profile, mode: 'full' }), /<radialGradient/)
    const maskEnd = svg.indexOf('</svg>')
    assert(svg.indexOf('data-bound') > svg.indexOf('<g mask='))
    assert(svg.indexOf('>Move<') > maskEnd)
  }
  assert.equal(renderSvg(sample), renderSvg(sample, { mode: 'fitted' }))
  assert.equal(
    renderToString(createElement(Viewer, { controls: sample })),
    '<div>' + renderSvg(sample) + '</div>',
  )
})

test('only fitted shoulder selections automatically show a close-up', () => {
  const fire = { label: 'Fire', gamepad: { button: 'rt' } }
  const jump = { label: 'Jump', gamepad: { button: 'south' } }
  const opts = { device: 'gamepad', controller: 'switch-2' }
  for (const bindings of [[fire], [jump, fire]]) {
    const svg = renderSvg(bindings, opts)
    assert.equal(svg, renderSvg(bindings, { ...opts, mode: 'fitted', triggers: triggerPresets.quarter }))
    assert.equal(svg.includes('data-shoulder="rt"'), !bindings.includes(jump))
    assert.equal(svg.includes('<radialGradient id="fit-'), bindings.includes(jump))
    assert.equal(svg.includes('data-input="south"'), bindings.includes(jump))
    assert.equal((svg.match(/<radialGradient/g) ?? []).length, 1)
    const full = renderSvg(bindings, { ...opts, mode: 'full' })
    assert.doesNotMatch(full, /data-shoulder/)
    assert.match(full, /data-input="rt"[^>]*data-kind="badge"/)
    assert.match(renderSvg(bindings, { ...opts, triggers: { display: 'bound' } }), /data-shoulder="rt"/)
  }
})

test('single, list and column prompts share each controller’s actual button artwork', () => {
  for (const controller of Object.keys(pads)) {
    const options = { device: 'gamepad', controller }
    const { keys } = gamepad(controller)
    for (const { id, art, prompt } of keys) {
      const controls = [{ label: id, gamepad: { button: id } }]
      const single = renderSvg(controls, { ...options, mode: 'single', labels: false })
      const list = renderSvg(controls, { ...options, mode: 'list', labels: false })
      const columns = renderSvg(controls, { ...options, mode: 'full', labelLayout: 'columns' })
      const where = controller + '/' + id
      assert.deepEqual(
        [...single.matchAll(/data-input="([^"]+)"/g)].map((m) => m[1]),
        [id],
        where,
      )
      assert.match(single, /data-bound/, where)
      assert.doesNotMatch(single, /NaN|Infinity|undefined|data-shoulder/, where)
      const body = single.match(/data-kind="badge"[^>]*>(.+)<\/g><\/g><\/svg>$/)?.[1]
      assert(body && list.includes(body) && columns.includes(body), where)
      if (/^[lr][bt]$/.test(id)) assert.match(body, /^<path.*<text/, where)
      else if (prompt || art) assert(body.includes(prompt ?? art), where)
      const pressed = renderSvg(controls, { ...options, mode: 'single', pressed: [id] })
      assert.match(pressed, /data-pressed/, where)
      assert(pressed.includes(body), where)
    }
  }
})

test('controller prompts distinguish position, gesture and device family', () => {
  const draw = (controller, button, options) =>
    renderSvg([{ label: 'Act', gamepad: typeof button === 'string' ? { button } : button }], {
      device: 'gamepad',
      controller,
      mode: 'single',
      ...options,
    })
  assert.match(draw('switch-2', 'south'), /<circle.*>B<\/text>/)
  assert.match(draw('xbox', 'south'), /<circle.*>A<\/text>/)
  assert.match(draw('dualsense', 'south'), /<circle.*<path/)
  assert.match(draw('switch-2', 'start'), /<circle[^>]+r="14".*>\+<\/text>/)
  assert.match(draw('switch-2-handheld', 'start'), /<path/)
  assert.match(draw('switch-2', 'up'), /<path/)
  assert.match(draw('joy-con-2', 'up', { joyCon: 'left' }), /<circle.*<path d="M-6 4L0 -5L6 4Z"/)
  assert.match(draw('switch-2', 'capture', { pressed: ['capture'] }), /stroke="currentColor".*<circle/)
  assert.match(draw('switch-2', { stick: 'right' }), />RS<\/text>/)
  assert.match(draw('switch-2', 'rs'), />R3<\/text>/)
  assert.match(draw('switch-2', 'rt'), />ZR<\/text>/)
  assert.match(draw('dualsense', 'rt'), />R2<\/text>/)
  assert.match(draw('xbox', 'rb'), />RB<\/text>/)
})

test('character maps, physical locations, independent labels, chords and alternatives', () => {
  const fr = renderSvg(
    [
      { key: 'w', label: 'W' },
      { code: 'KeyW', label: 'Up' },
    ],
    { language: 'fr' },
  )
  assert.deepEqual(bound(fr), ['KeyW', 'KeyZ'])
  assert.match(fr, /Up — Z/)
  assert.match(renderSvg([{ keys: ['w', 'a'], label: 'Move' }], { mode: 'single' }), /Move — W, A/)
  assert.match(
    renderSvg([{ chord: ['ShiftLeft', 'KeyE'], label: 'Drop' }], { mode: 'single' }),
    /Left Shift, E together/,
  )
  assert.match(renderSvg([{ anyOf: [{ key: 'e' }, { code: 'Enter' }], label: 'Pick' }]), /E or Enter/)
  assert.match(
    renderSvg([{ code: 'Numpad2', label: 'Look' }], { layout: '60' }),
    /Look · Keypad 2 · unavailable on this device/,
  )
  assert.deepEqual(bound(renderSvg(sample, { mode: 'single', action: 'equip' })), ['KeyE'])
  assert.deepEqual(
    bound(
      renderSvg(sample, { device: 'gamepad', controller: 'dualsense', mode: 'single', action: 'equip' }),
    ),
    ['south'],
  )
  assert.throws(() => renderSvg(sample, { mode: 'single' }), /action/)
})

test('hostile labels and colors cannot emit markup', () => {
  const svg = renderSvg([{ key: 'e', label: '"><script>&\u0000' }])
  assert(!svg.includes('<script>'))
  assert.match(svg, /&quot;&gt;&lt;script&gt;&amp;/)
  assert.throws(() => renderSvg(sample, { ink: 'url(https://example.com)' }))
  for (const invalid of [
    [],
    [{ label: 'M' }],
    [{ label: 'M', keys: [] }],
    [{ label: 'M', anyOf: [{ key: false, code: 'KeyE' }] }],
    [{ key: 'e', gamepad: { button: 'bad' }, label: 'bad' }],
  ])
    assert.throws(() => new Controls(invalid))
})

test('unique slots, key counts and physical geometry', () => {
  for (const id of Object.keys(boards)) {
    const { keys, width, height } = keyboard(id)
    const count = { ansi: 104, iso: 105, tkl: 87, 'iso-tkl': 88, 60: 61, ortho: 48 }[id]
    if (count) assert.equal(keys.length, count, id)
    assert.equal(new Set(keys.map((k) => k.id)).size, keys.length, id)
    for (const [i, k] of keys.entries()) {
      assert(k.x >= 0 && k.y >= 0 && k.x + k.w <= width && k.y + k.h <= height)
      for (const n of keys.slice(i + 1)) {
        if (k.shape || n.shape) continue
        const dx = Math.min(k.x + k.w, n.x + n.w) - Math.max(k.x, n.x)
        const dy = Math.min(k.y + k.h, n.y + n.h) - Math.max(k.y, n.y)
        assert(dx < 0.01 || dy < 0.01, id + ' ' + k.id + ' overlaps ' + n.id)
      }
    }
  }
  for (const id of Object.keys(pads)) {
    const { keys } = gamepad(id)
    const extras = ['switch-2', 'switch-2-handheld', 'joy-con-2'].includes(id) ? ['c', 'capture'] : []
    assert.deepEqual(keys.map((k) => k.id).sort(), [...buttons, ...extras].sort(), id)
  }
})

test('platform and family fallbacks', () => {
  assert.equal(platformLayout('MacIntel'), 'macbook')
  assert.equal(platformLayout('Win32'), 'ansi')
  assert.equal(family('Sony DualSense'), 'dualsense')
  assert.equal(family('Xbox Controller'), 'xbox')
  assert.equal(family('Nintendo Switch'), 'switch')
  assert.equal(family('unidentified'), 'standard')
})
test('static pressed state and opaque exports keep the two-color palette', () => {
  const svg = renderSvg(sample, {
    mode: 'fitted',
    ink: '#121212',
    paper: '#faf9f5',
    pressed: ['KeyE'],
    opaque: true,
  })
  assert.match(svg, /data-pressed="" fill="#121212" color="#faf9f5"/)
  assert.equal((svg.match(/data-pressed/g) || []).length, 1)
  assert.match(svg, /<rect[^>]*stroke="none" fill="#faf9f5"/)
})

test('controller model envelopes, input positions and detection', async () => {
  const { padSize } = await import('../packages/core/dist/index.js')
  assert.deepEqual(padSize.dualsense, [160, 106])
  assert.deepEqual(padSize.deck, [298, 117])
  for (const p of Object.keys(pads)) {
    const { width, height, keys } = gamepad(p)
    if (p !== 'joy-con' && p !== 'joy-con-2')
      assert(Math.abs(width / height - padSize[p][0] / padSize[p][1]) < 0.001, p)
    for (const k of keys)
      assert(
        k.x >= -0.001 && k.y >= -0.001 && k.x + k.w <= width + 0.001 && k.y + k.h <= height + 0.001,
        p + ' ' + k.id,
      )
    const x = (id) => {
      const k = keys.find((k) => k.id === id)
      return k.x + k.w / 2
    }
    assert(Math.abs(x('ls') + x('rs') - width) < width * 0.2)
    assert(x('lt') < x('rt'))
    assert(x('left') < x('right') && x('west') < x('east'))
  }
  for (const [label, id] of [
    ['Xbox 360 Controller', 'xbox-360'],
    ['Xbox One S', 'xbox-one'],
    ['DualShock 3', 'dualshock-3'],
    ['Switch 2 Pro Controller', 'switch-2'],
    ['Nintendo Switch 2', 'switch-2-handheld'],
    ['Nintendo Switch 2 Joy-Con (R)', 'joy-con-2'],
    ['Joy-Con 2 (L)', 'joy-con-2'],
    ['8BitDo SN30 Pro', 'sn-30'],
  ])
    assert.equal(family(label), id)
})

test('quarter views, isolated controls and pressure stay deterministic', () => {
  const input = [
    { label: 'Aim', gamepad: { button: 'lt' } },
    { label: 'Fire', gamepad: { button: 'rt' } },
  ]
  for (const controller of Object.keys(pads)) {
    const draw = (triggers, mode = 'full') =>
      renderSvg(input, {
        device: 'gamepad',
        controller,
        triggers,
        mode,
        ...(mode === 'single' ? { action: '1' } : {}),
      })
    assert(!draw({ view: 'front' }).includes('data-shoulder'))
    assert.doesNotMatch(draw({ view: 'front' }), /data-kind="lever"/)
    assert.match(draw({ view: 'front' }), /data-input="rt"[^>]*data-kind="badge"/)
    assert.match(draw({ view: 'front' }), /data-input="rb"/)
    const idle = draw({ display: 'only' })
    assert.match(idle, /<radialGradient/)
    assert.doesNotMatch(draw({ display: 'only', fade: 0 }), /<mask/)
    assert.equal((idle.match(/data-shoulder/g) || []).length, 2)
    assert(!idle.includes('data-input="south"'))
    assert.equal(idle, draw({ display: 'only', view: 'quarter', angle: 38, zoom: 1.7, elevation: 20 }))
    assert.notEqual(idle, draw({ display: 'only', view: 'iso' }))
    assert.equal(draw({ display: 'only', view: 'rear' }), draw({ display: 'only', angle: 33, tilt: 34 }))
    assert.notEqual(idle, draw({ display: 'only', view: 'side' }))
    const half = draw({ display: 'only', travel: { rt: 0.5 } })
    assert.notEqual(half, idle)
    assert.notEqual(half, draw({ display: 'only', travel: { rt: 1 } }))
    assert.equal(draw({ angle: 200, tilt: 99 }), draw({ angle: 65, tilt: 65 }))
    const prompt = draw({ travel: { rt: 0.5 } }, 'single')
    assert.doesNotMatch(prompt, /data-shoulder/)
    assert.match(prompt, /data-input="rt" data-travel="0.5"[^>]+data-pressed/)
    const single = draw({ view: 'quarter' }, 'single')
    assert(!single.includes('data-shoulder="lt"'))
    assert(single.includes('data-shoulder="rt"'))
    assert(!single.includes('undefined'))
  }
})

test('orthographic projection preserves distances in 3D and isometric axes have equal lengths', async () => {
  const { camera } = await import('../packages/core/dist/projection.js')
  const { angles, shoulder } = await import('../packages/core/dist/shoulders.js')
  const iso = angles({ view: 'iso' })
  assert.deepEqual(iso, angles({ view: 'iso', tilt: 6, angle: 12 }))
  for (const [yaw, tilt] of [iso, [0, 0], [33, 34], [65, 65], [69, 0]]) {
    const p = camera(yaw, tilt)
    assert(Math.abs(Math.hypot(...p([12, 3, 4])) - 13) < 1e-12)
  }
  for (const v of [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]) {
    const [x, y] = camera(...iso)(v)
    assert(Math.abs(Math.hypot(x, y) - Math.sqrt(2 / 3)) < 1e-12)
  }
  for (const pad of Object.keys(pads)) {
    for (const settings of [
      { view: 'quarter' },
      { view: 'flat' },
      { view: 'iso' },
      { angle: 0, tilt: 0 },
      { angle: 65, tilt: 65 },
      { view: 'side' },
    ]) {
      const l = shoulder(pad, 'lt', settings),
        r = shoulder(pad, 'rt', settings)
      assert(Math.abs(l.width - r.width) < 0.001 && Math.abs(l.height - r.height) < 0.001)
      assert(Math.abs(l.pair[0].center[0] + r.pair[0].center[0]) < 0.001)
      assert(Math.abs(l.pair[0].center[1] - r.pair[0].center[1]) < 0.001)
      for (const a of [l, r]) {
        assert.doesNotMatch(a.shell, /NaN|Infinity|d=""/, pad)
        for (const part of a.pair)
          assert.doesNotMatch(part.idle + part.lever(1) + part.bar, /NaN|Infinity|d=""/, pad)
      }
    }
  }
})

test('a single face action keeps its accessible name while angled-only is selected', () => {
  const svg = renderSvg(sample, {
    device: 'gamepad',
    controller: 'xbox',
    mode: 'single',
    action: 'equip',
    triggers: { display: 'only' },
  })
  assert.match(svg, /aria-label="Equip — A button"/)
})

test('front, flat and rear use the same solids and keep travel inside a stable crop', async () => {
  const { camera } = await import('../packages/core/dist/projection.js')
  const { shoulder, angles } = await import('../packages/core/dist/shoulders.js')
  const { model } = await import('../packages/core/dist/models.js')
  const { traceModel } = await import('../packages/core/dist/hidden.js')
  assert.deepEqual(angles({}), [38, 110])
  assert.deepEqual(angles({ view: 'flat', elevation: 0 }), [0, 90])
  for (const pad of Object.keys(pads)) {
    const { keys, width, height } = gamepad(pad)
    const direction = camera(180, 0)
    const project = ([x, y, z]) => direction([x - width / 2, y, z])
    const trace = traceModel(model(pad, width, height, keys), project, direction, keys, 1, 0, () => 0)
    for (const pose of [
      { mode: 'full' },
      { mode: 'fitted' },
      { mode: 'full', rotatable: true },
      { mode: 'full', rotation: { yaw: 0, pitch: 0 } },
    ]) {
      const svg = renderSvg(sample, { device: 'gamepad', controller: pad, labels: false, ...pose })
      assert(svg.includes(trace.shell), pad + ' shell')
      for (const { key, shape } of trace.controls) assert(svg.includes(shape), pad + ' ' + key.id)
    }
    for (const focus of ['lt', 'rt']) {
      const full = shoulder(pad, focus, { view: 'quarter', zoom: 1 })
      const close = shoulder(pad, focus, {})
      assert(close.width < full.width * 0.65)
      assert.equal(close.shell, full.shell)
      for (const preset of [
        { view: 'quarter', elevation: 25, angle: 55 },
        { view: 'quarter', elevation: 0, angle: 0 },
        { view: 'flat', elevation: 0 },
        { view: 'flat', elevation: 16 },
        { view: 'iso' },
      ]) {
        const { pair, left, top, width, height } = shoulder(pad, focus, { ...preset, zoom: 3 })
        const range = pair[0].range
        assert(range.left >= left && range.right <= left + width, pad + ' horizontal extent')
        assert(range.top >= top && range.bottom <= top + height, pad + ' vertical extent')
      }
    }
  }
})

test('camera presets project a closed cap and readable legend on each focused trigger', async () => {
  const { angles, shoulder } = await import('../packages/core/dist/shoulders.js')
  const anglesSeen = new Set()
  for (const [key, preset] of Object.entries(triggerPresets)) {
    if (key === 'front') continue
    const camera = angles(preset).join(',')
    assert(!anglesSeen.has(camera), key)
    anglesSeen.add(camera)
    for (const pad of Object.keys(pads))
      for (const side of ['lt', 'rt']) {
        const { pair } = shoulder(pad, side, preset)
        const focus = pair[0]
        for (const pressure of [0, 0.5, 1]) {
          const art = focus.lever(pressure)
          assert.match(
            art,
            /^<path d="M[^"]+Z" fill-rule="evenodd"/,
            [pad, side, key, pressure].join(' '),
          )
          if (key !== 'side') assert.match(art, /<text /, [pad, side, key, pressure].join(' '))
          assert.doesNotMatch(art, /NaN|Infinity|d=""/)
        }
      }
  }
  assert.equal(anglesSeen.size, 8)
})

test('low quarter turns about the table normal and keeps the horizon level', async () => {
  const { tableCamera } = await import('../packages/core/dist/projection.js')
  const a = tableCamera(38, 20),
    b = tableCamera(-38, 20)
  assert.equal(a([0, 0, 1])[0], 0)
  assert(Math.abs(a([1, 0, 0])[1]) > 0.2)
  assert(Math.abs(a([0, 1, 0])[0]) > 0.6)
  const [x, y, d] = a([12, 3, 4])
  assert(Math.abs(Math.hypot(x, y, d) - 13) < 1e-12)
  assert.deepEqual(b([-12, 3, 4]), [-x, y, d])
})

test('rotatable keyboards and procedural pads work without the mesh pack', () => {
  for (const device of ['keyboard', 'gamepad']) {
    const options = { device, rotatable: true, controller: 'xbox' }
    const svg = renderSvg(sample, options)
    assert.match(svg, /data-yaw="0" data-pitch="0"/)
    const turned = renderSvg(sample, { ...options, rotation: { yaw: 34, pitch: 26 } })
    assert.doesNotMatch(turned, /NaN|undefined|Infinity/)
    assert.notEqual(turned.match(/<path d="([^"]+)"/)?.[1], svg.match(/<path d="([^"]+)"/)?.[1])
  }
})

test('single keyboard actions rotate around the selected caps, without the board', () => {
  const opts = { mode: 'single', action: 'equip', rotation: { yaw: -22, pitch: -30 } }
  const cap = renderSvg(sample, opts)
  assert.match(cap, /data-input="KeyE"/)
  assert.equal((cap.match(/data-input=/g) ?? []).length, 1)
  assert.match(cap, />E<\/text>/)
  assert.match(cap, />Equip<\/text>/)
  assert.equal(cap, renderSvg(sample, { ...opts, layout: '60' }))
  assert.notEqual(cap, renderSvg(sample, { ...opts, layout: 'macbook' }))
  const rear = renderSvg(sample, { ...opts, rotation: { yaw: 180, pitch: 0 } })
  assert.doesNotMatch(rear, /<text|NaN|undefined|Infinity/)
  const move = renderSvg(sample, { ...opts, action: 'move', pressed: ['KeyW'] })
  assert.equal((move.match(/data-kind="cap"/g) ?? []).length, 4)
  assert.equal((move.match(/data-pressed/g) ?? []).length, 1)
  const single = (code) =>
    renderSvg([{ code, label: 'Key' }], { mode: 'single', rotatable: true, labels: false })
  const width = (code) => Number(single(code).match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)[1])
  assert(width('Enter') > width('KeyE') * 1.8)
})

test('detached Joy-Cons have independent meshes, pivots and labels', async () => {
  function check(controller) {
    const opts = { device: 'gamepad', controller, rotation: { yaw: 16, pitch: -8 } }
    const pair = renderSvg(sample, opts)
    const left = renderSvg(sample, { ...opts, joyCon: 'left' })
    const right = renderSvg(sample, { ...opts, joyCon: 'right' })
    assert.match(left, /data-input="ls"/)
    assert.match(right, /data-input="rs"/)
    assert.doesNotMatch(left, /Equip|data-input="(rs|south|rt|rb)"/)
    assert.doesNotMatch(right, /Move|data-input="(ls|up|lt|lb)"/)
    for (const half of [left, right]) {
      assert.doesNotMatch(half, /NaN|Infinity|undefined/)
      assert(Number(half.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)[1]) < 250)
    }
    assert.equal(pair, renderSvg(sample, opts))
  }
  for (const controller of ['joy-con', 'joy-con-2']) check(controller)
  await import('../packages/core/dist/meshes.js')
  check('joy-con')
})

test('controller meshes hide occluded triggers and project independent analog travel in Node', async () => {
  await import('../packages/core/dist/meshes.js')
  const binding = [{ label: 'Fire', key: 'f', gamepad: { button: 'rt' } }]
  for (const controller of Object.keys(pads)) {
    const opts = { device: 'gamepad', controller, rotatable: true }
    const front = renderSvg(binding, opts)
    assert.match(front, /data-kind="mesh"/, controller)
    if (controller === 'xbox' || controller === 'dualsense')
      assert.doesNotMatch(front, /data-input="[rl]t"[^>]*data-kind="mesh"/)
    if (['deck', 'switch-lite', 'switch-oled'].includes(controller)) assert.match(front, /CC BY 4.0/)
    const svgAt = (rt) => renderSvg(binding, { ...opts, triggers: { view: 'iso', travel: { rt } } })
    const paths = [0, 0.5, 1].map((value) => {
      const svg = svgAt(value)
      assert.doesNotMatch(svg, /NaN|undefined|Infinity| d=""/, controller)
      const path = svg.match(/data-input="rt"[^>]*><path d="([^"]+)"/)
      assert.ok(path, controller)
      assert.ok(path[0].includes('data-travel="' + value + '"'))
      return path[1]
    })
    assert.equal(new Set(paths).size, 3, controller)
    assert.equal(svgAt(1), svgAt(1.2))
  }
  const options = { device: 'gamepad', controller: 'xbox', rotation: { yaw: 27, pitch: 22 } }
  assert.equal(
    renderToString(createElement(Viewer, { controls: binding, ...options })),
    '<div>' + renderSvg(binding, options) + '</div>',
  )
})

test('Switch 2 shoulder close-ups follow the chosen side and keep distinct button bindings', () => {
  const input = [
    { label: 'Aim', gamepad: { button: 'lb' } },
    { label: 'Fire', gamepad: { button: 'rt' } },
    { label: 'Chat', gamepad: { button: 'c' } },
  ]
  for (const controller of ['switch-2', 'switch-2-handheld', 'joy-con-2']) {
    const draw = (focus) =>
      renderSvg(input, {
        device: 'gamepad',
        controller,
        triggers: { display: 'only', zoom: 2.5, focus },
      })
    assert.match(draw('lt'), />L · Aim</)
    assert.doesNotMatch(draw('lt'), /Fire|Chat/)
    assert.match(draw('rt'), />ZR · Fire</)
    assert.equal((draw('both').match(/data-shoulder=/g) || []).length, 2)
    const c = renderSvg(input, {
      device: 'gamepad',
      controller,
      pressed: ['c'],
      triggers: { view: 'front' },
    })
    assert.match(c, /data-input="c"[^>]*data-pressed/)
    assert.doesNotMatch(c, /data-kind="lever"/)
    assert.match(c, /data-input="rt"[^>]*data-kind="badge"/)
  }
})

test('Joy-Con caps keep their four grip cuts and a separate stem through rotation', async () => {
  await import('../packages/core/dist/meshes.js')
  const { model } = await import('../packages/core/dist/models.js')
  for (const controller of ['joy-con', 'joy-con-2', 'switch-lite', 'switch-oled', 'switch-2-handheld']) {
    const { width, height, keys } = gamepad(controller)
    const { parts } = model(controller, width, height, keys)
    for (const id of ['ls', 'rs']) {
      const caps = parts.filter((p) => p.id === id)
      assert.equal(caps.length, 1)
      const cap = caps[0]
      assert.equal(cap.grip.length, 5)
      assert.deepEqual(cap.grip[0][0], cap.grip[0].at(-1))
      const z = cap.points.map((p) => p[2])
      const key = keys.find((k) => k.id === id)
      assert(Math.max(...z) - Math.min(...z) < key.w * 0.28)
      const stem = parts.find((part) => !part.id && part.points.includes(cap.points.at(-1)))
      assert(stem, controller + ' ' + id)
      const xs = stem.points.map((p) => p[0])
      assert(Math.max(...xs) - Math.min(...xs) < key.w * 0.9)
    }
    const draw = (yaw) =>
      renderSvg(sample, {
        device: 'gamepad',
        controller,
        rotation: { yaw, pitch: 14 },
        pressed: ['ls', 'rs'],
      })
    const face = draw(38)
    for (const id of ['ls', 'rs']) {
      const extract = (svg) =>
        svg.match(new RegExp('data-input="' + id + '"[^>]*data-pressed[^>]*>(.*?)</g>'))?.[1]
      const details = extract(face).match(/<path d="([^"]+)" stroke-width="1.45" stroke="currentColor"/)
      assert.equal(details[1].split('M').length - 1, 5)
      assert.doesNotMatch(extract(draw(90)) ?? '', /stroke="currentColor"/)
    }
  }
})

test('trigger and bumper text uses both projected axes and follows the lever hinge', async () => {
  await import('../packages/core/dist/meshes.js')
  const { frame } = await import('../packages/core/dist/shoulders.js')
  for (const rotatable of [false, true])
    for (const side of ['lt', 'rt']) {
      const matrix = (controller, view, travel, id = side) => {
        const svg = renderSvg([{ label: 'Fire', gamepad: { button: side } }], {
          controller,
          rotatable,
          device: 'gamepad',
          labels: false,
          triggers: {
            ...triggerPresets[view],
            display: 'only',
            focus: side,
            travel: { [side]: travel },
          },
        })
        const text = svg.split('data-input="' + id + '"')[1].split('</g>')[0]
        const m = text.match(/<text [^>]*transform="matrix\(([^)]+)\)"/)
        assert.ok(m, [controller, view, id, travel, rotatable].join(' '))
        return m[1].split(' ').map(Number)
      }
      for (const view of ['flat', 'quarter', 'iso']) {
        const { project } = frame(side, triggerPresets[view])
        const [a, b] = project([1, 0, 0])
        const [c, d] = project([0, 0, 1])
        const top = [a, b, c, d].map((v) => +v.toFixed(5) || 0)
        const bumper = matrix('joy-con-2', view, 0, side[0] + 'b')
        assert.deepEqual(bumper.slice(0, 4), top)
        const idle = matrix('joy-con-2', view, 0)
        assert.deepEqual(idle.slice(0, 2), top.slice(0, 2))
        if (view !== 'iso') assert.deepEqual(idle.slice(0, 4), top)
        assert.deepEqual(matrix('joy-con-2', view, 1).slice(0, 4), idle.slice(0, 4))
        const moved = matrix('xbox', view, 1)
        assert.deepEqual(moved.slice(0, 2), top.slice(0, 2))
        assert.notDeepEqual(moved.slice(2, 4), idle.slice(2, 4))
        assert(moved[0] * moved[3] - moved[1] * moved[2] > 0)
      }
    }
})
