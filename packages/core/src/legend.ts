import { fmt, rad, type Project, type Point } from './projection.js'

// Intersect a vertical line in label space with a projected contour.
function span(contour: Point[], x: number) {
  let top = Infinity,
    bottom = -Infinity
  let prev = contour.at(-1)!
  for (const p of contour) {
    if (prev[0] < x !== p[0] < x) {
      const y = prev[1] + ((p[1] - prev[1]) * (x - prev[0])) / (p[0] - prev[0])
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    prev = p
  }
  return [top, bottom]
}
// A projected shoulder can fold back along the side of the cap. A single
// min/max span then includes empty space between two disjoint intervals.
function inside(outline: Point[], x: number, y: number) {
  let contained = false,
    prev = outline.at(-1)!
  for (const p of outline) {
    if (p[1] > y !== prev[1] > y && x < p[0] + ((prev[0] - p[0]) * (y - p[1])) / (prev[1] - p[1]))
      contained = !contained
    prev = p
  }
  return contained
}

// A top-edge inscription spans X/Z. The shallow slope of the rear pad
// follows the lever down the grip. Both rotate about the same pin as the cap.
export const triggerSlope = (top: boolean, travel: number) => (top ? Math.PI / 2 : 10 * rad) - travel

// Fit in unprojected type coordinates. Preserving both projected tangents
// keeps the width, height and shear of the inscription tied to the hardware.
export function shoulderLegend(
  project: Project,
  outline: Point[],
  name: string,
  size: number,
  slope: number,
  rim?: Point[],
  bumper?: Point[],
) {
  const [x0, y0] = project([0, 0, 0]),
    [x1, y1] = project([1, 0, 0]),
    [x2, y2] = project([0, Math.cos(slope), Math.sin(slope)])
  const a = x1 - x0,
    b = y1 - y0,
    c = x2 - x0,
    d = y2 - y0,
    det = a * d - b * c
  if (det < 0.2 || !outline.length || !name) return ''
  const align = ([x, y]: Point): Point => [(d * x - c * y) / det, (a * y - b * x) / det, 0]
  const face = outline.map(align)
  const lipEdge = rim ? rim.map(align) : face
  const barEdge = bumper?.map(align)
  const xs = face.map((p) => p[0]),
    edge = lipEdge.map((p) => p[0])
  const left = Math.max(Math.min(...xs), Math.min(...edge))
  const right = Math.min(Math.max(...xs), Math.max(...edge))
  let mid = (left + right) / 2
  const room = (x: number) => {
    const [top, bottom] = span(face, x)
    if (!rim) return [top, bottom]
    const [lo, hi] = span(lipEdge, x)
    return [Math.max(top, lo, barEdge ? span(barEdge, x)[1] : -Infinity), Math.min(bottom, hi)]
  }
  // Weight the center toward the broad part of the visible face.
  let area = 0,
    moment = 0
  for (let i = 1; i < 16; i++) {
    const x = left + ((right - left) * i) / 16
    const [top, bottom] = room(x)
    const height = Math.max(0, bottom - top)
    area += height
    moment += height * x
  }
  if (area) mid = moment / area
  for (let font = size; font >= 7; font -= 1) {
    let best = -Infinity,
      anchor: Point | undefined
    for (const offset of [0, -0.07, 0.07, -0.14, 0.14, -0.21, 0.21]) {
      const x = mid + (right - left) * offset
      const l = room(x - font * 0.82),
        m = room(x),
        r = room(x + font * 0.82)
      const top = Math.max(l[0], m[0], r[0]),
        bottom = Math.min(l[1], m[1], r[1])
      if (bottom - top < font + 3) continue
      const score = bottom - top - Math.abs(x - mid) * 0.85
      if (score <= best) continue
      const y = (top + bottom) / 2
      if (
        ![-0.81, -0.4, 0, 0.4, 0.81].every((u) =>
          [-0.47, 0, 0.47].every((v) => {
            const a = x + font * u,
              b = y + font * v
            return inside(face, a, b) && inside(lipEdge, a, b)
          }),
        )
      )
        continue
      best = score
      anchor = [a * x + c * y, b * x + d * y, 0]
    }
    if (anchor) {
      const matrix = [a, b, c, d].map((n) => +n.toFixed(5)).concat(fmt(anchor[0]), fmt(anchor[1]))
      return `<text dy=".34em" font-size="${fmt(font)}" font-weight="610" transform="matrix(${matrix.join(' ')})" fill="currentColor" stroke="none">${name}</text>`
    }
  }
  return ''
}
