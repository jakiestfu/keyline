import { test } from 'node:test'
import assert from 'node:assert/strict'
import Ajv from 'ajv'
import { transformSync } from 'esbuild'
import schema from '../packages/core/bindings.schema.json' with { type: 'json' }
import '../packages/core/dist/meshes.js'
import {
  Controls,
  buttons,
  extraButtons,
  describeControls,
  renderSvg,
  renderViewer,
  resolveBindings,
} from '../packages/core/dist/index.js'
import { examples, exampleConfig } from '../apps/site/src/examples/catalog.ts'
import { cliExample, derive, fromLink, shareLink } from '../apps/site/src/playground.ts'

const validate = new Ajv().compile(schema)
test('schema and Controls enforce a single keyboard input and a valid controller input', () => {
  assert.deepEqual(schema.definitions.gamepad.properties.button.enum, [...buttons, ...extraButtons])
  for (const input of [
    { key: 'e' },
    { code: 'KeyE' },
    { keys: ['a', 'b'] },
    { codes: ['KeyQ'] },
    { gamepad: { stick: 'left' } },
    { anyOf: [{ key: 'a' }, { code: 'Space' }], gamepad: { button: 'south' } },
    { chord: ['KeyR', 'ShiftLeft'] },
  ]) {
    const data = [{ label: 'Use', group: 'Tools', sublabel: 'Hold', ...input }]
    assert(validate(data))
    assert(validate({ controls: data, options: { mode: 'full' } }))
    assert.deepEqual(new Controls(data).bindings, data)
  }
  for (const input of [
    {},
    { key: ' ' },
    { key: 'a', code: 'KeyA' },
    { codes: [] },
    { anyOf: [{ key: 'a', code: 'KeyA' }] },
    { key: 'e', gamepad: { button: 'south', stick: 'left' } },
    { key: 'e', code: 'KeyE', gamepad: { button: 'south' } },
    { gamepad: { button: 'A' } },
    { group: 5, key: 'w' },
    { sublabel: '', key: 'e' },
  ]) {
    const data = [{ label: 'Use', ...input }]
    assert(!validate(data))
    assert.throws(() => new Controls(data))
  }
  assert(!validate([{ label: 'Jump', key: 'z', sublable: 'Typo' }]))
  assert(!validate({ controls: [], options: {} }))
  assert(!validate({ controls: [{ label: 'Jump', code: 'Space' }], options: { mode: 'close' } }))
})

test('shared callouts, secondary text and independent action IDs survive each view', () => {
  const bindings = [
    {
      id: 'use',
      label: 'Use',
      sublabel: 'Hold & aim',
      group: 'Gear <1>',
      key: 'e',
      gamepad: { button: 'up' },
    },
    { id: 'drop', label: 'Drop', group: 'Gear <1>', key: 'q', gamepad: { button: 'left' } },
  ]
  for (const options of [
    {},
    { mode: 'full' },
    { device: 'gamepad', controller: 'switch-2' },
    { rotation: { yaw: 10, pitch: -15 } },
  ]) {
    const svg = renderSvg(bindings, options)
    assert.equal(svg.match(/>Gear &lt;1&gt;<\/text>/g)?.length, 1)
    assert.match(svg, /Use \(Hold &amp; aim\)/)
    assert.match(svg, / · Drop/)
    const d = describeControls(bindings, options)
    assert.deepEqual(
      d.actions.map((a) => a.id),
      ['use', 'drop'],
    )
    assert.match(d.alt, /Gear <1> · Use \(Hold & aim\)/)
    assert.match(
      renderViewer(bindings, { ...options, accessibility: { text: true } }),
      /<b>Gear &lt;1&gt; · Use \(Hold &amp; aim\)<\/b>/,
    )
  }
  const single = renderSvg(bindings, { mode: 'single', action: 'use' })
  assert.match(single, />Hold &amp; aim<\/text>/)
  assert.doesNotMatch(single, /Drop/)
  const pair = renderSvg(
    [
      { label: 'Brake', gamepad: { button: 'lt' }, sublabel: 'Hold' },
      { label: 'Shift', gamepad: { button: 'lb' } },
    ],
    { device: 'gamepad' },
  )
  assert.match(pair, />Hold<\/text>/)
  assert.match(pair, /LB · Shift/)
  assert.doesNotMatch(renderSvg(bindings, { labels: false }), />Gear &lt;/)
})

test('all examples resolve on every offered device, emit valid code, and round-trip to the editor', () => {
  for (const example of examples)
    for (const device of Object.keys(example.devices)) {
      const config = exampleConfig(example, device)
      const { bindings } = config
      const name = example.id + ' ' + device
      const { options } = derive(config)
      const { groups } = resolveBindings(bindings, { ...options, mode: 'full', action: undefined })
      assert.equal(groups.length, bindings.length, name)
      assert(
        groups.every((g) => g.keys.length && !g.missing.length),
        name,
      )
      assert(validate(bindings), name)
      for (const lang of ['js', 'react']) {
        const { code } = derive({ ...config, lang })
        transformSync(code, { loader: lang === 'js' ? 'js' : 'jsx' })
      }
      const data = JSON.parse(cliExample(bindings, options).split('\n').slice(1, -1).join('\n'))
      assert(validate(data), name)
      assert.equal(renderSvg(data.controls, data.options), renderSvg(bindings, options), name)
      const link = shareLink(config, 'https://example.org/editor/')
      assert.deepEqual(fromLink(new URL(link).hash), config, name)
      for (const mode of ['full', 'fitted', 'single']) {
        const result = renderSvg(bindings, derive({ ...config, mode }).options)
        assert.doesNotMatch(result, /NaN|undefined|Infinity/, name)
      }
    }
})
