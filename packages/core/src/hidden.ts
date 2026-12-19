import { shoulderLegend, triggerSlope } from './legend.js'
import { fmt, smooth, xy, type Point, type Project } from './projection.js'
import type { Component } from './models.js'
import { pressure } from './shoulders.js'
import type { Options } from './model.js'
import type { KeyShape } from './boards.js'

type Segment = [Point, Point]
type Face = {
  owner: Component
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
const det = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
const bin = (v: number) => Math.floor(v / 24)
// Projected depth is linear across an orthographic triangle. Intersect the
// edge with three barycentric half-planes and a fourth, the depth plane.
// Returned spans are vector coordinates, independent of output resolution.
function scene() {
  const bins = new Map<number, Face[]>()
  let stamp = 0
  function add(a: Point, b: Point, c: Point, owner: Component) {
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
  function visible(p: Point, q: Point, result: Segment[], skip?: Component) {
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
  return { add, visible }
}
function join(lines: Segment[]) {
  const byPoint = new Map<number, Segment[]>()
  const hash = ([x, y]: Point) => Math.round(x * 8) * 100000 + Math.round(y * 8)
  for (const l of lines)
    for (const p of l) {
      const k = hash(p),
        bucket = byPoint.get(k)
      if (bucket) bucket.push(l)
      else byPoint.set(k, [l])
    }
  const used = new Set<Segment>()
  let path = ''
  for (const seg of lines) {
    if (used.has(seg)) continue
    used.add(seg)
    const chain = [...seg]
    for (let i = 0; i < 2; i++) {
      while (true) {
        const k = hash(chain.at(-1)!)
        const next = byPoint.get(k)?.find((l) => !used.has(l))
        if (!next) break
        used.add(next)
        chain.push(hash(next[0]) === k ? next[1] : next[0])
      }
      chain.reverse()
    }
    const loop = chain.length > 3 && hash(chain[0]) === hash(chain.at(-1)!)
    if (chain.length === 2 && Math.hypot(chain[0][0] - chain[1][0], chain[0][1] - chain[1][1]) < 1.8)
      continue
    if (chain.length === 2) path += 'M' + xy(chain[0]) + 'L' + xy(chain[1])
    else path += smooth(loop ? chain.slice(0, -1) : chain, loop)
  }
  return path
}
function hull(pts: Point[]) {
  const list = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = () => {
    const s: Point[] = []
    for (const p of list) {
      // Projected points on one edge can differ by a few ulps across JS
      // engines. Treat near-zero turns as collinear before curve smoothing.
      while (s.length > 1 && det(s.at(-2)!, s.at(-1)!, p) <= 1e-9) s.pop()
      s.push(p)
    }
    s.pop()
    return s
  }
  const a = half()
  list.reverse()
  return a.concat(half())
}
const pathOf = (polygon: Point[]) => `<path d="${smooth(polygon, true)}"/>`
export function drawModel(
  { parts, lines: details }: { parts: Component[]; lines: Point[][] },
  project: Project,
  options: Options,
  keys: KeyShape[],
  bound: Set<KeyShape>,
  facing: number,
  top: number,
) {
  const depth = scene()
  const extent: Point[] = []
  const projected = parts.map((part) => {
    const { faces, id, pivot } = part
    const travel =
      id === 'lt' || id === 'rt' ? pressure(id, options.triggers, options.pressed?.includes(id)) : 0
    const t = part.sweep * travel
    const push = part.name === 'digital' ? 6 * travel : 0
    const c = Math.cos(t),
      s = Math.sin(t)
    const points = part.points.map(([x, y, z]) =>
      project(
        t
          ? [
              x,
              pivot[1] + (y - pivot[1]) * c + (z - pivot[2]) * s,
              pivot[2] - (y - pivot[1]) * s + (z - pivot[2]) * c,
            ]
          : [x, y, z - push],
      ),
    )
    extent.push(...points)
    const winding = []
    for (let i = 0; i < faces.length; i += 3)
      winding.push(depth.add(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], part))
    return { part, points, winding, t }
  })
  const grips = new Map<string, string>()
  const strokes = new Map<string, Segment[]>()
  for (const { part, points, winding } of projected) {
    const { id, edges } = part
    const lines = strokes.get(id) ?? []
    strokes.set(id, lines)
    // The handheld cases are convex envelopes. An edge-on face has no
    // projected area, so take the projected hull even at exact axial views.
    if (['console', 'leftside', 'rightside', 'envelope'].includes(part.name)) {
      const rim = hull(points)
      for (let j = 0; j < rim.length; j++) depth.visible(rim[j], rim[(j + 1) % rim.length], lines, part)
      continue
    }
    if (part.grip) {
      // Each cut starts on the ring. Keep the paths separate so smoothing
      // never rounds the groove into the first cut at their shared vertex.
      let grooves = ''
      if (facing > 0.14)
        for (const row of part.grip) {
          const seams: Segment[] = []
          const path = row.map(project)
          for (let i = 1; i < path.length; i++) depth.visible(path[i - 1], path[i], seams)
          grooves += join(seams)
        }
      grips.set(id, grooves)
    }
    for (let i = 0; i < edges.length; i += 5) {
      const a = edges[i + 2],
        b = edges[i + 3]
      // The crown is convex. Interior edges cannot change its projected hull.
      if (part.grip && b !== -1 && winding[a] > 1e-7 === winding[b] > 1e-7) continue
      if (!id && b !== -1 && !edges[i + 4] && winding[a] * winding[b] > 0) continue
      depth.visible(points[edges[i]], points[edges[i + 1]], lines)
    }
  }
  const skin = strokes.get('') ?? []
  for (const path of details) {
    let prev = project(path[0])
    for (let i = 1; i < path.length; i++) {
      const next = project(path[i])
      depth.visible(prev, next, skin)
      prev = next
    }
  }
  const visible = new Map<string, KeyShape>()
  let art = ''
  const controls = []
  for (const [id, lines] of strokes) {
    if (!lines.length) continue
    const k = keys.find((k) => k.id === id)
    const d = k ? '' : join(lines)
    const outline = `<path d="${d}" fill="none"/>`
    if (!k) {
      if (d) art += outline
      continue
    }
    const pts = lines.flat(),
      polygon = hull(pts)
    if (polygon.length < 3) continue
    const x = pts.map((v) => v[0]),
      y = pts.map((v) => v[1]),
      left = Math.min(...x),
      right = Math.max(...x),
      lo = Math.min(...y),
      hi = Math.max(...y)
    const width = right - left,
      height = hi - lo
    visible.set(id, { ...k, x: left, y: lo, w: width, h: height })
    if (width < 4 || height < 4) {
      visible.delete(id)
      continue
    }
    const active = bound.has(k)
    const shoulder = ['rt', 'lt', 'rb', 'lb'].includes(id)
    const size = Math.min(16, width * 0.48, height * 0.52)
    const show = shoulder ? top > 0.48 || (-facing > 0.6 && id.endsWith('t')) : facing > 0.37
    const legend =
      shoulder && show
        ? shoulderLegend(
            project,
            polygon,
            k.legend,
            16,
            id.endsWith('t')
              ? triggerSlope(top > -facing * 1.25, projected.find((q) => q.part.id === id)!.t)
              : Math.PI / 2,
          )
        : !shoulder && show && size > 8 && k.legend
          ? `<text x="${fmt((left + right) / 2)}" y="${fmt((lo + hi) / 2)}" dy=".34em" font-size="${fmt(size)}" font-weight="550" stroke="none" fill="currentColor">${k.legend}</text>`
          : ''
    const groove = grips.get(id)
    const fill = pathOf(polygon)
    let rim = groove ? `<path d="${groove}" stroke-width="1.45" stroke="currentColor" fill="none"/>` : ''
    if (groove === undefined && (id === 'ls' || id === 'rs')) {
      const ring = projected.find((q) => q.part.id === id && q.part.name.endsWith('_ring'))
      if (ring && facing > 0.1) {
        const edge = hull(ring.points)
        rim = `<path d="${smooth(edge, true)}" stroke-width="1.1" stroke="currentColor" fill="none"/>`
      }
    }
    const control = `<g data-input="${id}" data-kind="mesh" data-opacity="1" opacity="1"${active ? ' data-bound=""' : ''} stroke-width="${active ? 2 : 1.35}">${fill}${rim}${legend}</g>`
    controls.push({ depth: Math.max(...pts.map((p) => p[2])), control })
  }
  return {
    art: `<g stroke-width="1.45">${art}${controls
      .sort((a, b) => a.depth - b.depth)
      .map((l) => l.control)
      .join('')}</g>`,
    visible,
    extent,
  }
}
