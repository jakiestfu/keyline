import test from 'node:test'
import assert from 'node:assert/strict'
import keymap from './keymap.json' with { type: 'json' }
import {
  changeConfig,
  closeup,
  derive,
  fromLink,
  history,
  initial,
  readKeymap,
  shareLink,
  step,
} from '../apps/site/src/playground.ts'
import { describeControls, renderSvg } from '../packages/core/dist/index.js'

test('imported keymaps survive editor changes, history, code generation and shared links', () => {
  const loaded = step(history(), readKeymap(JSON.stringify(keymap)))
  const view = derive(loaded.current)
  assert.equal(
    renderSvg(keymap.controls, keymap.options),
    renderSvg(loaded.current.bindings, view.options),
  )
  assert.deepEqual(JSON.parse(view.json), keymap.controls)
  assert.deepEqual(JSON.parse(view.document).options.keycaps, keymap.options.keycaps)
  assert.deepEqual(step(loaded, 'undo').current, initial)
  const edited = step(loaded, { labels: true })
  const url = shareLink(edited.current, 'https://example.org/editor/')
  const restored = fromLink(new URL(url).hash)
  assert(restored)
  const updated = derive(restored)
  assert.equal(JSON.parse(updated.document).options.labels, true)
  assert.deepEqual(updated.options.keycapStyles, keymap.options.keycapStyles)
  assert.deepEqual(derive(step(edited, 'undo').current).options, view.options)
  for (const lang of ['js', 'react']) assert(derive({ ...restored, lang }).code.includes('Hop'))
  assert.deepEqual(
    derive(step(history(), readKeymap(updated.document)).current).options,
    updated.options,
  )
})

test('invalid styles, colors and viewer props are rejected in pasted documents and links', () => {
  for (const extra of [
    { keycaps: { KeyW: { style: 'missing' } } },
    { keycaps: { Numpad1: { fill: 'url(#unsafe)' } } },
    { keycapStyles: { move: { caption: 'Fwd' } } },
    { legends: { KeyE: [] } },
    { paper: 'red;}' },
    { dangerouslySetInnerHTML: { __html: 'invalid' } },
  ]) {
    assert.throws(() => readKeymap(JSON.stringify({ controls: initial.bindings, options: extra })))
    const url = shareLink({ ...initial, extra }, 'https://example.org/editor/')
    assert.equal(fromLink(new URL(url).hash), undefined)
  }
  assert.throws(() => readKeymap('{"controls":[],"options":null}'))
  assert.deepEqual(readKeymap(JSON.stringify(keymap.controls)), { bindings: keymap.controls })
})

test('Each example link restores the same settings, image and text alternative', () => {
  const base = 'https://example.org/keyline/editor/?controller=xbox#old'
  const examples = [
    initial,
    {
      ...initial,
      bindings: [{ id: 'equip', label: 'Équip ✦ / #?&', key: 'e' }],
      mode: 'single',
      dark: true,
      contrast: false,
      bigger: true,
      lang: 'react',
      tester: true,
    },
    {
      ...initial,
      device: 'dualsense',
      triggers: closeup({ tilt: 50, travel: { rt: 0.62 } }),
      text: true,
      speak: true,
    },
    {
      ...initial,
      device: 'joy-con-2',
      rotatable: true,
      rotation: { yaw: 30, pitch: -15 },
      joyCon: 'right',
    },
    { ...initial, device: 'auto' },
  ]
  for (const config of examples) {
    const url = new URL(shareLink(config, base))
    assert.equal(url.pathname, '/keyline/editor/')
    assert.equal(url.search, '')
    const copy = fromLink(url.hash)
    assert.deepEqual(copy, JSON.parse(JSON.stringify(config)))
    assert.equal(derive(copy).code, derive(config).code)
    assert.deepEqual(JSON.parse(derive(copy).json), config.bindings)
    const expected = derive(config).options
    const actual = derive(copy).options
    assert.equal(renderSvg(copy.bindings, actual), renderSvg(config.bindings, expected))
    assert.deepEqual(
      describeControls(copy.bindings, actual),
      describeControls(config.bindings, expected),
    )
  }
})

test('Malformed and unsupported links leave the editor on its defaults', () => {
  for (const hash of ['#play=%XX', '#play=null', '#play=bad', ''])
    assert.equal(fromLink(hash), undefined)
  for (const invalid of [
    { device: 'unknown' },
    { device: 'constructor' },
    { mode: 'rear' },
    { bindings: [] },
    { bindings: [{ key: 'e' }] },
    { triggers: { view: 'unsupported' } },
    { triggers: { travel: { lt: 'x' } } },
    { rotation: {} },
    { dark: 'false' },
    { lang: 'other' },
  ]) {
    assert.equal(
      fromLink('#play=' + encodeURIComponent(JSON.stringify({ ...initial, ...invalid }))),
      undefined,
    )
  }
})

test('Switching view updates related choices in one undoable edit', () => {
  const start = history({
    ...initial,
    device: 'switch-2',
    rotatable: true,
    rotation: { yaw: 15, pitch: 25 },
    triggers: { view: 'rear', tilt: 34, travel: { rt: 0.25 } },
  })
  const shoulder = step(start, { mode: 'fitted', triggers: closeup(start.current.triggers) })
  const view = derive(shoulder.current)
  assert.equal(view.shoulders, true)
  assert.equal(view.side, 'rt')
  assert.equal(view.options.rotatable, undefined)
  assert.equal(view.options.rotation, undefined)
  assert.equal(view.options.triggers.view, 'quarter')
  assert.equal(view.options.triggers.tilt, undefined)
  const single = step(shoulder, { mode: 'single' })
  assert.deepEqual(derive(single.current).options.triggers, { travel: { rt: 0.25 } })
  assert.deepEqual(step(shoulder, 'undo').current, start.current)
  assert.deepEqual(step(step(shoulder, 'undo'), 'redo').current, shoulder.current)
  assert.equal(step(step(shoulder, 'undo'), { device: 'macbook' }).future.length, 0)
  assert.equal(step(start, { device: 'switch-2' }), start)
  assert.equal(step(start, 'redo'), start)
})

test('Accessibility, action selection and Joy-Con options follow the active configuration', () => {
  const enabled = changeConfig({ ...initial, interactive: false }, { tester: true, speak: true })
  assert.equal(enabled.interactive, true)
  assert.deepEqual(derive(enabled).options.accessibility, { tester: true, announcements: 'actions' })
  assert.equal(derive(changeConfig(enabled, { interactive: false })).options.accessibility, undefined)
  const single = changeConfig({ ...initial, mode: 'single', action: 'missing' }, { rotatable: true })
  assert.equal(derive(single).options.action, '0')
  assert.deepEqual(derive(single).options.rotation, { yaw: -22, pitch: -30 })
  const pair = changeConfig(single, { device: 'joy-con-2' })
  const right = changeConfig(pair, { joyCon: 'right' })
  assert.equal(derive(right).options.mode, 'full')
  assert.equal(derive(right).options.joyCon, 'right')
  const board = changeConfig(right, { device: 'macbook' })
  assert.equal(board.joyCon, undefined)
  assert.equal(derive(board).options.rotation, undefined)
})
