import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, padSize, renderSvg, triggerPresets } from '../packages/core/dist/index.js'
import { gamepads } from '../packages/core/dist/devices/catalog.js'
import { gamepad } from '../packages/core/dist/pads.js'
import { keyboards } from '../packages/core/dist/devices/builtins.js'
import { camera } from '../packages/core/dist/projection.js'
import { visibility } from '../packages/core/dist/geometry/visibility.js'
import { extent } from '../packages/core/dist/geometry/surfaces.js'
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
    const half = id === 'joy-con' || id === 'joy-con-2'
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
  const { parts } = geometry('sn-30')
  for (const id of ['lt', 'rt']) {
    const cap = parts.find((p) => p.id === id)
    const bumper = parts.find((p) => p.id === id[0] + 'b')
    const rest = spans(cap.points)
    assert.ok(rest[2] > spans(bumper.points)[2])
    assert.ok(Math.abs((rest[0] * 144) / 600 - 32) < 1)
    const { lever } = shoulder('sn-30', id, triggerPresets.rear).pair[0]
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

test('Switch 2 Pro cap walls and stick tips meet the local front surface', () => {
  const { parts } = geometry('switch-2')
  const shell = parts[0],
    surface = visibility()
  const { points, faces } = shell
  for (let i = 0; i < faces.length; i += 3)
    surface.add(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], shell)
  const mm = padSize['switch-2'][1] / gamepad('switch-2').height
  for (const id of ['north', 'east', 'west', 'south', 'start', 'select', 'home', 'capture', 'c']) {
    const button = parts.find((p) => p.id === id)
    for (const [x, y, z] of button.points.slice(-button.ring))
      assert.ok(Math.abs(z + surface.surface(x, y, -1)) < 0.01, id)
  }
  for (const id of ['ls', 'rs']) {
    const stick = parts.find((p) => p.id === id)
    const x = extent(stick.points, 0).center,
      y = extent(stick.points, 1).center
    const height = (-surface.surface(x, y, -1) - extent(stick.points, 2).min) * mm
    assert.ok(height > 8 && height < 10, id + ' ' + height + ' mm')
  }
})

test('a foreground stick splits the bumper instead of being bridged by its fill', () => {
  const obj = geometry('switch-2')
  const { keys } = gamepad('switch-2')
  const p = camera(180, -67)
  for (const down of [0, 1]) {
    const { controls } = traceModel(obj, p, p, keys, p([0, 0, -1])[2], p([0, -1, 0])[2], (id) =>
      id.endsWith('b') ? down : 0,
    )
    for (const side of ['l', 'r']) {
      const bar = controls.find((c) => c.key.id === side + 'b')
      assert.ok(controls.some((c) => c.key.id === side + 's'))
      assert.ok(bar.shape.match(/Z/g).length >= 2, side + ' bumper')
    }
  }
})

test('the rocker exposes a side wall only at oblique angles and retains four targets', () => {
  const { keys } = gamepad('switch-2')
  const parts = geometry('switch-2').parts.filter((p) => p.regions)
  for (const [yaw, pitch, rims] of [
    [0, 0, 1],
    [-10, -15, 1],
    [-16, -34, 2],
    [-28, -24, 2],
    [45, 22, 2],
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
    assert.equal((shell.match(/M/g) ?? []).length, rims)
    assert.match(shell, /Z"/)
    assert.equal(visible.size, 4)
  }
})

test('Switch 2 Pro grips taper to a common tangent without flaring at the end', () => {
  const body = geometry('switch-2').parts[0]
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
