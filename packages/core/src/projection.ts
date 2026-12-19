// Right-handed orthographic camera. Coordinates are measured across the back,
// down the grips and out of the rear shell, respectively.
export type Point = [number, number, number]
export const rad = Math.PI / 180
export const fmt = (v: number) => +v.toFixed(2)
export const xy = ([x, y]: Point) => fmt(x) + ' ' + fmt(y)
export function camera(yaw: number, tilt: number) {
  const s = Math.sin(yaw * rad),
    c = Math.cos(yaw * rad),
    st = Math.sin(tilt * rad),
    ct = Math.cos(tilt * rad)
  return ([x, y, z]: Point): Point => [
    c * x - s * z,
    ct * y + st * (s * x + c * z),
    ct * (s * x + c * z) - st * y,
  ]
}
// Orbit around the table normal before elevating the camera. Turning the
// controller in the plane keeps vertical edges vertical at either shoulder.
export function tableCamera(yaw: number, elevation: number) {
  const s = Math.sin(yaw * rad),
    c = Math.cos(yaw * rad)
  const project = camera(0, 90 + elevation)
  return ([x, y, z]: Point) => project([c * x + s * y, c * y - s * x, z])
}
export type Project = ReturnType<typeof camera>
// A stack of rounded rectangular sections. The first component is the axis of
// the loft. Each subsequent pair gives the extent on one perpendicular axis.
export type Section = [number, number, number, number, number]
export function loft(stations: Section[], roundness: number, project: Project, steps = 4) {
  const rings: Point[][] = []
  const n = 32
  const arc = (v: number) => Math.sign(v) * Math.abs(v) ** roundness
  const corners = Array.from({ length: n }, (_, j) => [
    arc(Math.cos((j * 2 * Math.PI) / n)),
    arc(Math.sin((j * 2 * Math.PI) / n)),
  ])
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[Math.max(0, i - 1)],
      b = stations[i],
      c = stations[i + 1],
      d = stations[Math.min(i + 2, stations.length - 1)]
    for (let j = 0; j < steps || (i === stations.length - 2 && j === steps); j++) {
      const t = j / steps
      const [u, low, high, back, front] = b.map((v, k) => {
        // Monotone Hermite interpolation keeps rounded tips inside their envelope.
        const delta = c[k] - v
        const slope = (x: number) => (x * delta > 0 ? (2 * x * delta) / (x + delta) : 0)
        return (
          v +
          t * t * (3 - 2 * t) * delta +
          t * (1 - t) * ((1 - t) * slope(v - a[k]) - t * slope(d[k] - c[k]))
        )
      })
      rings.push(
        corners.map(([x, y]) =>
          project([u, low + ((high - low) * (x + 1)) / 2, back + ((front - back) * (y + 1)) / 2]),
        ),
      )
    }
  }
  return rings
}
const cross = ([x, y]: Point, b: Point, c: Point) => (b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)
export function smooth(points: Point[], closed = false) {
  const last = points.length - 1
  // Limit the rounding radius. A straight edge can span the entire display
  // of a handheld, so its midpoint is too far from the corner to be a join.
  const tangent = (p: Point, q: Point) => {
    const t = Math.min(0.5, 4 / Math.hypot(q[0] - p[0], q[1] - p[1]))
    return xy([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), 0])
  }
  let d = 'M' + (closed ? tangent(points[0], points[last]) : xy(points[0]))
  for (let i = closed ? 0 : 1; i < (closed ? points.length : last); i++) {
    const p = points[i],
      prev = points[i - 1] ?? points[last],
      next = points[i + 1] ?? points[0]
    if (i > 0 && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 8) d += 'L' + tangent(p, prev)
    d += 'Q' + xy(p) + ' ' + tangent(p, next)
  }
  return d + (closed ? 'Z' : 'L' + xy(points[last]))
}
// For each closed solid, only edges where the projected winding changes can
// be silhouettes. Clip these against the projected surface, then reconnect
// surviving spans into paths. No pixel buffer, DOM or device resolution.
export function silhouette(rings: Point[][], outline?: Point[]) {
  const n = rings[0].length,
    v = rings.flat()
  const edges = new Map<number, number>()
  const faces: Point[][] = []
  function face(i: number, j: number, k: number) {
    if (cross(v[i], v[j], v[k]) <= 1e-8) return
    faces.push([v[i], v[j], v[k]])
    function edge(a: number, b: number) {
      if (!edges.delete(b * v.length + a)) edges.set(a * v.length + b, b)
    }
    edge(i, j)
    edge(j, k)
    edge(k, i)
  }
  for (let i = 0; i < v.length - n; i++) {
    const j = i % n === n - 1 ? i + 1 - n : i + 1
    face(i, j, i + n)
    face(j, j + n, i + n)
  }
  for (let j = 1; j < n - 1; j++) {
    face(0, j + 1, j)
    const k = v.length - n
    face(k, k + j, k + j + 1)
  }
  const segments: [Point, Point][] = []
  const boxes = faces.map(([a, b, c]) => [
    Math.min(a[0], b[0], c[0]),
    Math.min(a[1], b[1], c[1]),
    Math.max(a[0], b[0], c[0]),
    Math.max(a[1], b[1], c[1]),
  ])
  // Index faces by their vertical span for narrow silhouette queries.
  const bins = new Map<number, number[]>()
  boxes.forEach((b, i) => {
    for (let row = Math.floor(b[1] / 16); row <= Math.floor(b[3] / 16); row++) {
      if (!bins.has(row)) bins.set(row, [])
      bins.get(row)!.push(i)
    }
  })
  const seen = new Int32Array(faces.length)
  let stamp = 0
  for (const [key, j] of edges) {
    const a = v[Math.floor(key / v.length)],
      b = v[j]
    const x0 = Math.min(a[0], b[0]),
      x1 = Math.max(a[0], b[0]),
      y0 = Math.min(a[1], b[1]),
      y1 = Math.max(a[1], b[1])
    let spans = [[0, 1]]
    stamp++
    for (let row = Math.floor(y0 / 16); row <= Math.floor(y1 / 16) && spans.length; row++)
      for (const f of bins.get(row) ?? []) {
        if (!spans.length) break
        if (seen[f] === stamp) continue
        seen[f] = stamp
        const box = boxes[f]
        if (x1 < box[0] || x0 > box[2] || y1 < box[1] || y0 > box[3]) continue
        const tri = faces[f]
        let lo = 0,
          hi = 1
        for (let k = 0; k < 3; k++) {
          const p = tri[k],
            q = tri[(k + 1) % 3],
            u = cross(p, q, a),
            w = cross(p, q, b)
          if (u <= 1e-7 && w <= 1e-7) {
            hi = -1
            break
          }
          if (u < 0) lo = Math.max(lo, u / (u - w))
          if (w < 0) hi = Math.min(hi, u / (u - w))
        }
        if (lo >= hi - 1e-8) continue
        const next: number[][] = []
        for (const [s, e] of spans) {
          if (lo > s) next.push([s, Math.min(e, lo)])
          if (hi < e) next.push([Math.max(s, hi), e])
        }
        spans = next
      }
    const at = (t: number): Point => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), 0]
    for (const [s, e] of spans) segments.push([at(s), at(e)])
  }
  const dist = (a: Point, b: Point) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
  let path = ''
  while (segments.length) {
    const [first, second] = segments.pop()!
    const loop = [first, second]
    let last = second
    while (segments.length && dist(first, last) > 1e-7) {
      let best = 0,
        gap = Infinity
      for (let j = 0; j < segments.length; j++) {
        const d = dist(last, segments[j][0])
        if (d < gap) {
          gap = d
          best = j
        }
      }
      if (gap > 0.01) break
      last = segments[best][1]
      segments.splice(best, 1)
      const p = loop[loop.length - 2],
        q = loop[loop.length - 1]
      if (Math.abs(cross(p, q, last)) < 0.035 * Math.sqrt(dist(p, last))) loop.pop()
      loop.push(last)
    }
    if (loop.length > 3) {
      const contour = loop.slice(0, -1)
      if (outline && contour.length > outline.length) outline.splice(0, outline.length, ...contour)
      path += smooth(contour, true)
    }
  }
  return path
}
