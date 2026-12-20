import test from 'node:test'
import assert from 'node:assert/strict'
import { visibleContours } from '../packages/core/dist/geometry/occlusion.js'

function plate(left, top, right, bottom, z) {
  const depth = typeof z === 'function' ? z : () => z
  return {
    points: [
      [left, top],
      [right, top],
      [right, bottom],
      [left, bottom],
    ].map(([x, y]) => [x, y, depth(x, y)]),
    part: { faces: [0, 1, 2, 2, 3, 0] },
  }
}
function area(points) {
  return points.reduce(
    (sum, [x, y], i) => sum + (points.at(i - 1)[0] * y - x * points.at(i - 1)[1]) / 2,
    0,
  )
}

test('a housing hides only the actual overlapping part of a trigger', () => {
  const trigger = plate(-25, -16, 25, 16, 2)
  const housing = plate(-5, -18, 5, 18, 3)
  const exposed = visibleContours(trigger, [trigger, housing])
  assert.deepEqual(exposed.map(area), [640, 640])
  assert.ok(exposed.every((points) => points.every(([x]) => x <= -5) || points.every(([x]) => x >= 5)))
  const behind = plate(-100, -100, 100, 100, 1)
  assert.deepEqual(visibleContours(trigger, [behind]).map(area), [1600])
  assert.deepEqual(visibleContours(trigger, [plate(-100, -100, 100, 100, 10)]), [])
})

test('a nonconvex notch and an enclosed cutout survive contour extraction', () => {
  const trigger = plate(0, 0, 50, 20, 0)
  const lip = plate(15, -5, 35, 10, 8)
  const notch = visibleContours(trigger, [lip])
  assert.deepEqual(notch.map(area), [800])
  assert.ok(notch[0].some(([x, y]) => x === 15 && y === 10))
  const cutout = visibleContours(trigger, [plate(10, 5, 40, 15, 3)])
  assert.deepEqual(cutout.map(area), [1000, -300])
})

test('crossing depth planes split the face even without a silhouette crossing', () => {
  const housing = plate(-80, -80, 80, 80, 0)
  for (const offset of [-12, 0, 8]) {
    const trigger = plate(-24, -20, 24, 20, (x) => x - offset)
    const [exposed] = visibleContours(trigger, [housing])
    assert.ok(Math.abs(area(exposed) - 40 * (24 - offset)) < 1e-6)
    assert.ok(exposed.every(([x]) => x >= offset - 1e-6))
  }
})

test('zero-area triangles, shared edges and inconsistent winding leave clean loops', () => {
  const trigger = plate(0, 0, 20, 20, 0)
  trigger.part.faces = [0, 1, 2, 0, 3, 2, 0, 0, 1]
  const edge = plate(10, -10, 20, 30, 1)
  assert.deepEqual(visibleContours(trigger, [edge]).map(area), [200])
  assert.deepEqual(visibleContours(plate(0, 0, 0, 50, 0), []), [])
})

test('DualSense triggers keep both projected outlines when pressed at axial angles', async () => {
  await import('../packages/core/dist/meshes.js')
  const { renderSvg } = await import('../packages/core/dist/index.js')
  for (const yaw of [0, 180])
    for (const travel of [0, 0.5, 1]) {
      const svg = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
        device: 'gamepad',
        controller: 'dualsense',
        mode: 'full',
        rotation: { yaw, pitch: 90 },
        triggers: { travel: { lt: travel, rt: travel } },
      })
      for (const side of ['lt', 'rt']) {
        const path = svg.match(new RegExp('data-input="' + side + '"[^>]*><path d="([^"]+)"'))
        assert.ok(path, [yaw, side, travel].join(' '))
        // A tiny disconnected sliver survived the former axial bug.
        // Check the projected span of both cap axes, not just presence.
        const coordinates = path[1].match(/-?\d+(?:\.\d+)?/g).map(Number)
        for (const axis of [0, 1]) {
          const values = coordinates.filter((_, i) => i % 2 === axis)
          assert.ok(Math.max(...values) - Math.min(...values) > 40)
        }
      }
    }
})
