import { depth, rim } from './rocker-profile.js'
import { extent, type Component } from './surfaces.js'
import type { Point } from '../projection.js'

// Some mesh packs split the rocker into selectable buttons. Fit one closed
// solid to their envelope and retain four hit regions on its front face.
export function rocker(keys: Component[]): Component {
  const points = keys.flatMap((p) => p.points)
  const x = extent(points, 0),
    y = extent(points, 1),
    z = extent(points, 2)
  const face = rim.map(
    ([u, v]): Point => [x.center - (u * x.size) / 88, y.center + (v * y.size) / 88, z.min],
  )
  const n = face.length
  const rear = face.map(([u, v]): Point => [u, v, z.min + Math.max(depth, z.size)])
  const vertices: Point[] = [
    ...face,
    ...rear,
    [x.center, y.center, z.min],
    [x.center, y.center, rear[0][2]],
  ]
  // The origin is in the kernel of the concave cross. Fan each end from
  // that center, never from a corner (which would bridge the cutouts).
  const faces: number[] = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    faces.push(2 * n, i, j, 2 * n + 1, j + n, i + n, i, i + n, j + n, i, j + n, j)
  }
  const regions = ['up', 'right', 'down', 'left'].map((id, i) => ({
    id,
    vertices: Array.from({ length: 6 }, (_, k) => (i * 5 + k) % n),
  }))
  return {
    id: '',
    name: 'rocker',
    points: vertices,
    faces,
    regions,
    edges: [],
    sweep: 0,
    pivot: vertices[2 * n],
  }
}
