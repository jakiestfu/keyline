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
export function smooth(points: Point[], closed = false, radius = 4) {
  const last = points.length - 1
  // Limit the rounding radius. A straight edge can span the entire display
  // of a handheld, so its midpoint is too far from the corner to be a join.
  const tangent = (p: Point, q: Point) => {
    const t = Math.min(0.5, radius / Math.hypot(q[0] - p[0], q[1] - p[1]))
    return xy([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1]), 0])
  }
  let d = 'M' + (closed ? tangent(points[0], points[last]) : xy(points[0]))
  for (let i = closed ? 0 : 1; i < (closed ? points.length : last); i++) {
    const p = points[i],
      prev = points[i - 1] ?? points[last],
      next = points[i + 1] ?? points[0]
    if (i > 0 && Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 2 * radius) d += 'L' + tangent(p, prev)
    d += 'Q' + xy(p) + ' ' + tangent(p, next)
  }
  return d + (closed ? 'Z' : 'L' + xy(points[last]))
}
