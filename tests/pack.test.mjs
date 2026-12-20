import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preparePack } from '../packages/pack/dist/index.js'
import { identifyGamepad } from '../packages/core/dist/index.js'
import { layout } from '../packages/pack/dist/atlas.js'
import { plan, packConfig } from '../packages/integrate/dist/index.js'
import config from '../examples/pack.json' with { type: 'json' }
import fixtures from './engines/cases.json' with { type: 'json' }

test('shared conformance cases map to available, distinct pressed sprites and spoken labels', () => {
  const { manifest: m, sheets } = preparePack(config)
  assert.equal(m.version, 1)
  for (const { profile, control, text } of fixtures.cases) {
    const p = m.profiles.find((p) => p.id === profile)
    const equip = p.actions.find((a) => a.id === 'equip')
    const actual = equip.inputs.includes(control) ? equip : p.glyphs.find((g) => g.id === control)
    assert.equal(equip.label + ' — ' + actual.alt, text)
    assert.notEqual(actual.pressed, actual.idle)
    const f = m.frames[actual.pressed]
    assert(sheets[f.page].tiles.find((t) => t.x === f.x && t.y === f.y).svg.includes('data-pressed'))
  }
  for (const p of m.profiles) {
    assert(p.diagram >= 0 && p.alt.includes('Equip'))
    assert.equal(p.actions[0].idle, p.glyphs.find((g) => g.id === p.actions[0].inputs[0]).idle)
  }
  for (const name of ['Xbox Series X', 'XInput Controller', 'Switch 2 Pro', 'DualSense', 'Mystery']) {
    const rule = m.rules.find((r) => r.pattern && new RegExp(r.pattern, 'i').test(name))
    assert.equal(rule?.profile ?? 'standard', identifyGamepad(name).profile)
  }
  assert(m.rules.some((r) => r.profile === 'dualsense' && r.hardware.includes('054c:0ce6')))
})
test('stable action selection, grouped inputs and invalid config', () => {
  const bindings = [
    { label: 'Go', code: 'KeyE' },
    { label: 'Open door', code: 'KeyE' },
    { label: 'Undo', chord: ['ControlLeft', 'KeyZ'] },
  ]
  const pack = { profiles: ['ansi'], controls: bindings, mode: 'prompt' }
  const [p] = preparePack(pack).manifest.profiles
  assert.equal(p.actions[0].idle, p.actions[1].idle)
  assert.equal(p.actions[2].kind, 'chord')
  assert.equal(p.diagram, -1)
  const subset = preparePack({ ...pack, controls: bindings.toReversed(), actions: ['open_door'] })
  assert.deepEqual(
    subset.manifest.profiles[0].actions.map((a) => a.id),
    ['open_door'],
  )
  assert.throws(() => preparePack({ ...pack, controls: [bindings[0], bindings[0]] }), /unique/)
  assert.throws(() => preparePack({ ...pack, profiles: ['../file'] }))
  assert.throws(() => preparePack({ ...pack, profiles: ['xbox'] }), /compatible/)
  assert.throws(() => preparePack({ ...pack, scale: 0 }))
  assert.throws(() => preparePack({ ...pack, actions: ['unknown'] }))
})
test('native wizard plans preserve selected IDs and profiles', () => {
  for (const platform of ['godot', 'unity']) {
    const p = plan(
      { goal: 'prompt', timing: 'runtime', platform },
      {
        bindings: [
          { label: 'Move', key: 'w' },
          { label: 'Equip', key: 'e' },
        ],
        options: { mode: 'single', action: '1' },
        profiles: ['ansi'],
      },
    )
    const out = packConfig(p)
    assert.deepEqual(out.actions, ['equip'])
    assert.deepEqual(
      preparePack(out).manifest.profiles[0].actions.map((a) => a.id),
      out.actions,
    )
  }
})
test('oversize and multi-page atlases keep gutters and top-left frame coordinates', () => {
  const { frames, sheets } = layout(
    ['<svg viewBox="0 0 3000 4000"/>', ...Array(12).fill('<svg viewBox="0 0 390 400"/>')],
    2,
  )
  assert(sheets.length > 1)
  for (const [i, f] of frames.entries()) {
    const page = sheets[f.page]
    assert(page.width <= 2048 && page.height <= 2048)
    assert(f.x >= 2 && f.y >= 2 && f.x + f.width <= page.width - 2 && f.y + f.height <= page.height - 2)
    for (const g of frames.slice(0, i).filter((g) => g.page === f.page)) {
      assert(
        g.x + g.width + 4 <= f.x ||
          f.x + f.width + 4 <= g.x ||
          g.y + g.height + 4 <= f.y ||
          f.y + f.height + 4 <= g.y,
      )
    }
  }
})
