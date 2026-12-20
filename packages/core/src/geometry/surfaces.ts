import { grip } from '../thumbstick.js'
import type { Point } from '../projection.js'
export type Component = {
  id: string
  name: string
  points: Point[]
  faces: number[]
  edges: number[]
  pivot: Point
  sweep: number
  press?: Point
  grip?: Point[][]
}
export function extent(points: Point[], axis: number) {
  let min = Infinity,
    max = -Infinity
  for (const p of points) {
    min = Math.min(min, p[axis])
    max = Math.max(max, p[axis])
  }
  return { min, max, center: (min + max) / 2, size: max - min }
}

// Retain adjacency for occluding contours. Creases are selected by dihedral
// angle once, independent of camera orientation or rigid trigger movement.
export function topology({ points, faces, edges, name }: Component) {
  const seen = new Map<number, number>(),
    normals: Point[] = []
  for (let i = 0; i < faces.length; i += 3) {
    const a = points[faces[i]],
      b = points[faces[i + 1]],
      c = points[faces[i + 2]]
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      d = Math.hypot(x, y, z) || 1
    normals.push([x / d, y / d, z / d])
    for (let k = 0; k < 3; k++) {
      const u = faces[i + k],
        v = faces[i + ((k + 1) % 3)],
        key = Math.min(u, v) * points.length + Math.max(u, v)
      const index = seen.get(key)
      if (index == null) {
        seen.set(key, edges.length)
        edges.push(u, v, i / 3, -1, 0)
      } else {
        const [nx, ny, nz] = normals[edges[index + 2]]
        edges[index + 3] = i / 3
        edges[index + 4] = name !== 'scan' && (nx * x + ny * y + nz * z) / d < 0.49 ? 1 : 0
      }
    }
  }
}
// Sweep the measured sections around the shell. Both sides share the
// same samples so that the center plane has a single welded seam.
export function sweep(rows: Point[][], part?: Component): Component {
  const n = rows[0].length,
    faces: number[] = []
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const a = i * n + k,
        b = i * n + ((k + 1) % n)
      faces.push(a, b, b + n, a, b + n, a + n)
    }
  const end = n * (rows.length - 1)
  for (let k = 2; k < n; k++) faces.push(0, k, k - 1, end, end + k - 1, end + k)
  return {
    ...(part ?? { id: '', name: 'scan', pivot: [0, 0, 0] as Point, sweep: 0 }),
    points: rows.flat(),
    edges: [],
    faces,
  }
}
// Keep the fixed boot out of the cap's fill and input bounds. A single
// convex outline around both pieces would bridge the gap under the lip.
export function stickParts(rows: Point[][], id: string) {
  const { crown, stem, grooves } = grip(rows)
  return [sweep(stem), { ...sweep(crown), id, grip: grooves }]
}
