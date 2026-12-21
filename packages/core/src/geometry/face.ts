import type { KeyShape } from '../boards.js'
import type { Point } from '../projection.js'
import { profiles } from './face-profiles.js'
import { sweep } from './surfaces.js'

// Use the same circle samples in Node and native JS engines. Tiny differences
// at the skirt can change which edge starts a clipped contour.
const circle = Array.from({ length: 24 }, (_, i) => {
  const a = (i * Math.PI) / 12
  return [+Math.cos(a).toFixed(10), +Math.sin(a).toFixed(10)]
})

// Seat each button on the local shell. Opposite samples define the plane of
// the legend. Only the skirt follows the individual triangles of the socket.
export function faceButton(
  key: KeyShape,
  width: number,
  profile: keyof typeof profiles,
  surface: (x: number, y: number, sign: number) => number,
) {
  const r = key.w / 2
  const x = width / 2 - key.x - r,
    y = key.y + r
  const z = -surface(x, y, -1)
  if (!Number.isFinite(z)) return
  const seat = (u: number, v: number) => {
    const d = -surface(x + u, y + v, -1)
    return Number.isFinite(d) ? d : z
  }
  const top = z - key.faceHeight!
  const dx = (seat(r, 0) - seat(-r, 0)) / (2 * r)
  const dy = (seat(0, r) - seat(0, -r)) / (2 * r)
  const cap = sweep(
    profiles[profile].map(([radius, depth]) =>
      circle.map(([c, s]): Point => {
        const u = (r * radius * c) / 100,
          v = (r * radius * s) / 100
        return [x + u, y + v, depth === 100 ? seat(u, v) : top + u * dx + v * dy + (r * depth) / 100]
      }),
    ),
  )
  cap.id = key.id
  cap.name = 'face'
  cap.pivot = [x, y, top]
  cap.slope = [dx, dy]
  return cap
}
