import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, renderSvg } from 'keyline-ui'
import { gamepad } from '../packages/core/dist/pads.js'
import { model } from '../packages/core/dist/models.js'
import { traceModel } from '../packages/core/dist/hidden.js'
import { hull } from '../packages/core/dist/geometry/plane.js'
import { camera } from '../packages/core/dist/projection.js'

const styles = {
  cross: ['standard', 'xbox-one', 'switch', 'switch-2', 'switch-lite', 'deck', 'sn-30'],
  dish: ['xbox'],
  disc: ['xbox-360'],
  split: ['dualsense', 'dualshock', 'dualshock-3'],
  buttons: ['joy-con', 'joy-con-2', 'switch-oled', 'switch-2-handheld'],
}
const ids = ['up', 'right', 'down', 'left']

function checkRocker(part, style, info) {
  assert.deepEqual(
    part.regions.map((r) => r.id),
    ids,
    info,
  )
  assert.equal(part.points.length - part.edges.length / 5 + part.faces.length / 3, 2, info)
  for (let i = 3; i < part.edges.length; i += 5) assert.notEqual(part.edges[i], -1, info)
  if (style === 'cross') return assert.equal(part.ring, undefined, info)
  const [cx, cy, center] = part.pivot
  const rim = part.points.slice(0, part.ring)
  const radii = rim.map(([x, y]) => Math.hypot(x - cx, y - cy))
  assert(Math.max(...radii) - Math.min(...radii) < 0.03, info)
  const top = Math.min(...rim.map((p) => p[2]))
  if (style === 'dish') assert(center > top, info)
  else {
    assert.equal(center, top, info)
    assert(
      rim.some((p) => p[2] > center),
      info,
    )
  }
}

// Rotate each cap to face up. At the same distance from either end,
// a Sony cap narrows toward the center, while a round button is symmetric.
function checkCap({ id, points }, style, info) {
  const i = ids.indexOf(id)
  const rim = hull(points.map(([x, y, z]) => [[x, y, -x, -y][i], [y, x, -y, -x][i], z]))
  const ys = rim.map((p) => p[1])
  const widthAt = (t) => {
    const cut = Math.min(...ys) * (1 - t) + Math.max(...ys) * t
    const crossings = rim.flatMap(([x, y], j) => {
      const [u, v] = rim[(j + 1) % rim.length]
      if (y === v || (cut - y) * (cut - v) > 0) return []
      return [x + ((cut - y) * (u - x)) / (v - y)]
    })
    return Math.max(...crossings) - Math.min(...crossings)
  }
  const tip = widthAt(0.87),
    base = widthAt(0.13)
  if (style === 'split') assert(tip < base * 0.6, info + ' ' + id)
  else {
    assert(Math.abs(tip / base - 1) < 0.1, info + ' ' + id)
    assert(tip < widthAt(0.5) * 0.8, info + ' ' + id)
  }
}

function checkPad(controller, style, pack) {
  const info = pack + ' ' + controller
  const { keys, width, height } = gamepad(controller)
  const geometry = model(controller, width, height, keys)
  const rockers = geometry.parts.filter((p) => p.regions)
  const caps = geometry.parts.filter((p) => ids.includes(p.id))
  const separate = style === 'split' || style === 'buttons'
  assert.equal(rockers.length, separate ? 0 : 1, info)
  assert.equal(caps.length, separate ? 4 : 0, info)
  for (const cap of caps) checkCap(cap, style, info)
  if (!separate) checkRocker(rockers[0], style, info)
  for (const [yaw, pitch] of [
    [180, 0],
    [212, -21],
    [0, 0],
  ]) {
    const p = camera(yaw, pitch)
    const { visible } = traceModel(geometry, p, p, keys, p([0, 0, -1])[2], 0, () => 0)
    const [up, right, down, left] = ids.map((id) => visible.get(id))
    assert.equal(ids.filter((id) => visible.has(id)).length, yaw === 0 ? 0 : 4, info + ' ' + yaw)
    if (yaw) {
      assert(up.y < down.y && left.x < right.x, info)
    }
  }
  for (const id of ids) {
    const key = keys.find((k) => k.id === id)
    assert.equal(key.dpad, style, info)
    const options = { device: 'gamepad', controller, mode: 'full', labels: false, pressed: [id] }
    const controls = [{ label: 'Select', gamepad: { button: id } }]
    const svg = renderSvg(controls, options)
    assert.deepEqual(
      [...svg.matchAll(/<g data-input="([^"]+)"[^>]*data-pressed/g)].map((m) => m[1]),
      [id],
      info,
    )
    // A binding change must not leak a marker into the cached rest pose.
    if (key.unmarked) {
      const marker = 'rotate(' + ids.indexOf(id) * 90 + ')" d="M-4 3L0 -3L4 3Z"'
      assert(svg.includes(marker), info)
      assert(
        !renderSvg([{ label: 'Jump', gamepad: { button: 'south' } }], options).includes(marker),
        info,
      )
    }
    const token = renderSvg(controls, { ...options, mode: 'single' })
    assert(token.includes(key.prompt), info)
    assert.equal(token.includes('<circle'), ['dish', 'buttons', 'disc'].includes(style), info)
    assert(token.includes('rotate(' + ids.indexOf(id) * 90 + ')'), info)
  }
}

test('every model has the expected directional surfaces, projection, presses and prompt', async () => {
  assert.deepEqual(Object.values(styles).flat().sort(), Object.keys(pads).sort())
  for (const pack of ['lightweight', 'detailed']) {
    if (pack === 'detailed') await import('keyline-ui/meshes')
    for (const [style, controllers] of Object.entries(styles)) {
      for (const controller of controllers) checkPad(controller, style, pack)
    }
  }
})
