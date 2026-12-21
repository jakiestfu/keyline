import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, padSize, renderSvg } from 'keyline-ui'
import { gamepad } from '../packages/core/dist/pads.js'
import { model } from '../packages/core/dist/models.js'
import { extent } from '../packages/core/dist/geometry/surfaces.js'
import { traceModel } from '../packages/core/dist/hidden.js'
import { camera } from '../packages/core/dist/projection.js'

// Cap diameter, cap thickness, tip to shaft shoulder (mm), grip paths.
// Approximate modeling targets and sources are documented in MESHES.md.
const joy = [15, 3.1, 4.05, 5],
  joy2 = [17.5, 3.3, 4.73, 5]
const targets = {
  standard: [16, 3.8, 5.7, 1],
  xbox: [16.3, 3.8, 5.8, 1],
  'xbox-one': [16.3, 3.8, 5.8, 1],
  'xbox-360': [18.49, 4.1, 5.74, 5],
  dualsense: [17.6, 3.7, 6.25, 1],
  dualshock: [18.19, 3.7, 5.65, 1],
  'dualshock-3': [18.8, 5.2, 7.6, 0],
  switch: [17.7, 4, 6.3, 1],
  'switch-2': [17.8, 3.9, 5.86, 1],
  'switch-2-handheld': joy2,
  'joy-con-2': joy2,
  'joy-con': joy,
  'switch-lite': joy,
  'switch-oled': joy,
  deck: [16, 3.4, 5.7, 1],
  'sn-30': [17, 3.4, 6, 1],
}

function checkStick(parts, id, mm, [diameter, thickness, height, marks], info) {
  const caps = parts.filter((p) => p.id === id)
  assert.equal(caps.length, 1, info)
  const [cap] = caps
  const z = extent(cap.points, 2)
  const near = (a, b) => assert(Math.abs(a * mm - b) < 0.12, info + ' ' + a * mm + ' vs ' + b)
  near(extent(cap.points, 0).size, diameter)
  near(extent(cap.points, 1).size, diameter)
  near(z.size, thickness)
  assert.equal(cap.grip.length, marks, info)
  const boot = parts.find((p) => p.name === 'boot' && p.points[0] === cap.points.at(-cap.ring))
  assert(boot && !boot.id, info)
  near(boot.points[boot.ring][2] - z.min, height)
  for (const part of [boot, cap]) {
    for (let i = 3; i < part.edges.length; i += 5) assert.notEqual(part.edges[i], -1, info)
  }
  // No folded skirts, including on recessed sockets in the scanned shells.
  for (let i = boot.ring; i < boot.points.length; i++)
    assert(boot.points[i][2] > boot.points[i - boot.ring][2], info)
}

test('left and right sticks keep device dimensions, shell contact and visibility in both packs', async () => {
  assert.deepEqual(Object.keys(targets).sort(), Object.keys(pads).sort())
  for (const pack of ['lightweight', 'detailed']) {
    if (pack === 'detailed') await import('keyline-ui/meshes')
    for (const controller in pads) {
      const { keys, width, height } = gamepad(controller)
      const geometry = model(controller, width, height, keys)
      const info = pack + ' ' + controller
      const ids = ['ls', 'rs']
      for (const id of ids) {
        checkStick(
          geometry.parts,
          id,
          padSize[controller][1] / height,
          targets[controller],
          info + ' ' + id,
        )
        const stick = id === 'ls' ? 'left' : 'right'
        const control = [{ label: 'Look', gamepad: { stick } }]
        const options = { device: 'gamepad', controller, labels: false, pressed: [id] }
        const svg = renderSvg(control, { ...options, mode: 'full' })
        assert.deepEqual(
          [...svg.matchAll(/<g data-input="([^"]+)"[^>]*data-pressed/g)].map((m) => m[1]),
          [id],
          info,
        )
        const single = renderSvg(control, { ...options, mode: 'single' })
        assert(single.includes(keys.find((k) => k.id === id).art), info + ' prompt')
      }
      for (const [yaw, pitch] of [
        [180, 0],
        [143, -20],
        [217, 20],
        [0, 0],
      ]) {
        const p = camera(yaw, pitch)
        const { visible } = traceModel(geometry, p, p, keys, p([0, 0, -1])[2], p([0, -1, 0])[2], () => 0)
        assert.deepEqual(
          ids.filter((id) => visible.has(id)),
          yaw ? ids : [],
          info + ' ' + yaw,
        )
      }
    }
  }
})
