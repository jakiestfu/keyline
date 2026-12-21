import type { Pad } from '../devices/catalog.js'
import { loft, type Point, type Project, type Section } from '../projection.js'

export const isSwitch2 = (pad: Pad) =>
  pad === 'switch2' || pad === 'joycon2' || pad === 'switch2Handheld'

// Sections run from the inside edge toward the outside of each shoulder.
// The Joy-Con paddle turns down around the corner beside the release button.
// Both models use a short digital stroke, with no analog hinge.
const joyCon: Section[] = [
  [-35, 12, 38, 13, 42],
  [-31, 7, 45, 9, 52],
  [-19, 6, 47, 8, 57],
  [3, 9, 54, 8, 60],
  [24, 18, 77, 9, 59],
  [36, 29, 99, 11, 56],
  [47, 44, 107, 12, 50],
  [57, 66, 106, 16, 38],
  [62, 83, 100, 18, 28],
]
const pro: Section[] = [
  [-39, 14, 27, 27, 52],
  [-34, 8, 40, 23, 70],
  [-14, 6, 51, 22, 79],
  [14, 9, 55, 22, 83],
  [37, 16, 60, 22, 82],
  [58, 28, 63, 23, 74],
  [64, 41, 59, 25, 59],
  [67, 47, 54, 29, 46],
]

export function switch2Cap(pad: Pad, dir: number, x: number, value: number, project: Project) {
  return loft(
    pad === 'switch2' ? pro : joyCon,
    0.58,
    ([u, y, z]) => project([dir * (x + u), y, z - 6 * value]),
    3,
  )
}

// Fit the housing to the fixed shoulder socket. The shell stays continuous
// behind ZL/ZR and the taller palm rests blend into it below the paddles.
export function switch2Housing(pad: Pad, row: Point[], index: number, hullIndex: number): Point {
  const point = row[index]
  const [x, y, z] = point
  if (hullIndex >= 2) return pad === 'joycon2' ? [x, y, z * 0.51] : point
  if (pad === 'switch2') {
    // A gradual change of depth from the trigger seat to the palm rest.
    // Bend the toe back without changing the projected front outline.
    const t = Math.min(1, Math.max(0, (y - 75) / 200))
    const back = z - Math.max(0, z - 56) * (1 - t * t * (3 - 2 * t))
    const u = Math.max(0, (y - 260) / 165)
    const span = row[8][2] - row[24][2]
    const v = (z - row[24][2]) / span
    // Collapse both axes together at the outer tangent of the handle.
    const taper = Math.min(1, ((row[0][1] - row[16][1]) * 0.75) / span)
    const center = (row[8][2] + row[24][2]) / 2
    return [x, y, center + (back - center + u * u * v * (1 - v) * span * 0.58) * taper]
  }
  if (z <= 0) return point
  // Restore the case's original radius from the undisturbed face. The
  // generic grip bulge would otherwise crease the thin outside wall.
  if (index < 7 || index > 15) return point
  const [, v, d] = row[row.length - index]
  return [x, v, -d]
}

// Oblique views expose the narrow contact surface of the magnetic rail.
// Keep the two mouse feet, SL/SR, sensor, connector and sync key on that plane.
export function railDetails(side: number, lines: Point[][]) {
  const x = 44.4 - 0.3
  for (const [center, radius, halfLength] of [
    [51, 9, 0],
    [118, 10, 29],
    [188, 7, 0],
    [232, 7, 16],
    [278, 5, 0],
    [346, 10, 29],
    [415, 9, 0],
  ]) {
    const line: Point[] = []
    for (const dir of [1, -1])
      for (let i = 0; i <= 10; i++) {
        const t = (Math.PI * i) / 10
        line.push([
          side * x,
          center + dir * (halfLength + radius * Math.sin(t)),
          dir * radius * Math.cos(t),
        ])
      }
    lines.push([...line, line[0]])
  }
}
