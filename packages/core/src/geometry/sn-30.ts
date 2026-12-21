import { loft, type Section } from '../projection.js'

// Measurements in a 600-unit front view. The two switches share a 32 mm
// wide channel. The rear one wraps a short distance around the case.
const sn30Center = 172
export function sn30Switch(side: number, trigger: boolean) {
  const top = trigger ? 9 : -28
  const bottom = trigger ? 51 : -4
  const y = trigger ? 4 : 0
  // Stations run from the USB side out to the rounded end of the controller.
  // The front edge follows the curve of the case, including the outer roll.
  const rows: Section[] = [
    [-65, y + 8, 24, top + 4, bottom - 6],
    [-62, y + 2, 25, top + 1, bottom - 2],
    [-55, y, 26, top, bottom],
    [6, y, 26, top, bottom],
    [33, y + 2, 28, top, bottom - 1],
    [49, y + 6, 30, top, bottom - (trigger ? 5 : 1)],
    [60, y + 12, 33, top + 2, bottom - (trigger ? 13 : 2)],
    [65, y + 17, 36, top + 6, bottom - (trigger ? 16 : 5)],
  ]
  // Leave clearance under the bumper at both ends of the stroke.
  if (trigger) for (const row of rows) row[2] -= 5
  return loft(rows, 0.38, ([u, v, z]) => [side * (sn30Center + u), v, z], 3)
}
