import type { Pad } from './pads.js'
import { silhouette, smooth, loft, type Point, type Section } from './projection.js'

export const joySticks = (pad: Pad) =>
  pad === 'joycon' || pad === 'joycon2' || pad === 'switchOLED' || pad === 'switch2Handheld'

// Section through the rubber pad, rolled lip, narrow stem and flared dust boot.
// Heights run from the thumb surface towards the interior of the case.
const profile = [
  [0, 0.7],
  [0.012, 0.79],
  [0.065, 0.91],
  [0.15, 0.98],
  [0.22, 1],
  [0.34, 0.99],
  [0.4, 0.93],
  [0.44, 0.8],
  [0.45, 0.49],
  [0.49, 0.39],
  [0.68, 0.39],
  [0.75, 0.46],
  [0.86, 0.66],
  [0.99, 0.78],
  [1.1, 0.8],
]
export function thumbstick([x, y, z]: Point, r: number, height: number) {
  return loft(
    profile.map(([depth, radius]): Section => {
      const a = r * radius
      return [depth * height, -a, a, -a, a]
    }),
    1,
    ([d, u, v]) => [x + u, y + v, z + d],
    1,
  )
}

// The inner groove and four registration cuts follow the crown of the cap.
export function grip(rows: Point[][]) {
  const face = rows[0]
  const grooves = [
    [...face, face[0]],
    ...[0, 1, 2, 3].map((i) => {
      const j = (i * face.length) / 4
      return [face[j], rows[1][j], rows[2][j]]
    }),
  ]
  return { crown: rows.slice(0, 9), stem: rows.slice(8), grooves }
}
export function frontGrip(r: number) {
  const inner = +(r * profile[0][1]).toFixed(2),
    outer = +(r * profile[2][1]).toFixed(2)
  return `<g transform="translate(${r} ${r})" fill="none" stroke="currentColor" stroke-width="1.45"><circle r="${inner}"/><path d="M${inner} 0H${outer}M-${inner} 0H-${outer}M0 ${inner}V${outer}M0 -${inner}V-${outer}"/></g>`
}

// Procedural views use the same projected sections without loading the optional pack.
export function projectedGrip(rows: Point[][], facing: number) {
  const { crown, stem, grooves } = grip(rows)
  const rim =
    facing > 0.14
      ? `<path stroke="currentColor" stroke-width="1.45" fill="none" d="${
          smooth(grooves[0].slice(0, -1), true) +
          grooves
            .slice(1)
            .map((line) => smooth(line))
            .join('')
        }"/>`
      : ''
  return {
    cap: `<path d="${silhouette(crown)}"/>` + rim,
    base: `<path stroke-width="1.35" d="${silhouette(stem)}"/>`,
    crown,
  }
}
