import { gamepads, type Pad } from './devices/catalog.js'
import type { Point } from './projection.js'
import { sweep } from './geometry/surfaces.js'
import { profiles } from './geometry/stick-profiles.js'

export const isCompactStick = (pad: Pad) => gamepads[pad].layout.startsWith('handheld')
// Both packs supply a calibrated tip. Revolve the same meridian after
// fitting the shell so the cap stays circular under anisotropic scaling.
export function thumbstick(pad: Pad, [x, y, z]: Point, r: number) {
  const { layout } = gamepads[pad]
  const compact = isCompactStick(pad)
  const p =
    layout === 'handheld-2'
      ? profiles['joy-con-2']
      : compact
        ? profiles['joy-con']
        : (profiles[pad as keyof typeof profiles] ?? profiles.xbox)
  const circle = (radius: number, d: number, cx = x, cy = y, n = 32): Point[] =>
    Array.from({ length: n }, (_, j) => {
      const a = (j * 2 * Math.PI) / n
      return [cx + radius * Math.cos(a), cy + radius * Math.sin(a), z + d]
    })
  const rows = p.map(([a, d]) => circle((a * r) / 100, (d * r) / 100))
  const grip: Point[][] = []
  const loop = (row: Point[]) => grip.push([...row, row[0]])
  if (pad !== 'dualshock-3') loop(rows[1])
  for (const i of [0, 8, 16, 24]) {
    if (compact) grip.push([rows[1][i], rows[2][i]])
    if (pad === 'xbox-360') {
      const [cx, cy] = rows[2][i]
      loop(circle(r * 0.06, -0.1, cx, cy, 8))
    }
  }
  return { rows, grip }
}

export function stickParts(pad: Pad, id: string, tip: Point, r: number) {
  const { rows, grip } = thumbstick(pad, tip, r)
  // The shared waist keeps the fixed shaft flush with the clickable cap.
  const boot = sweep(rows.slice(7))
  boot.name = 'boot'
  return [boot, { ...sweep(rows.slice(0, 8)), id, grip }]
}
