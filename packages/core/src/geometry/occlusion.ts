import type { Point } from '../projection.js'
import { det } from './visibility.js'

type Mesh = { points: Point[]; part: { faces: number[] } }
type Box = { left: number; right: number; top: number; bottom: number }
type Triangle = Box & { a: Point; b: Point; c: Point; dx: number; dy: number }
type Edge = Box & { a: Point; b: Point; cuts: number[] }
// At axial views a triangle contact can land a few ulps outside its
// neighbor's bounds. Keep it through broad-phase culling so the shared
// silhouette edge is split at both ends of the contact.
const epsilon = 1e-8
const overlaps = (a: Box, b: Box) =>
  a.left <= b.right + epsilon &&
  a.right >= b.left - epsilon &&
  a.top <= b.bottom + epsilon &&
  a.bottom >= b.top - epsilon
const depth = (t: Triangle, x: number, y: number) => t.a[2] + t.dx * (x - t.a[0]) + t.dy * (y - t.a[1])
const between = (a: Point, b: Point, t: number): Point => [
  a[0] + t * (b[0] - a[0]),
  a[1] + t * (b[1] - a[1]),
  a[2] + t * (b[2] - a[2]),
]
function edge(edges: Edge[], a: Point, b: Point) {
  if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-7) return
  edges.push({
    a,
    b,
    cuts: [0, 1],
    left: Math.min(a[0], b[0]),
    right: Math.max(a[0], b[0]),
    top: Math.min(a[1], b[1]),
    bottom: Math.max(a[1], b[1]),
  })
}

// Projected silhouettes and open edges. Orient every triangle the same way
// on screen so internal edges cancel even on inconsistently wound meshes.
function collect({ points, part: { faces } }: Mesh, box: Box, edges: Edge[], out: Triangle[]) {
  const n = points.length
  const rim = new Set<number>()
  function mark(i: number, j: number) {
    if (!rim.delete(j * n + i)) rim.add(i * n + j)
  }
  for (let k = 0; k < faces.length; k += 3) {
    const i = faces[k],
      j = faces[k + 1],
      l = faces[k + 2]
    const a = points[i],
      b = points[j],
      c = points[l]
    const left = Math.min(a[0], b[0], c[0]),
      right = Math.max(a[0], b[0], c[0])
    if (left > box.right || right < box.left) continue
    const top = Math.min(a[1], b[1], c[1]),
      bottom = Math.max(a[1], b[1], c[1])
    if (top > box.bottom || bottom < box.top) continue
    const area = det(a, b, c)
    if (Math.abs(area) < 1e-8) continue
    const dx = ((b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1])) / area
    const dy = ((c[2] - a[2]) * (b[0] - a[0]) - (b[2] - a[2]) * (c[0] - a[0])) / area
    const u = area > 0 ? j : l,
      v = area > 0 ? l : j
    out.push({ a, b: points[u], c: points[v], dx, dy, left, right, top, bottom })
    mark(i, u)
    mark(u, v)
    mark(v, i)
  }
  for (const key of rim) edge(edges, points[Math.floor(key / n)], points[key % n])
}

// When a lever enters the housing the visible boundary is inside both
// silhouettes. Clip the line where their two depth planes agree to both faces.
function contact(t: Triangle, f: Triangle, edges: Edge[]) {
  const { a, b, c } = t
  const x = a[2] - depth(f, a[0], a[1]),
    y = b[2] - depth(f, b[0], b[1]),
    z = c[2] - depth(f, c[0], c[1])
  if ((x > 0 && y > 0 && z > 0) || (x < 0 && y < 0 && z < 0)) return
  const cuts: Point[] = []
  function split(a: Point, b: Point, p: number, q: number) {
    if (Math.abs(p) < 1e-8) cuts.push(a)
    else if (Math.abs(q) >= 1e-8 && p * q < 0) cuts.push(between(a, b, p / (p - q)))
  }
  split(a, b, x, y)
  split(b, c, y, z)
  split(c, a, z, x)
  if (cuts.length !== 2) return
  const [p, q] = cuts
  let lo = 0,
    hi = 1
  function clip(a: Point, b: Point) {
    const u = det(a, b, p),
      v = det(a, b, q)
    if (u < 0 && v < 0) hi = -1
    else if (u < 0) lo = Math.max(lo, u / (u - v))
    else if (v < 0) hi = Math.min(hi, u / (u - v))
  }
  clip(f.a, f.b)
  clip(f.b, f.c)
  clip(f.c, f.a)
  if (hi > lo) edge(edges, between(p, q, lo), between(p, q, hi))
}

// Restrict depth queries and triangle pairs to one-dimensional bands.
// A triangle spanning several bands still participates in each pair once.
const band = (x: number) => Math.floor(x / 8)
function bands(faces: Triangle[], box: Box) {
  const buckets = new Map<number, Triangle[]>()
  for (const face of faces) {
    const end = band(Math.min(face.right, box.right))
    for (let i = band(Math.max(face.left, box.left)); i <= end; i++) {
      const cells = buckets.get(i)
      if (cells) cells.push(face)
      else buckets.set(i, [face])
    }
  }
  return (index: number) => buckets.get(index) ?? []
}

function front(bucket: ReturnType<typeof bands>, p: Point) {
  const [x, y] = p
  let z = -Infinity
  for (const t of bucket(band(x))) {
    if (x < t.left || x > t.right || y < t.top || y > t.bottom) continue
    if (det(t.a, t.b, p) >= 0 && det(t.b, t.c, p) >= 0 && det(t.c, t.a, p) >= 0)
      z = Math.max(z, depth(t, x, y))
  }
  return z
}

function intersect(e: Edge, f: Edge) {
  const x = det(f.a, f.b, e.a),
    y = det(f.a, f.b, e.b)
  if ((x > 1e-8 && y > 1e-8) || (x < -1e-8 && y < -1e-8)) return
  const u = det(e.a, e.b, f.a),
    v = det(e.a, e.b, f.b)
  if ((u > 1e-8 && v > 1e-8) || (u < -1e-8 && v < -1e-8)) return
  if (Math.abs(x - y) > 1e-10) {
    const t = x / (x - y),
      s = u / (u - v)
    if (t > 0 && t < 1) e.cuts.push(t)
    if (s > 0 && s < 1) f.cuts.push(s)
  } else if (Math.abs(x) < 1e-10) {
    const split = ({ a, b, cuts }: Edge, p: Point) => {
      const k = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1
      const t = (p[k] - a[k]) / (b[k] - a[k])
      if (t > 0 && t < 1) cuts.push(t)
    }
    split(e, f.a)
    split(e, f.b)
    split(f, e.a)
    split(f, e.b)
  }
}

// Nearly coincident projected rims can leave spurs smaller than 0.00001
// units at a shared corner. Weld these before adding outgoing links so
// a spur cannot replace a real edge. Keep the original points for drawing.
const hash = ([x, y]: Point) => Math.round(x * 1e4) + ',' + Math.round(y * 1e4)
type Link = { a: Point; b: Point }
function loops(links: Map<string, Link>) {
  const results: { area: number; points: Point[] }[] = []
  while (links.size) {
    const trail: Point[] = []
    const seen = new Map<string, number>()
    let k = links.keys().next().value!
    // Collinear silhouettes can leave an open spur leading into a valid
    // contour. Start the loop at the repeated point, dropping only the spur.
    while (links.has(k)) {
      const { a, b } = links.get(k)!
      links.delete(k)
      seen.set(k, trail.length)
      trail.push(a)
      k = hash(b)
    }
    const start = seen.get(k)
    if (start === undefined || trail.length - start < 3) continue
    // Split points on straight segments are incidental to the neighboring
    // triangles. Keep curve smoothing independent of those subdivisions.
    const points = trail
      .slice(start)
      .filter((p, i, loop) => Math.abs(det(loop.at(i - 1)!, p, loop[(i + 1) % loop.length])) > 1e-7)

    const area = Math.abs(points.reduce((sum, p, i) => sum + det([0, 0, 0], points.at(i - 1)!, p), 0))
    if (area > 1e-6) results.push({ points, area })
  }
  return results.sort((a, b) => b.area - a.area).map((r) => r.points)
}

/** Closed vector outlines of the exposed target, including cutouts, largest first.
 * Coordinates are already projected. Larger Z is closer to the camera. */
export function visibleContours(target: Mesh, occluders: Mesh[]): Point[][] {
  const x = target.points.map((p) => p[0]),
    y = target.points.map((p) => p[1])
  const box = {
    left: Math.min(...x),
    right: Math.max(...x),
    top: Math.min(...y),
    bottom: Math.max(...y),
  }
  const edges: Edge[] = [],
    cap: Triangle[] = [],
    shell: Triangle[] = []
  collect(target, box, edges, cap)
  for (const mesh of occluders) if (mesh !== target) collect(mesh, box, edges, shell)
  const targetAt = bands(cap, box),
    shellAt = bands(shell, box)
  for (const a of cap)
    for (let i = band(a.left); i <= band(a.right); i++)
      for (const b of shellAt(i))
        if (band(Math.max(a.left, b.left)) === i && overlaps(a, b)) contact(a, b, edges)
  // Split at crossings. Between two crossings either side has constant visibility.
  const links = new Map<string, Link>()
  const shown = (p: Point) => front(targetAt, p) > front(shellAt, p)
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]
    if (!overlaps(e, box)) continue
    for (let j = i + 1; j < edges.length; j++) if (overlaps(e, edges[j])) intersect(e, edges[j])
    const { a, b, cuts } = e
    const scale = 1e-6 / Math.hypot(b[0] - a[0], b[1] - a[1])
    const dx = (a[1] - b[1]) * scale,
      dy = (b[0] - a[0]) * scale
    cuts.sort((a, b) => a - b)
    for (let j = 1; j < cuts.length; j++) {
      const l = cuts[j - 1],
        r = cuts[j]
      if (r - l < 1e-9) continue
      const [x, y] = between(a, b, (l + r) / 2)
      const left = shown([x + dx, y + dy, 0])
      if (left === shown([x - dx, y - dy, 0])) continue
      const p = between(a, b, left ? l : r),
        q = between(a, b, left ? r : l)
      if (hash(p) !== hash(q)) links.set(hash(p), { a: p, b: q })
    }
  }
  return loops(links)
}
