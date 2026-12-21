import { depth, rim, disc, split } from './rocker-profile.js'
import { extent, sweep, type Component } from './surfaces.js'
import type { KeyShape } from '../boards.js'
import type { Point } from '../projection.js'

export const directions = ['up', 'right', 'down', 'left'] as const
export const directionIndex = (id: string) => directions.findIndex((d) => d === id)

// The four exposed Sony caps point inwards. Imported models already
// include these surfaces. Use the same taper on the lightweight model.
export function splitCap(id: string, [x, y, z]: Point, size: number) {
  const turn = directionIndex(id)
  const s = size / 32
  return sweep(
    [z, z + depth].map((d) =>
      split.map(([u, v]): Point => [x - s * [u, -v, -u, v][turn], y + s * [v, u, -v, -u][turn], d]),
    ),
  )
}

// The center fan closes the cross. On circular pads four extra corner
// vertices separate the cardinal arms from the diagonal thumb surfaces.
export function rocker(
  keys: Component[],
  style: Extract<KeyShape['dpad'], 'cross' | 'disc' | 'dish'>,
): Component {
  const points = keys.flatMap((p) => p.points)
  const x = extent(points, 0),
    y = extent(points, 1),
    z = extent(points, 2)
  const circular = style !== 'cross'
  const profile = circular ? disc : rim
  const n = profile.length
  const center = z.min + (style === 'dish' ? 5 : 0)
  // The 360 socket is ~90 units across in the 600-unit model. The
  // molded disc overhangs that seat, hiding its lip in front projection.
  const size = style === 'disc' ? 94 : Math.min(x.size, y.size)
  const at = ([u, v]: readonly [number, number], d: number): Point => [
    x.center - (u * (circular ? size : x.size)) / 88,
    y.center + (v * (circular ? size : y.size)) / 88,
    d,
  ]
  const back = z.min + Math.max(depth, z.size)
  const vertices: Point[] = [
    ...profile.map((p, i) => at(p, z.min + (style === 'disc' && i % 9 > 4 ? 4 : 0))),
    ...profile.map((p) => at(p, back)),
    [x.center, y.center, center],
    [x.center, y.center, back],
  ]
  const faces: number[] = []
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    faces.push(2 * n + 1, j + n, i + n, i, i + n, j + n, i, j + n, j)
    if (!circular) faces.push(2 * n, i, j)
  }
  const regions = directions.map((id, i) => {
    if (!circular) return { id, vertices: Array.from({ length: 6 }, (_, k) => (i * 5 + k) % n) }
    const a = 2 * n + 2 + i,
      b = 2 * n + 2 + ((i + 1) % 4)
    vertices.push(at(rim[i * 5], center))
    const start = i * 9
    for (let k = 0; k < 9; k++) faces.push(k < 4 ? a : b, start + k, (start + k + 1) % n)
    faces.push(a, start + 4, b, 2 * n, a, b)
    return { id, vertices: [a, start, start + 1, start + 2, start + 3, start + 4, b] }
  })
  return {
    id: '',
    name: 'rocker',
    points: vertices,
    faces,
    regions,
    ring: circular ? n : undefined,
    edges: [],
    sweep: 0,
    pivot: vertices[2 * n],
  }
}
