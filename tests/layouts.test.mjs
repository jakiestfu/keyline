import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { controlMenu, renderSvg, describeControls, groupActions } from '../packages/core/dist/index.js'
import { ControlsProvider, Prompt, useControls, Viewer } from '../packages/react/dist/index.js'
import { examples, exampleConfig } from '../apps/site/src/examples/catalog.ts'
import { derive } from '../apps/site/src/playground.ts'
import { spread } from '../packages/core/dist/layout/callouts.js'

const controls = [
  { id: 'jump', label: 'Jump', key: 'z', gamepad: { button: 'south' }, group: 'Movement' },
  { id: 'attack', label: 'Attack', sublabel: 'Hold to charge', key: 'x', gamepad: { button: 'west' } },
  {
    id: 'dash',
    label: 'Dash',
    chord: ['ShiftLeft', 'KeyX'],
    gamepad: { button: 'rt' },
    group: 'Movement',
  },
  { id: 'map', label: 'Map', anyOf: [{ key: 'm' }, { code: 'Tab' }], gamepad: { button: 'lb' } },
]
const pad = { device: 'gamepad', controller: 'xbox' }

test('the layout solver separates local overlaps without moving distant labels', () => {
  assert.deepEqual(
    spread(
      [0, 4, 5, 100].map((center) => ({ center, width: 8 })),
      2,
    ),
    [-7, 3, 13, 100],
  )
})

test('headless sections preserve names, ids, gestures and alternatives across input devices', () => {
  const menu = controlMenu(controls)
  assert.deepEqual(menu.sections, groupActions(describeControls(controls).actions))
  assert.deepEqual(
    menu.sections.map((s) => [s.name, s.actions.map((a) => a.id)]),
    [
      ['Movement', ['jump', 'dash']],
      [undefined, ['attack', 'map']],
    ],
  )
  assert.equal(menu.sections[0].actions[1].kind, 'chord')
  assert.equal(menu.sections[1].actions[1].kind, 'any-of')
  const { columns } = controlMenu(controls, pad)
  assert.equal(columns.left[0].actions[0].id, 'map')
  assert.deepEqual(
    columns.right[0].actions.map((a) => a.id),
    ['jump', 'dash'],
  )
  const svg = renderSvg(controls, { ...pad, labelLayout: 'columns' })
  assert.match(svg, />Movement</)
  assert.doesNotMatch(svg, /data-shoulder/)
  assert.match(svg, /data-input="rt"[^>]*data-kind="badge"/)
})

test('list is device-free, respects RTL, escapes headings and keeps key order', () => {
  const list = [{ ...controls[2], group: '<keys>' }, controls[3]]
  const options = { mode: 'list', direction: 'rtl', rotatable: true, pressed: ['ShiftLeft'] }
  const svg = renderSvg(list, options)
  assert.match(svg, /direction="rtl"/)
  assert.match(svg, />&lt;keys&gt;</)
  assert.match(svg, /data-input="ShiftLeft"[^>]*data-pressed.*>\+<.*data-input="KeyX"/)
  assert.match(svg, />or</)
  assert.doesNotMatch(svg, /data-yaw|data-shoulder|<keys>/)
  assert.equal(svg.match(/<svg/g).length, 1)
  const missing = renderSvg([{ code: 'Numpad1', label: 'Look' }], { ...options, layout: '60' })
  assert.match(missing, /unavailable/)
  assert.match(missing, /stroke-dasharray/)
})

test('React custom menus, inline prompts and inherited viewers work with no DOM', () => {
  function Menu() {
    return useControls().sections.map(({ name, actions }, i) =>
      h(
        'section',
        { key: i },
        name && h('h2', null, name),
        h(
          'ul',
          null,
          actions.map((a) => h('li', { key: a.id }, a.label, h(Prompt, { action: a.id }))),
        ),
      ),
    )
  }
  const svg = renderSvg(controls, { ...pad, mode: 'list' })
  const html = renderToStaticMarkup(
    h(
      ControlsProvider,
      { controls, ...pad },
      h(Menu),
      h(Viewer, { mode: 'list' }),
      h(Prompt, { action: 'unknown' }),
    ),
  )
  assert.match(html, /<h2>Movement<\/h2>/)
  assert.match(html, /<li>Dash<span[^>]*><svg[^>]*aria-label="Squeeze right trigger \(RT\)"/)
  assert.equal(html.match(/<li>/g).length, 4)
  assert(html.includes(svg))
  assert.throws(() => renderToStaticMarkup(h(Viewer)), /ControlsProvider/)
})

test('all catalog bindings appear in menus, columns and spatial diagrams', () => {
  for (const example of examples)
    for (const device of Object.keys(example.devices)) {
      const config = { ...exampleConfig(example, device), mode: 'full', labels: true }
      const { bindings } = config
      const { options } = derive(config)
      const { columns, description } = controlMenu(bindings, options)
      const ids = Object.values(columns).flatMap((side) =>
        side.flatMap((s) => s.actions.map((a) => a.id)),
      )
      assert.deepEqual(ids.sort(), description.actions.map((a) => a.id).sort())
      for (const labelLayout of ['columns', 'spatial']) {
        const svg = renderSvg(bindings, { ...options, labelLayout })
        const content = svg.slice(svg.indexOf('<g aria-hidden'))
        for (const action of description.actions) {
          assert(
            content.includes(action.label),
            example.id + ' ' + device + ' ' + labelLayout + ' ' + action.label,
          )
          if (action.sublabel) assert(content.includes(action.sublabel))
        }
        assert.doesNotMatch(content, /NaN|Infinity|undefined|data-shoulder/)
      }
    }
})
