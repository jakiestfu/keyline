import type { Point, Project } from '../projection.js'
import { det } from './visibility.js'
// Parallel projection of the two tangent vectors of a planar surface.
// Only flat artwork (legends, cap tops) can use this shortcut.
export function plane(p: Project, origin: Point, slope?: [number, number]) {
  const [x, y] = p([-1, 0, -(slope?.[0] ?? 0)]),
    [u, v] = p([0, 1, slope?.[1] ?? 0])
  return 'matrix(' + [x, y, u, v, ...origin.slice(0, 2)].map((n) => +n.toFixed(5)).join(' ') + ')'
}
export function hull(pts: Point[], tolerance = 1e-9) {
  const list = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = () => {
    const s: Point[] = []
    for (const p of list) {
      // Projected points on one edge can differ by a few ulps across JS
      // engines. Treat near-zero turns as collinear before curve smoothing.
      while (s.length > 1 && det(s.at(-2)!, s.at(-1)!, p) <= tolerance) s.pop()
      s.push(p)
    }
    s.pop()
    return s
  }
  const a = half()
  list.reverse()
  return a.concat(half())
}
