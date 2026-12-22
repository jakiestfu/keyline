import test from 'node:test'
import { transformSync } from 'esbuild'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { Viewer } from 'keyline-ui/react'
import { renderSvg, renderViewer, Controls } from 'keyline-ui'
import { propose } from '../packages/core/dist/bindings/rebind.js'
import { derive, initial } from '../apps/site/src/playground.ts'

const source = [
  { id: 'first', label: 'Use', key: 'e', gamepad: { button: 'south' } },
  { id: 'other', label: 'Use', key: 'e', gamepad: { button: 'rt' } },
]
test('only opted-in embedded labels become buttons, including grouped and shared labels', () => {
  const options = { rebind: true }
  const pad = { device: 'gamepad', controller: 'xbox' }
  assert.equal(renderSvg(source, options), renderSvg(source))
  assert.doesNotMatch(renderViewer(source), /data-rebind/)
  assert.doesNotMatch(
    renderViewer(source, { ...options, accessibility: { decorative: true } }),
    /data-rebind/,
  )
  assert.doesNotMatch(renderViewer(source, { ...options, labels: false }), /data-rebind/)
  for (const controls of [source, source.map((a) => ({ ...a, group: 'Tools' }))]) {
    for (const view of [
      {},
      { mode: 'list', direction: 'rtl' },
      { labelLayout: 'columns' },
      pad,
      { rotatable: true },
    ]) {
      const html = renderViewer(controls, { ...options, ...view })
      for (const id of ['first', 'other']) assert.match(html, new RegExp('data-rebind="' + id + '"'))
      assert.equal(html.match(/role="button"/g).length, 2)
    }
  }
  for (const view of [{}, pad]) {
    const html = renderViewer(source, { ...options, ...view, mode: 'single', action: 'other' })
    assert.match(html, /data-rebind="other"/)
    assert.doesNotMatch(html, /data-rebind="first"/)
  }
  const html = renderToString(
    createElement(Viewer, { controls: [{ id: '" <&', label: 'ABC', key: 'a' }], rebind: true }),
  )
  assert.match(html, /data-rebind="&quot; &lt;&amp;"/)
  assert.match(html, /aria-label="Rebind ABC,/)
  const text = renderViewer(source, { rebind: true, accessibility: { text: true } })
  assert.equal(text.match(/<button [^>]*data-rebind=/g).length, 2)
  assert.doesNotMatch(text.split('</svg>').at(0), /tabindex="0"/)
})
test('a host can accept a proposal, preserving metadata and the other device', () => {
  const original = new Controls([
    {
      label: 'Test',
      group: 'Actions',
      sublabel: 'Hold',
      chord: ['KeyA', 'KeyB'],
      gamepad: { button: 'east' },
    },
    source[0],
  ])
  const changed = propose(
    original,
    {},
    { id: '0', label: 'Test' },
    { device: 'keyboard', code: 'KeyJ' },
  ).bindings
  assert.deepEqual(changed[0], {
    label: 'Test',
    group: 'Actions',
    sublabel: 'Hold',
    code: 'KeyJ',
    gamepad: { button: 'east' },
  })
  assert.deepEqual(original.bindings[0].chord, ['KeyA', 'KeyB'])
  assert.deepEqual(original.bindings[1], changed[1])
  const pad = propose(
    changed,
    {},
    { id: '0', label: 'Test' },
    { device: 'gamepad', gamepad: { stick: 'right' } },
  ).bindings
  assert.deepEqual(pad[0], { ...changed[0], gamepad: { stick: 'right' } })
  for (const lang of ['js', 'react']) {
    const { code } = derive({ ...initial, lang, rebind: true })
    assert.match(code, /rebind/)
    assert.match(code, /onRebind/)
    assert.match(code, /request\.bindings/)
    transformSync(code, { loader: 'jsx' })
  }
})
test('replacement preserves alternatives and other devices, keeps IDs stable and skips chords', () => {
  const source = new Controls([
    { label: 'Only', key: 'p' },
    { label: 'Both', code: 'KeyP', gamepad: { button: 'west' } },
    { label: 'Other', anyOf: [{ key: 'p' }, { code: 'F1' }] },
    { label: 'Group', codes: ['KeyP', 'KeyS'] },
    { label: 'Chord', chord: ['ControlLeft', 'KeyP'] },
    { label: 'Target', key: 'q' },
  ])
  const target = { id: '5', label: 'Target' }
  const input = { device: 'keyboard', code: 'KeyP' }
  const options = { mode: 'single', action: '5', rebind: { conflict: 'replace' } }
  const request = propose(source, options, target, input)
  assert.deepEqual(
    request.conflicts.map((c) => c.id),
    ['0', '1', '2', '3'],
  )
  assert.deepEqual(request.bindings, [
    { id: '1', label: 'Both', gamepad: { button: 'west' } },
    { id: '2', label: 'Other', anyOf: [{ code: 'F1' }] },
    { id: '3', label: 'Group', codes: ['KeyS'] },
    { id: '4', label: 'Chord', chord: ['ControlLeft', 'KeyP'] },
    { id: '5', label: 'Target', code: 'KeyP' },
  ])
  assert.ok(Object.isFrozen(request.bindings))
  assert.equal(source.bindings.length, 6)
  assert.match(renderViewer(request.bindings, options), /Target/)
})
test('gamepad conflicts distinguish clicks from motion even when the viewer shows a keyboard', () => {
  const bindings = [
    { label: 'Sprint', gamepad: { button: 'ls' } },
    { label: 'Move', key: 'm', gamepad: { stick: 'left' } },
    { label: 'Aim', key: 'a' },
  ]
  const request = propose(
    bindings,
    { rebind: { conflict: 'replace' } },
    { id: '2', label: 'Aim' },
    { device: 'gamepad', gamepad: { stick: 'left' } },
  )
  assert.deepEqual(request.conflicts, [{ id: '1', label: 'Move' }])
  assert.deepEqual(request.bindings, [
    bindings[0],
    { label: 'Move', key: 'm' },
    { label: 'Aim', key: 'a', gamepad: { stick: 'left' } },
  ])
})
