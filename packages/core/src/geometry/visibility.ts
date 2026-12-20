import type { Point } from '../projection.js'
export type Segment = [Point, Point]
type Face = {
  owner: object
  a: Point
  b: Point
  c: Point
  det: number
  left: number
  top: number
  right: number
  bottom: number
  max: number
  stamp: number
}
export const det = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const bin = (v: number) => Math.floor(v / 24)
// Projected depth is linear across an orthographic triangle. Intersect the
// edge with three barycentric half-planes and a fourth, the depth plane.
// Returned spans are vector coordinates, independent of output resolution.
export function visibility() {
  const bins = new Map<number, Face[]>()
  let stamp = 0
  function add(a: Point, b: Point, c: Point, owner: object) {
    const area = det(a, b, c)
    if (Math.abs(area) < 1e-6) return area
    const face: Face = {
      owner,
      a,
      b,
      c,
      det: area,
      stamp: 0,
      left: Math.min(a[0], b[0], c[0]),
      right: Math.max(a[0], b[0], c[0]),
      top: Math.min(a[1], b[1], c[1]),
      bottom: Math.max(a[1], b[1], c[1]),
      max: Math.max(a[2], b[2], c[2]),
    }
    for (let y = bin(face.top); y <= bin(face.bottom); y++)
      for (let x = bin(face.left); x <= bin(face.right); x++) {
        const k = y * 1024 + x
        const list = bins.get(k)
        if (list) list.push(face)
        else bins.set(k, [face])
      }
    return area
  }
  function visible(p: Point, q: Point, result: Segment[], skip?: object) {
    const left = Math.min(p[0], q[0]),
      right = Math.max(p[0], q[0]),
      top = Math.min(p[1], q[1]),
      bottom = Math.max(p[1], q[1]),
      min = Math.min(p[2], q[2])
    stamp++
    let spans = [0, 1]
    for (let y = bin(top); y <= bin(bottom); y++)
      for (let x = bin(left); x <= bin(right); x++) {
        const bucket = bins.get(y * 1024 + x)
        if (!bucket) continue
        for (const f of bucket) {
          if (
            skip === f.owner ||
            f.stamp === stamp ||
            f.max < min ||
            f.left > right ||
            f.right < left ||
            f.top > bottom ||
            f.bottom < top
          )
            continue
          f.stamp = stamp
          const { a, b, c, det: d } = f
          const u = det(b, c, p) / d,
            U = det(b, c, q) / d
          if (u < 0 && U < 0) continue
          const v = det(c, a, p) / d,
            V = det(c, a, q) / d
          if (v < 0 && V < 0) continue
          const w = 1 - u - v,
            W = 1 - U - V
          if (w < 0 && W < 0) continue
          const z = u * a[2] + v * b[2] + w * c[2] - p[2] - 0.045,
            Z = U * a[2] + V * b[2] + W * c[2] - q[2] - 0.045
          if (z < 0 && Z < 0) continue
          const lo = Math.max(
            0,
            u < 0 ? u / (u - U) : 0,
            v < 0 ? v / (v - V) : 0,
            w < 0 ? w / (w - W) : 0,
            z < 0 ? z / (z - Z) : 0,
          )
          const hi = Math.min(
            1,
            U < 0 ? u / (u - U) : 1,
            V < 0 ? v / (v - V) : 1,
            W < 0 ? w / (w - W) : 1,
            Z < 0 ? z / (z - Z) : 1,
          )
          if (hi <= lo + 1e-7) continue
          for (let i = spans.length - 2; i >= 0; i -= 2) {
            const l = spans[i],
              r = spans[i + 1]
            if (l >= hi || r <= lo) continue
            if (l < lo && r > hi) spans.splice(i, 2, l, lo, hi, r)
            else if (l < lo) spans[i + 1] = lo
            else if (r > hi) spans[i] = hi
            else spans.splice(i, 2)
          }
          if (!spans.length) return
        }
      }
    const at = (t: number): Point =>
      t === 0
        ? p
        : t === 1
          ? q
          : [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]
    for (let j = 0; j < spans.length; j += 2)
      if ((spans[j + 1] - spans[j]) * Math.max(right - left, bottom - top) > 0.07)
        result.push([at(spans[j]), at(spans[j + 1])])
  }
  // A panel sample queries just one cell, using the same projected triangle
  // index as line clipping. The sign selects the front or back of the shell.
  function surface(x: number, y: number, sign: number) {
    let z = -Infinity
    const p: Point = [x, y, 0]
    for (const { a, b, c, det: d, left, right, top, bottom } of bins.get(bin(y) * 1024 + bin(x)) ?? []) {
      if (x < left || x > right || y < top || y > bottom) continue
      const u = det(a, p, c) / d,
        v = det(a, b, p) / d
      if (u >= 0 && v >= 0 && u + v <= 1)
        z = Math.max(z, sign * (a[2] * (1 - u - v) + b[2] * u + c[2] * v))
    }
    return z
  }
  return { add, visible, surface }
}
