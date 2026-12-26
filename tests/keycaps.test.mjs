import { test } from 'node:test'
import assert from 'node:assert/strict'
import Ajv from 'ajv'
import schema from '../packages/core/bindings.schema.json' with { type: 'json' }
import { describeControls, renderSvg } from '../packages/core/dist/index.js'

const controls = [{ code: 'KeyW', label: 'Move forward', sublabel: 'Hold' }]
const options = { mode: 'full', labels: false }
const keycaps = {
  KeyW: { style: 'move', fill: '#123', caption: 'Fwd' },
  Escape: { stroke: 'red' },
  KeyS: { caption: 'Back' },
}
const styled = {
  ...options,
  keycapStyles: { move: { fill: 'blue', stroke: 'cyan', legendColor: 'aqua', captionColor: 'white' } },
  keycaps,
}

test('the schema separates key captions from reusable colors', () => {
  const valid = new Ajv().compile(schema)
  assert(valid({ controls, options: styled }), JSON.stringify(valid.errors))
  assert(!valid({ controls, options: { keycaps: { KeyW: { caption: 4 } } } }))
  assert(!valid({ controls, options: { keycapStyles: { move: { caption: 'Fwd' } } } }))
})

test('keycap colors and captions stay on physical keys and preserve action semantics', () => {
  const plain = renderSvg(controls, options)
  const svg = renderSvg(controls, styled)
  assert.match(svg, /fill="#123" stroke="cyan" color="aqua"><g data-input="KeyW"/)
  assert.match(svg, /data-caption-color="white" color="white"><text [^>]+>Fwd</)
  assert.match(svg, /stroke="red" color="[^"]+"><g data-input="Escape" data-kind="cap"[^>]+opacity="1"/)
  assert.match(svg, />Back<\/text>/)
  assert.doesNotMatch(svg, />Move forward<|>Hold</)
  assert.deepEqual(describeControls(controls, styled), describeControls(controls, options))
  const rebound = renderSvg([{ label: 'Move forward', code: 'KeyS' }], {
    ...styled,
    language: 'fr',
    labels: true,
  })
  assert.match(
    rebound,
    /data-input="KeyW" data-kind="cap"[^>]*><g [^>]*><rect [^>]*><text [^>]*>Z<\/text>.*?>Fwd</,
  )
  assert.match(rebound, />Move forward</)
  assert.equal(renderSvg(controls, options), plain)
})

test('captions fit small faces, escape XML and follow key visibility and pressure', () => {
  const keycaps = {
    KeyW: { caption: '<&>', captionColor: 'red' },
    ArrowUp: { caption: 'A very long instruction' },
    Enter: { caption: 'Go' },
  }
  const draw = (extra) => renderSvg(controls, { ...options, keycaps, ...extra })
  assert.match(draw({ layout: 'macbook' }), /font-size="9"[^>]*>A ver…</)
  assert.match(draw({ layout: 'iso' }), />Go</)
  assert.match(draw({ mode: 'fitted' }), />&lt;&amp;&gt;</)
  const angle = { rotation: { yaw: 35, pitch: 20 } }
  assert.match(draw(angle), /data-caption-color="red" color="red"/)
  assert.match(draw({ ...angle, pressed: ['KeyW'] }), /data-caption-color="red"><text/)
  assert.doesNotMatch(draw({ rotation: { yaw: 160, pitch: 20 } }), /data-caption-color/)
  for (const extra of [{ mode: 'single' }, { mode: 'list' }, { device: 'gamepad' }])
    assert.equal(draw(extra), renderSvg(controls, { ...options, ...extra }))
})

test('keycap style lookup validates colors and ignores keys absent from the board', () => {
  const draw = (entry) => renderSvg(controls, { ...options, keycaps: { KeyW: entry } })
  assert.throws(() => draw({ style: 'missing' }), /Unknown keycap style missing for KeyW/)
  assert.throws(() => draw({ style: 'constructor' }), /Unknown keycap style/)
  for (const field of ['stroke', 'fill', 'legendColor', 'captionColor'])
    assert.throws(() => draw({ [field]: 'url(#unsafe)' }), /color/)
  assert.throws(
    () => renderSvg(controls, { ...styled, keycapStyles: { move: { legendColor: '<' } } }),
    /color/,
  )
  assert.equal(
    renderSvg(controls, { ...options, keycaps: { Unknown: { style: 'absent' } } }),
    renderSvg(controls, options),
  )
})
