import { visibleContours } from './geometry/occlusion.js'
import { shoulderLegend, triggerSlope } from './legend.js'
import { fmt, smooth, xy, type Point, type Project } from './projection.js'
import type { Component } from './models.js'
import { esc } from './renderers/xml.js'
import type { Paint } from './renderers/input.js'
import { projectPart } from './geometry/trigger.js'
import { motionPart } from './geometry/surfaces.js'
import type { KeyShape } from './boards.js'

import { visibility, type Segment } from './geometry/visibility.js'
import { hull, plane } from './geometry/plane.js'
function join(lines: Segment[]) {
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
        const next = byPoint.get(k)?.find((l) => !used.has(l))
        if (!next) break
        used.add(next)
        chain.push(hash(next[0]) === k ? next[1] : next[0])
      }
      chain.reverse()
    }
    const loop = chain.length > 3 && hash(chain[0]) === hash(chain.at(-1)!)
    // Suppress sub-stroke specks from tangencies, including short closed loops.
    if (loop && !chain.some((p) => Math.hypot(p[0] - chain[0][0], p[1] - chain[0][1]) >= 1.25)) continue
    if (chain.length === 2) path += 'M' + xy(chain[0]) + 'L' + xy(chain[1])
    else path += smooth(loop ? chain.slice(0, -1) : chain, loop)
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
export function drawModel(
  { parts, lines: details }: { parts: Component[]; lines: Point[][] },
  project: Project,
  direction: Project,
  keys: KeyShape[],
  bound: Set<KeyShape>,
  facing: number,
  top: number,
  paint: Pick<Paint, 'travel' | 'projected'>,
  moving = false,
) {
  const depth = visibility()
  const extent: Point[] = []
  const projected = parts.map((source) => {
    const part = moving ? motionPart(source) : source
    const { faces, id } = part
    const { points, t } = projectPart(part, project, id === 'lt' || id === 'rt' ? paint.travel(id) : 0)
    extent.push(...points)
    const winding = []
    for (let i = 0; i < faces.length; i += 3)
      winding.push(depth.add(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], part))
    return { part, points, winding, t }
  })
  // Retain edge-on faces at axial views. A zero-area neighbor can carry the entire rim.
  const grips = new Map<string, string>()
  const strokes = new Map<string, Segment[]>()
  for (const { part, points, winding } of projected) {
    const { id, edges } = part
    const lines = strokes.get(id) ?? []
    strokes.set(id, lines)
    if (id === 'lt' || id === 'rt') continue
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
      if (
        (!id || (moving && (id === 'lb' || id === 'rb'))) &&
        b !== -1 &&
        !edges[i + 4] &&
        winding[a] * winding[b] > 0
      )
        continue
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
    const active = bound.has(k)
    let shape: string
    if (contours && target) shape = triggerArt(direction, contours, k.legend, target.t)
    else {
      const size = Math.min(16, k.w * 0.48, k.h * 0.54, width * 0.72, height * 0.72)
      const legend =
        id === 'rb' || id === 'lb'
          ? top > 0.48
            ? shoulderLegend(direction, polygon, k.legend, 16, Math.PI / 2)
            : ''
          : facing > 0.37 && size > 8 && k.legend
            ? `<text transform="${plane(direction, [(left + right) / 2, (lo + hi) / 2, 0])}" dy=".34em" font-size="${fmt(size)}" font-weight="550" stroke="none" fill="currentColor">${esc(k.legend)}</text>`
            : ''
      const groove = grips.get(id)
      const rim = groove
        ? `<path d="${groove}" stroke-width="1.45" stroke="currentColor" fill="none"/>`
        : ''
      shape = `<path d="${smooth(polygon, true)}"/>` + rim + legend
    }
    const control = paint.projected(id, active, 'mesh', active ? 2 : 1.35, shape)
    controls.push({ depth: Math.max(...pts.map((p) => p[2])), control })
  }
  return {
    art: `<g stroke-width="1.45">${art}${controls
      .sort((a, b) => a.depth - b.depth)
      .map((l) => l.control)
      .join('')}</g>`,
    visible,
    projected,
    extent,
  }
}
