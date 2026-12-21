import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import {
  Controls,
  boards,
  pads,
  family,
  triggerPresets,
  padSize,
  describeControls,
  renderSvg,
  resolveBindings,
} from '../packages/core/dist/index.js'
import { resolve } from '../packages/core/dist/model.js'
import { defineKeyboard, defineGamepad, registerDevice } from '../packages/core/dist/devices/registry.js'

test('Controls own an immutable copy of every supported binding field', () => {
  const data = [
    { label: 'Use', anyOf: [{ key: 'e' }, { code: 'Enter' }], gamepad: { button: 'south' } },
    { label: 'Exit', chord: ['AltLeft', 'KeyQ'] },
  ]
  const expected = structuredClone(data)
  const controls = new Controls(data)
  data[0].anyOf[0].key = 'X'
  data[0].gamepad.button = 'east'
  data[1].chord.pop()
  data.length = 0
  assert.deepEqual(controls.bindings, expected)
  assert.throws(() => {
    controls.bindings[0].anyOf[1].code = 'KeyT'
  }, TypeError)
  assert.throws(() => {
    controls.bindings[1].chord.pop()
  }, TypeError)
  assert.throws(() => {
    controls.bindings = []
  }, TypeError)
  for (const fields of [
    { key: ' ' },
    { key: 'q', code: 'KeyQ' },
    { codes: [null] },
    { anyOf: [{}] },
    { keys: Array(2) },
    { gamepad: { stick: 'middle' } },
  ])
    assert.throws(() => new Controls([{ label: 'Use', ...fields }]))
})

test('package subpaths resolve via Node ESM, including every built-in descriptor', () => {
  const { name, exports } = JSON.parse(readFileSync('package.json'))
  const ids = [...Object.keys(boards), ...Object.keys(pads)]
  for (const id of [...ids, ...Object.keys(triggerPresets)])
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  for (const id of ids) assert.ok(exports['./devices/' + id])
  for (const entry of Object.values(exports))
    assert.ok(readFileSync(typeof entry === 'string' ? entry : entry.types).length > 0)
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import assert from 'node:assert/strict'
    import * as core from '${name}'
    import { renderSvg } from '${name}/svg'
    import { describeControls } from '${name}/accessibility'
    import { createInputState } from '${name}/input'
    import {Keyline,identifyGamepad,detect,detectAll,on} from '${name}/detection'
    import { Controls, resolveBindings } from '${name}/bindings'
    import { registerDevice } from '${name}/devices'
    assert.equal(typeof registerDevice,'function')
    for(const [name,fn] of Object.entries({Controls,renderSvg,describeControls,createInputState,resolveBindings,Keyline,identifyGamepad,detect,detectAll,on})) assert.equal(core[name],fn)
    for(const id of ${JSON.stringify(ids)}){
      const spec=(await import('${name}/devices/'+id)).default
      assert.equal(spec.id,id)
      assert.equal(spec.name,(spec.kind==='keyboard'?core.boards:core.pads)[id])
    }
  `,
    ],
    { cwd: 'packages/core' },
  )
})

function verifyDevice(options) {
  const sample = [{ key: 'e', label: 'Equip', gamepad: { button: 'south' } }]
  const semantic = resolveBindings(sample, options)
  assert.equal(semantic.profile, options.controller ?? options.layout)
  const rendered = resolve(sample, options)
  const legends = (keys) => Object.fromEntries(keys.map((k) => [k.id, k.legend]))
  assert.deepEqual(legends(semantic.keys), legends(rendered.keys))
  assert.equal(new Set(semantic.keys.map((k) => k.id)).size, semantic.keys.length)
  assert.equal(rendered.keys.length, semantic.keys.length)
  assert.ok(
    rendered.keys.every((k) => [k.x, k.y, k.w, k.h].every(Number.isFinite) && k.w > 0 && k.h > 0),
  )
  const bindings = semantic.keys.map(({ id }) =>
    options.device === 'gamepad' ? { gamepad: { button: id }, label: id } : { code: id, label: id },
  )
  const { actions } = describeControls(bindings, options)
  assert.equal(actions.length, bindings.length)
  for (const a of actions) {
    assert.equal(a.available, true, a.label)
    assert.equal(a.inputs[0].id, a.label)
    assert.ok(a.instruction.trim())
  }
}

test('every device has identical semantic and graphical input inventories', () => {
  for (const layout of Object.keys(boards)) verifyDevice({ layout, language: 'fr' })
  for (const controller of Object.keys(pads)) verifyDevice({ controller, device: 'gamepad' })
  const result = resolveBindings([{ key: 'e', label: 'Equip' }])
  assert.throws(() => {
    result.groups[0].keys[0].legend = 'X'
  }, TypeError)
  assert.equal(resolveBindings([{ key: 'e', label: 'Equip' }]).groups[0].keys[0].legend, 'E')
})

test('a custom keyboard supports rows, local overrides, missing keys and disposal', () => {
  const rows = [
    ['KeyE', ['Enter', 1, 2]],
    ['Space', ['', 1]],
  ]
  const keyboard = defineKeyboard({
    id: 'example',
    name: 'Macro pad',
    rows,
    legends: { KeyE: '&' },
    names: { KeyE: 'Equip key' },
  })
  rows[0][0] = 'KeyK'
  const dispose = registerDevice(keyboard)
  const opts = { layout: keyboard.id }
  const actions = [{ label: 'Equip', anyOf: [{ key: '&' }, { code: 'KeyQ' }] }]
  try {
    verifyDevice(opts)
    assert.equal(boards.example, 'Macro pad')
    assert.throws(() => registerDevice(keyboard), /Duplicate/)
    const result = describeControls(actions, opts).actions[0]
    assert.equal(result.available, true)
    assert.equal(result.inputs[0].name, 'Equip key')
    assert.equal(result.inputs[1].available, false)
    assert.match(renderSvg(actions, opts), /&amp;/)
    assert.match(renderSvg(actions, { ...opts, rotation: { yaw: 25, pitch: 20 } }), /<svg/)
    assert.equal(resolve(actions, opts).keys.find((k) => k.id === 'Enter').h, 104)
  } finally {
    dispose()
  }
  assert.throws(() => renderSvg(actions, opts), /Unknown device/)
  const remove = registerDevice(keyboard)
  dispose()
  assert.equal(boards.example, 'Macro pad')
  remove()
  assert.equal(boards.example, undefined)
})

test('custom gamepads use the same profile for detection, front, orbit, shoulders and text', () => {
  const options = { device: 'gamepad', controller: 'custom' }
  const source = [
    { label: 'Run', gamepad: { button: 'rt' } },
    { label: 'Use', gamepad: { button: 'south' } },
  ]
  const spec = {
    id: 'custom',
    name: 'Example',
    match: /example pad/i,
    size: [155, 95],
    style: 'xbox',
    geometry: {
      leftStick: [180, 207],
      outline: [
        [100, 20],
        [500, 20],
        [600, 390],
        [0, 390],
      ],
    },
    names: { south: 'Activate' },
    legends: { south: '<A>', rt: 'R&' },
  }
  const pad = defineGamepad(spec)
  spec.geometry.leftStick[0] = 120
  const dispose = registerDevice(pad)
  const trigger = { ...options, mode: 'single', action: '0' }
  try {
    assert.equal(family('Example Pad'), pad.id)
    assert.equal(padSize.custom[0], 155)
    assert.equal(pad.geometry.leftStick[0], 180)
    verifyDevice(options)
    assert.equal(describeControls(source, options).actions[1].instruction, 'Activate')
    assert.match(renderSvg(source, trigger), /R&amp;/)
    for (const extra of [
      { mode: 'full' },
      {},
      { rotation: { yaw: -31, pitch: 16 } },
      { triggers: { view: 'quarter', travel: { rt: 0.4 } } },
    ]) {
      const svg = renderSvg(source, { ...options, ...extra })
      assert.match(svg, /<svg/)
      assert.doesNotMatch(svg, /NaN|Infinity|undefined|<A>/)
    }
  } finally {
    dispose()
  }
  assert.equal(family('Example Pad'), 'standard')
  assert.equal(padSize.custom, undefined)
  const remove = registerDevice(defineGamepad({ id: 'custom', name: 'Replacement' }))
  try {
    assert.doesNotMatch(renderSvg(source, trigger), /R&amp;/)
  } finally {
    remove()
  }
})

test('invalid or conflicting device definitions fail before changing the catalog', () => {
  const base = { id: 'test', name: 'Test' }
  for (const id of ['auto', 'a" b', '__proto__', 'constructor'])
    assert.throws(() => defineGamepad({ ...base, id }))
  for (const rows of [
    [],
    [[['KeyA', 0.05, 0.05]]],
    [['KeyA', 'KeyA']],
    [['A"']],
    [['A', ['B', 0]]],
    [[['Enter', 1, 2]], ['KeyA']],
  ])
    assert.throws(() => defineKeyboard({ ...base, rows }))
  for (const fields of [
    { match: /pad/g },
    { legends: { ls: 'L' } },
    { legends: { c: 'C' } },
    { geometry: { face: [-1, 44] } },
    { size: [1, 1800] },
    { size: [12, Infinity] },
    {
      geometry: {
        outline: [
          [3, 5],
          [2, 4],
          [1, 3],
        ],
      },
    },
  ])
    assert.throws(() => defineGamepad({ ...base, ...fields }))
  assert.throws(() => registerDevice({ ...base, kind: 'gamepad' }))
  assert.throws(() => registerDevice(defineGamepad({ ...base, id: 'ansi' })), /Duplicate/)
  assert.equal(pads.test, undefined)
})
