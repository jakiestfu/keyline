import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToString } from 'react-dom/server'
import { createElement } from 'react'
import { Viewer } from '../packages/react/dist/index.js'
import {
  describeControls,
  renderSvg,
  renderViewer,
  boards,
  pads,
  buttons,
  triggerPresets,
} from '../packages/core/dist/index.js'

const play = [
  { id: 'move', label: 'Move', gamepad: { stick: 'left' } },
  { id: 'sprint', label: 'Sprint', gamepad: { button: 'ls' } },
  { id: 'jump', label: 'Jump', gamepad: { button: 'south' } },
  { id: 'fire', label: 'Fire', gamepad: { button: 'rt' } },
  { id: 'select', label: 'Select', gamepad: { button: 'up' } },
]
const pad = { device: 'gamepad', controller: 'dualsense' }
const keys = [
  { label: 'Slot', code: 'Digit2' },
  { label: 'Map', code: 'Numpad2' },
  { label: 'Left', code: 'ShiftLeft' },
  { label: 'Right', code: 'ShiftRight' },
]

test('Physical controls stay distinct, including missing keys and remapped characters', () => {
  for (const layout of Object.keys(boards)) {
    const { actions } = describeControls(keys, { layout })
    assert.equal(new Set(actions.map((a) => a.instruction)).size, 4)
    assert.match(actions[1].instruction, /Keypad 2/)
    assert.equal(actions[1].available, !actions[1].instruction.includes('unavailable'))
  }
  const opts = { layout: 'macbook', language: 'de', labels: false }
  const source = [
    { label: 'Type', key: 'y' },
    { label: 'Save', chord: ['MetaLeft', 'ShiftRight', 'KeyY'] },
  ]
  const d = describeControls(source, opts)
  assert.equal(d.actions[0].inputs[0].id, 'KeyZ')
  assert.equal(d.actions[1].instruction, 'Left Command, Right Shift, Z together')
  assert(renderSvg(source, opts).includes('aria-label="' + d.alt + '"'))
  assert.match(describeControls(keys, { layout: '60' }).alt, /Keypad 2 \(unavailable/)
  assert.equal(describeControls(keys, { layout: 'ansi' }).actions[1].available, true)
})
test('Chords require every input, alternatives permit a missing key and groups retain their kind', () => {
  const d = describeControls(
    [
      { label: 'Chord', chord: ['KeyW', 'Numpad2'] },
      { label: 'Or', anyOf: [{ key: 'w' }, { code: 'Numpad2' }] },
      { label: 'Group', keys: ['w', 's'] },
    ],
    { layout: '60' },
  )
  assert.deepEqual(
    d.actions.map((a) => [a.available, a.kind]),
    [
      [false, 'chord'],
      [true, 'any-of'],
      [true, 'group'],
    ],
  )
  assert.match(d.actions[1].instruction, /W or Keypad 2/)
})
test('All pads distinguish clicks, movements, D-pad and platform-specific buttons', () => {
  for (const controller of Object.keys(pads)) {
    const { actions } = describeControls(play, { ...pad, controller })
    assert.equal(actions[0].inputs[0].gesture, 'move')
    assert.equal(actions[1].inputs[0].gesture, 'button')
    assert.match(actions[0].instruction, /Tilt left stick/)
    assert.match(actions[1].instruction, /Press left stick/)
    assert.equal(actions[4].instruction, 'D-pad up')
    const all = describeControls(
      buttons.map((button) => ({ label: button, gamepad: { button } })),
      { ...pad, controller },
    )
    assert.equal(new Set(all.actions.map((a) => a.instruction)).size, buttons.length)
  }
  assert.match(describeControls(play, pad).alt, /Cross button/)
  assert.match(describeControls(play, { ...pad, controller: 'switch-2' }).alt, /Jump — B button/)
  const side = (joyCon) =>
    describeControls(play, { ...pad, controller: 'joy-con-2', joyCon }).actions.map((a) => a.id)
  assert.deepEqual(side('left'), ['move', 'sprint', 'select'])
  assert.deepEqual(side('right'), ['jump', 'fire'])
})
test('Description follows the same shoulder, action and trigger pressure as the diagram', () => {
  for (const preset of Object.values(triggerPresets)) {
    const opts = { ...pad, triggers: { ...preset, display: 'only', focus: 'rt', travel: { rt: 0.63 } } }
    const { actions, alt } = describeControls(play, opts)
    assert.equal(actions.length, preset.view === 'front' ? 5 : 1)
    assert.match(alt, /R2.*63%/)
    assert(renderSvg(play, opts).includes('aria-label="' + alt + '"'))
  }
  assert.equal(
    describeControls(play, { ...pad, mode: 'single', action: 'jump' }).alt,
    'Jump — Cross button',
  )
})
test('SVG, companion and React SSR escape localized text and agree on a single alternative', () => {
  const controls = [
    { label: '</b><script>alert(1)</script>', anyOf: [{ code: 'KeyA' }, { code: 'Enter' }] },
  ]
  const opts = {
    accessibility: {
      messages: { or: 'ou', try: '<try>' },
      names: { Enter: 'Entrée', KeyA: '<a>' },
      tester: true,
    },
  }
  const svg = renderSvg(controls, opts),
    html = renderViewer(controls, opts)
  assert.match(svg, /&lt;a&gt; ou Entrée/)
  assert.match(html, /aria-hidden="true"/)
  assert.match(html, /&lt;try&gt;/)
  assert.doesNotMatch(html, /<script>|<try>/)
  assert.equal(renderToString(createElement(Viewer, { controls, ...opts })), '<div>' + html + '</div>')
  const hidden = renderViewer(play, {
    ...pad,
    rotatable: true,
    accessibility: { decorative: true, text: true, tester: true },
  })
  assert.doesNotMatch(hidden, /aria-label=|<button|<ul|tabindex/)
})
test('Contrast and scaling retain binding information', () => {
  const opts = { highContrast: true, strokeWidth: 2, labelScale: 1.5 }
  const svg = renderSvg(keys, opts)
  assert.doesNotMatch(svg, /<mask |data-opacity="0.38"/)
  assert.match(svg, /stroke-width="2.6"/)
  assert.doesNotMatch(renderSvg(play, { ...pad, ...opts }), /<radialGradient/)
  assert.deepEqual(describeControls(keys, opts), describeControls(keys))
})
