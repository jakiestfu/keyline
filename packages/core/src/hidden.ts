import { directionIndex } from './geometry/rocker.js'
import { visibleContours } from './geometry/occlusion.js'
import { shoulderLegend, triggerSlope } from './legend.js'
import { fmt, smooth, xy, type Point, type Project } from './projection.js'
import type { Component } from './models.js'
import { esc } from './renderers/xml.js'
import type { Paint } from './renderers/input.js'
import { projectPart } from './geometry/trigger.js'
import { showStroke } from './geometry/surfaces.js'
import type { KeyShape } from './boards.js'

import { visibility, type Segment } from './geometry/visibility.js'
import { hull, plane } from './geometry/plane.js'
function join(lines: Segment[], radius?: number) {
  const byPoint = new Map<number, Segment[]>()
  const hash = ([x, y]: Point) => Math.round(x * 8) * 100000 + Math.round(y * 8)
  // Coincident outer edges are common where two pieces meet at an axial
  // view. A reverse duplicate would close a zero-area loop and truncate the rim.
  const unique: Segment[] = []
  for (const l of lines) {
    const a = hash(l[0]),
      b = hash(l[1])
    if (a === b || byPoint.get(a)?.some((s) => hash(s[0]) === b || hash(s[1]) === b)) continue
    unique.push(l)
    for (const p of l) {
      const k = hash(p),
        bucket = byPoint.get(k)
      if (bucket) bucket.push(l)
      else byPoint.set(k, [l])
    }
  }
  const used = new Set<Segment>()
  let path = ''
  for (const seg of unique) {
    if (used.has(seg)) continue
    used.add(seg)
    const chain = [...seg]
    for (let i = 0; i < 2; i++) {
      while (true) {
        const k = hash(chain.at(-1)!)
        const candidates = byPoint.get(k)!
        // Stop at a silhouette junction. Rounding back along a nearly
        // coincident edge would cut the tip off and open a visible gap.
        if (radius && candidates.length > 2) break
        const next = candidates.find((l) => !used.has(l))
        if (!next) break
        used.add(next)
        chain.push(hash(next[0]) === k ? next[1] : next[0])
      }
      chain.reverse()
    }
    const loop = chain.length > 3 && hash(chain[0]) === hash(chain.at(-1)!)
    // Suppress sub-stroke loops from tangencies.
    if (loop && !chain.some((p) => Math.hypot(p[0] - chain[0][0], p[1] - chain[0][1]) >= 1.25)) continue
    if (chain.length === 2) path += 'M' + xy(chain[0]) + 'L' + xy(chain[1])
    else path += smooth(loop ? chain.slice(0, -1) : chain, loop, radius)
  }
  return path
}
export function triggerArt(project: Project, contours: Point[][], name: string, t: number) {
  if (!contours.length) return ''
  const path = contours.map((c) => smooth(c, true)).join('')
  const top = project([0, -1, 0])[2],
    back = project([0, 0, 1])[2]
  const slope = triggerSlope(top > back * 1.25, t)
  const label = shoulderLegend(project, contours[0], name, 16, slope)
  return `<path d="${path}" fill-rule="evenodd"/>` + label
}
export function traceModel(
  { parts, lines: details }: { parts: Component[]; lines: Point[][] },
  project: Project,
  direction: Project,
  keys: KeyShape[],
  facing: number,
  top: number,
  travel: Paint['travel'],
) {
  const depth = visibility()
  const extent: Point[] = []
  const sign = (area: number) => (Math.abs(area) < 1e-7 ? 0 : Math.sign(area))
  const projected = parts.map((part) => {
    const { faces, id } = part
    const { points, t } = projectPart(part, project, id === 'lt' || id === 'rt' ? travel(id) : 0)
    extent.push(...points)
    const winding = []
    for (let i = 0; i < faces.length; i += 3)
      winding.push(sign(depth.add(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], part)))
    return { part, points, winding, t }
  })
  // Retain edge-on faces at axial views. A zero-area neighbor can carry the entire rim.
  let art = ''
  const grips = new Map<string, string>()
  const strokes = new Map<string, Segment[]>()
  for (const { part, points, winding } of projected) {
    if (!showStroke(part.strokes, facing)) continue
    const { id, edges } = part
    // Smooth the housing separately so the small controls keep crisp edges.
    const lines = part.rounding ? [] : (strokes.get(id) ?? [])
    if (!part.rounding) strokes.set(id, lines)
    if (id === 'lt' || id === 'rt') continue
    // The handheld cases are convex envelopes. An edge-on face has no
    // projected area, so take the projected hull even at exact axial views.
    if (['console', 'leftside', 'rightside', 'envelope'].includes(part.name)) {
      const rim = hull(points)
      for (let j = 0; j < rim.length; j++) depth.visible(rim[j], rim[(j + 1) % rim.length], lines, part)
      continue
    }
    if (part.regions && facing > 0.04) {
      // A dish has one continuous outside rim. Only the two edges
      // running inward from each arm belong to its facet seams.
      if (part.ring && facing > 0.5)
        for (let i = 0; i < part.ring; i++)
          depth.visible(points[i], points[(i + 1) % part.ring], lines, part)
      const seams: Segment[] = []
      for (const { id, vertices } of part.regions) {
        const spans: Segment[] = []
        for (let i = 1; i < vertices.length; i++) {
          const offset = spans.length
          depth.visible(points[vertices[i - 1]], points[vertices[i]], spans, part)
          if (part.ring && (i === 1 || i === vertices.length - 1)) seams.push(...spans.slice(offset))
        }
        strokes.set(id, spans)
        // On a cross, the arms themselves form the exposed rim.
        if (!part.ring && facing > 0.5) lines.push(...spans)
      }
      if (seams.length) art += `<path d="${join(seams)}" fill="none"/>`
      if (facing > 0.5) continue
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
      // Internal triangulation cannot contribute to an outline. Preserve
      // the edge-on boundary at an exact axial camera.
      if (b !== -1 && !edges[i + 4] && winding[a] === winding[b]) continue
      depth.visible(points[edges[i]], points[edges[i + 1]], lines)
    }
    if (part.rounding) art += `<path d="${join(lines, part.rounding)}" fill="none"/>`
  }
  const skin = strokes.get('') ?? []
  strokes.set('', skin)
  for (const path of details) {
    let prev = project(path[0])
    for (let i = 1; i < path.length; i++) {
      const next = project(path[i])
      depth.visible(prev, next, skin)
      prev = next
    }
  }
  const visible = new Map<string, KeyShape>()
  const controls = []
  for (const [id, lines] of strokes) {
    const trigger = id === 'lt' || id === 'rt'
    if (!trigger && !lines.length) continue
    const k = keys.find((k) => k.id === id)
    const d = k ? '' : join(lines)
    const outline = `<path d="${d}" fill="none"/>`
    if (!k) {
      if (d) art += outline
      continue
    }
    const target = trigger ? projected.find((q) => q.part.id === id) : undefined
    // Hidden spans must stay empty even when a grip splits a trigger into
    // multiple visible regions. A convex cover would paint over the housing.
    const contours = target ? visibleContours(target, projected) : undefined
    const pts = contours ? contours.flat() : lines.flat()
    const polygon = contours ? contours[0] : hull(pts)
    if (!polygon || polygon.length < 3) continue
    const x = pts.map((v) => v[0]),
      y = pts.map((v) => v[1]),
      left = Math.min(...x),
      right = Math.max(...x),
      lo = Math.min(...y),
      hi = Math.max(...y)
    const width = right - left,
      height = hi - lo
    if (width < 4 || height < 4) continue
    visible.set(id, { ...k, x: left, y: lo, w: width, h: height })
    let shape: string,
      marker = ''
    if (contours && target) shape = triggerArt(direction, contours, k.legend, target.t)
    else if (k.dpad) {
      const center: Point = [(left + right) / 2, (lo + hi) / 2, 0]
      const angle = directionIndex(id) * 90
      const inset = polygon.map(
        ([x, y, z]): Point => [
          center[0] + (x - center[0]) * 0.92,
          center[1] + (y - center[1]) * 0.92,
          z,
        ],
      )
      const split = k.dpad === 'split'
      shape =
        split || k.dpad === 'buttons'
          ? `<path d="${smooth(polygon, true)}"/>`
          : `<path stroke="none" d="${smooth(inset, true)}"/>`
      if (facing > 0.2)
        marker = `<path transform="${plane(direction, center)} rotate(${angle})" ${split ? 'd="M-5 2L0 -3L5 2" stroke="currentColor" fill="none"' : 'd="M-4 3L0 -3L4 3Z" fill="currentColor" stroke="none"'}/>`
      if (!k.unmarked) {
        shape += marker
        marker = ''
      }
    } else {
      const size = Math.min(16, k.w * 0.48, k.h * 0.54, width * 0.72, height * 0.72)
      const legend =
        id === 'rb' || id === 'lb'
          ? top > 0.48
            ? shoulderLegend(direction, polygon, k.legend, 16, Math.PI / 2)
            : ''
          : facing > 0.37 && k.symbol
            ? `<g transform="${plane(direction, [(left + right) / 2, (lo + hi) / 2, 0])}"><path d="${k.symbol}" stroke="currentColor" fill="none"/></g>`
            : facing > 0.37 && size > 8 && k.legend
              ? `<text transform="${plane(direction, [(left + right) / 2, (lo + hi) / 2, 0])}" dy=".34em" font-size="${fmt(size)}" font-weight="550" stroke="none" fill="currentColor">${esc(k.legend)}</text>`
              : ''
      const groove = grips.get(id)
      const rim = groove
        ? `<path d="${groove}" stroke-width="1.45" stroke="currentColor" fill="none"/>`
        : ''
      shape = `<path d="${smooth(polygon, true)}"/>` + rim + legend
    }
    controls.push({ depth: Math.max(...pts.map((p) => p[2])), key: k, shape, marker })
  }
  return {
    shell: `<g stroke-width="1.45">${art}</g>`,
    controls: controls.sort((a, b) => a.depth - b.depth),
    visible,
    projected,
    extent,
  }
}
