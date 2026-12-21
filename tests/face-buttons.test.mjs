import test from 'node:test'
import assert from 'node:assert/strict'
import { pads, padSize } from '../packages/core/dist/index.js'
import { gamepad } from '../packages/core/dist/pads.js'
import { model } from '../packages/core/dist/models.js'
import { visibility } from '../packages/core/dist/geometry/visibility.js'
import { extent } from '../packages/core/dist/geometry/surfaces.js'
import { camera } from '../packages/core/dist/projection.js'
import { traceModel } from '../packages/core/dist/hidden.js'

// Diameter, horizontal and vertical opposing centers, and rise above the socket (mm).
const joy = [7, 15.5, 15, 1.65]
const joy2 = [8.2, 17, 16.3, 1.8]
const reference = {
  standard: [9, 22.5, 22.5, 2.4],
  xbox: [9.5, 20.5, 21, 2.5],
  'xbox-one': [10, 20.5, 20.5, 2.7],
  'xbox-360': [9.92, 22.8, 22.8, 3.1],
  dualsense: [10.2, 23, 23, 2.3],
  dualshock: [10.19, 23.3, 23.3, 2.4],
  'dualshock-3': [9.9, 24, 24, 2.4],
  switch: [10.5, 24, 20.7, 2.5],
  'switch-2': [11.5, 24, 20.7, 2.2],
  'switch-2-handheld': joy2,
  'joy-con-2': joy2,
  'joy-con': joy,
  'switch-lite': joy,
  'switch-oled': joy,
  deck: [8, 17.6, 17.6, 2.1],
  'sn-30': [10.1, 28.5, 22.1, 2],
}

test('face buttons share one calibrated layout and meet both housings', async () => {
  assert.deepEqual(Object.keys(reference), Object.keys(pads))
  for (const pack of ['light', 'detail']) {
    if (pack === 'detail') await import('../packages/core/dist/meshes.js')
    for (const [pad, [diameter, span, vertical, rise]] of Object.entries(reference)) {
      const { width, height, keys } = gamepad(pad)
      const object = model(pad, width, height, keys)
      const mm = padSize[pad][1] / height
      const skin = visibility()
      const info = pack + ' ' + pad
      const close = (v, target) =>
        assert.ok(Math.abs(v - target) < 0.001, info + ' ' + v + ' vs ' + target)
      for (const part of object.parts) {
        if (part.id || part.name === 'boot' || part.regions) continue
        const { points: p, faces: f } = part
        for (let i = 0; i < f.length; i += 3) skin.add(p[f[i]], p[f[i + 1]], p[f[i + 2]], part)
      }
      const centers = {}
      for (const id of ['north', 'south', 'west', 'east']) {
        const parts = object.parts.filter((p) => p.id === id)
        assert.equal(parts.length, 1, info + ' ' + id)
        const [
          {
            points,
            ring,
            pivot: [x, y, z],
          },
        ] = parts
        centers[id] = [x, y]
        const key = keys.find((k) => k.id === id)
        close(x, width / 2 - key.x - key.w / 2)
        close(y, key.y + key.h / 2)
        for (const axis of [0, 1]) close(extent(points, axis).size * mm, diameter)
        close((-skin.surface(x, y, -1) - z) * mm, rise)
        for (const [i, [u, v, d]] of points.slice(-ring).entries()) {
          close(d, -skin.surface(u, v, -1))
          assert.ok(d > points[points.length - ring * 2 + i][2], info + ' inverted wall')
        }
      }
      close((centers.west[0] - centers.east[0]) * mm, span)
      close((centers.south[1] - centers.north[1]) * mm, vertical)
      for (const [yaw, pitch] of [
        [180, 0],
        [159, -31],
        [214, 29],
        [0, 0],
      ]) {
        const p = camera(yaw, pitch)
        const result = traceModel(object, p, p, keys, p([0, 0, -1])[2], p([0, -1, 0])[2], () => 0)
        const caps = result.controls.filter((c) => c.key.faceHeight)
        assert.equal(caps.length, yaw ? 4 : 0, info)
        for (const cap of caps) assert.match(cap.shape, /transform="matrix\(/, info)
      }
    }
  }
})
