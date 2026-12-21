import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, padSize } from 'keyline-ui'
import { gamepad } from '../packages/core/dist/pads.js'
import { model } from '../packages/core/dist/models.js'
import { projectPart } from '../packages/core/dist/geometry/trigger.js'
import { extent } from '../packages/core/dist/geometry/surfaces.js'
import { traceModel } from '../packages/core/dist/hidden.js'
import { camera } from '../packages/core/dist/projection.js'
import { shoulder } from '../packages/core/dist/shoulders.js'

// Nominal spans in mm, measured across the whole part including its skirt.
// Keep the two packs close without requiring identical triangulation.
const targets = {
  // bumper width, trigger width, trigger distance from center, hinge sweep in degrees
  standard: [31, 20, 40, 15],
  xbox: [34, 24, 42, 17],
  'xbox-one': [34, 21, 43, 17],
  'xbox-360': [27, 9.3, 40, 23],
  dualsense: [22, 21, 49, 21],
  dualshock: [20, 18, 49, 24],
  'dualshock-3': [20, 17.5, 47, 22],
  switch: [36, 29, 44, 0],
  'switch-2': [37, 29, 42, 0],
  'switch-2-handheld': [26, 24, 120, 0],
  'joy-con-2': [26, 24, 36, 0],
  'joy-con': [26, 22, 32, 0],
  'switch-lite': [27, 24, 89, 0],
  'switch-oled': [28, 23, 106, 0],
  deck: [42, 26, 130, 17],
  'sn-30': [31, 31, 41, 0],
}

function checkStroke(part, mm, degrees, info) {
  const bumper = part.id.endsWith('b')
  assert.ok(Math.abs((part.sweep * 180) / Math.PI - degrees) < 1e-6, info)
  let full = 0
  for (const fraction of [1, 0.5, 0.25]) {
    const { points } = projectPart(part, (p) => p, fraction)
    const displacement = Math.max(
      ...points.map(([x, y, z], i) => {
        const [a, b, c] = part.points[i]
        assert.equal(x, a, info)
        if (bumper) {
          assert.equal(z, c, info)
          assert.ok(y > b, info)
        }
        return Math.hypot(y - b, z - c) * mm
      }),
    )
    if (fraction === 1) full = displacement
    assert.ok(Math.abs(displacement / full - fraction) < 0.01, info)
  }
  const [min, max] = bumper ? [0.65, 0.9] : degrees ? [4.8, 8.5] : [0.9, 1.35]
  assert.ok(full >= min && full <= max, info + ' ' + full + ' mm')
}

test('both shoulder assemblies keep their size, clearance and stroke across mesh packs', async () => {
  assert.deepEqual(Object.keys(pads).sort(), Object.keys(targets).sort())
  for (const pack of ['light', 'detail']) {
    if (pack === 'detail') await import('keyline-ui/meshes')
    for (const pad in pads) {
      const { width, height, keys } = gamepad(pad)
      const mesh = model(pad, width, height, keys)
      const mm = padSize[pad][1] / height
      const [barWidth, capWidth, center, degrees] = targets[pad]
      for (const side of ['l', 'r']) {
        const id = side + 't',
          bar = side + 'b',
          info = [pack, pad, side].join(' ')
        for (const input of [bar, id]) {
          const part = mesh.parts.find((p) => p.id === input)
          const x = extent(part.points, 0)
          assert.ok(
            Math.abs(x.size * mm - (input === bar ? barWidth : capWidth)) < 1.6,
            info + ' ' + input + ' width',
          )
          if (input === id)
            assert.ok(
              Math.abs(x.center * mm * (side === 'l' ? 1 : -1) - center) < 1.8,
              info + ' position',
            )
          checkStroke(part, mm, input === bar ? 0 : degrees, info + ' ' + input)
        }
        const options = { view: 'quarter' }
        const rest = shoulder(pad, id, options)
        const held = shoulder(pad, id, options, [bar])
        assert.notEqual(rest.pair[0].bar, held.pair[0].bar, info)
        for (const prop of ['width', 'height', 'left', 'top'])
          assert.equal(rest[prop], held[prop], info + ' ' + prop)
        for (const travel of [0, 0.5, 1]) assert.match(held.pair[0].lever(travel), /<path/, info)
        assert.equal(shoulder(pad, id, options).pair[0].bar, rest.pair[0].bar, info)
      }
      const front = camera(180, 0)
      for (const travel of [0, 0.5, 1]) {
        const { visible } = traceModel(mesh, front, front, keys, 1, 0, (id) =>
          id.endsWith('b') ? 1 : travel,
        )
        for (const id of ['lt', 'rt']) assert.ok(!visible.has(id), [pad, pack, id, travel].join(' '))
      }
    }
  }
})
