import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, padSize, renderSvg, triggerPresets } from '../packages/core/dist/index.js'
import { gamepads } from '../packages/core/dist/devices/catalog.js'
import { gamepad } from '../packages/core/dist/pads.js'
import { keyboards } from '../packages/core/dist/devices/builtins.js'
import { camera } from '../packages/core/dist/projection.js'
import { traceModel } from '../packages/core/dist/hidden.js'
import { model } from '../packages/core/dist/models.js'
import { projectPart } from '../packages/core/dist/geometry/trigger.js'
import { shoulder } from '../packages/core/dist/shoulders.js'

function geometry(id) {
  const { width, height, keys } = gamepad(id)
  return model(id, width, height, keys)
}

const spans = (points) =>
  [0, 1, 2].map((axis) => {
    const values = points.map((p) => p[axis])
    return Math.max(...values) - Math.min(...values)
  })

function pathSpans(svg, info) {
  const path = svg.match(/<path d="([^"]+)"/)?.[1]
  assert.ok(path, info)
  const coords = path.match(/-?\d+(?:\.\d+)?/g).map(Number)
  return [0, 1].map((axis) => {
    const values = coords.filter((_, i) => i % 2 === axis)
    return Math.max(...values) - Math.min(...values)
  })
}

test('both model sets fit the hardware within 1 mm and hide the triggers head-on', async () => {
  for (const pack of ['procedural', 'detailed']) {
    if (pack === 'detailed') await import('../packages/core/dist/meshes.js')
    checkDimensions(pack)
    for (const controller in pads) {
      for (const value of [0, 0.5, 1]) {
        const svg = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
          controller,
          device: 'gamepad',
          rotatable: true,
          labels: false,
          triggers: { travel: { lt: value, rt: value } },
        })
        assert.equal(
          svg.match(/data-input="[lr]t"/)?.[0],
          undefined,
          [controller, pack, value].join(' '),
        )
      }
    }
  }
})

function checkDimensions(pack) {
  for (const id in pads) {
    const { depth } = gamepads[id]
    if (id === 'standard') continue
    const { parts } = geometry(id)
    const unit = padSize[id][1] / gamepad(id).height
    const half = id === 'joycon' || id === 'joycon2'
    const hands = half ? [-1, 1] : [0]
    for (const sign of hands) {
      const points = parts.flatMap((part) => part.points).filter((p) => !sign || sign * p[0] > 0)
      const size = spans(points).map((value) => value * unit)
      const expected = [...padSize[id], depth]
      expected.forEach((nominal, i) => {
        assert.ok(
          Math.abs(nominal - size[i]) <= 1,
          [pack, id, sign, 'xyz'[i], size[i], nominal].join(' '),
        )
      })
    }
  }
}

test('SN30 Pro switches move along the press axis and stay visible from behind', async () => {
  await import('../packages/core/dist/meshes.js')
  const { parts } = geometry('sn30')
  for (const id of ['lt', 'rt']) {
    const cap = parts.find((p) => p.id === id)
    const bumper = parts.find((p) => p.id === id[0] + 'b')
    const rest = spans(cap.points)
    assert.ok(rest[2] > spans(bumper.points)[2])
    assert.ok(Math.abs((rest[0] * 144) / 600 - 32) < 1)
    const { lever } = shoulder('sn30', id, triggerPresets.rear).pair[0]
    for (const value of [0, 0.25, 0.5, 0.75, 1]) {
      const moved = projectPart(cap, (p) => p, value)
      for (const [i, [x, y, z]] of moved.points.entries()) {
        const [a, b, c] = cap.points[i]
        assert.equal(x, a)
        assert.equal(z, c)
        assert.ok(Math.abs(y - b - 4 * value) < 1e-8)
      }
      const svg = lever(value)
      const [width] = pathSpans(svg, id + ' rear at ' + value)
      assert.ok(width > 110)
      assert.ok(svg.includes(id === 'rt' ? '>R2<' : '>L2<'))
    }
  }
})

test('the quarter close-up and orbit project the same exposed trigger at partial travel', async () => {
  await import('../packages/core/dist/meshes.js')
  for (const controller in pads) {
    for (const side of ['lt', 'rt']) {
      const travel = 0.65
      const triggers = { ...triggerPresets.quarter, focus: side, travel: { [side]: travel } }
      const crop = shoulder(controller, side, triggers).pair[0].lever(travel)
      const orbit = renderSvg([{ label: 'Fire', gamepad: { button: side } }], {
        controller,
        device: 'gamepad',
        rotatable: true,
        labels: false,
        triggers,
      })
      const group = orbit.split('data-input="' + side + '"')[1]
      const info = controller + ' ' + side
      assert.ok(group, info)
      const a = pathSpans(crop, info),
        b = pathSpans(group, info)
      // Orbit centers the camera on the device. Translating both ends of
      // a span before rounding each to 0.01 can change its last digit.
      assert.ok(
        a.every((span, i) => Math.abs(span - b[i]) < 0.021),
        info + ' ' + a + ' / ' + b,
      )
    }
  }
})

test('a rocker is one closed solid with four independent projected inputs', () => {
  for (const controller of ['switch2', 'switch', 'sn30', 'xboxOne', 'switchLite', 'deck']) {
    const { parts } = geometry(controller)
    const pads = parts.filter((part) => part.regions)
    assert.equal(pads.length, 1, controller)
    const [pad] = pads
    assert.equal(pad.points.length - pad.edges.length / 5 + pad.faces.length / 3, 2)
    for (let i = 3; i < pad.edges.length; i += 5) assert.notEqual(pad.edges[i], -1)
    for (const { id } of pad.regions) {
      const svg = renderSvg([{ label: 'Select', gamepad: { button: id } }], {
        device: 'gamepad',
        controller,
        labels: false,
        mode: 'full',
        pressed: [id],
      })
      assert(
        svg.includes('data-input="' + id + '"') && svg.includes('data-pressed'),
        controller + ' ' + id,
      )
    }
  }
  for (const controller of ['dualsense', 'dualshock', 'joycon2']) {
    assert(!geometry(controller).parts.some((p) => p.regions), controller)
  }
})
test('shallow views of the rocker trace a single closed rim with four targets', () => {
  const { keys } = gamepad('switch2')
  const parts = geometry('switch2').parts.filter((p) => p.regions)
  for (const [yaw, pitch] of [
    [0, 0],
    [-10, -15],
    [-28, -24],
    [45, 22],
  ]) {
    const project = camera(180 + yaw, pitch)
    const facing = project([0, 0, -1])[2]
    const { shell, visible } = traceModel(
      { parts, lines: [] },
      project,
      project,
      keys,
      facing,
      0,
      () => 0,
    )
    assert.equal((shell.match(/M/g) ?? []).length, 1)
    assert.match(shell, /Z"/)
    assert.equal(visible.size, 4)
  }
})

test('Switch 2 Pro grips taper to a common tangent without flaring at the end', () => {
  const body = geometry('switch2').parts[0]
  const n = body.ring
  for (const tip of [body.points.slice(0, n), body.points.slice(-n)]) {
    const [, height, depth] = spans(tip)
    assert(height < 1 && depth < 1)
  }
})

test('Full and Fitted hide the case and draw one rim per head-on key, including ISO Enter', () => {
  for (const layout of Object.keys(keyboards)) {
    for (const mode of ['full', 'fitted']) {
      const draw = (rotation) =>
        renderSvg([{ key: 'w', label: 'Up' }], {
          layout,
          mode,
          labels: false,
          rotatable: true,
          rotation,
        })
      const front = draw({ yaw: 0, pitch: 0 })
      const count = (s) => (s.match(/data-input=/g) ?? []).length
      const art = front.replace(/<defs>.*?<\/defs>/g, '')
      assert(count(front) > 0)
      assert.equal((art.match(/<(?:rect|path) /g) ?? []).length, count(front), layout + ' ' + mode)
      const tilted = draw({ yaw: 20, pitch: 10 })
      assert(
        (tilted.match(/<path /g) ?? []).length >= count(tilted) + (layout === 'split' ? 2 : 1),
        layout + ' ' + mode,
      )
    }
  }
})
