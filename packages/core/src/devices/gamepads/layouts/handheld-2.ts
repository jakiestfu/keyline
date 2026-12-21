import type { Layout } from '../../../pads.js'
import type { Contour } from '../../../solid.js'
export function handheld2({
  width,
  joy,
  hull,
  capture,
  stick,
  dpad,
  face,
  menus,
  add,
  shoulders,
}: Layout) {
  // At four units per mm a detached Joy-Con includes a 24-unit magnetic rail.
  // The rail disappears into the console when attached.
  const half: Contour = [
    [142, 5],
    [123, 5],
    [40, 5, 1, 50, 1, 127],
    [1, 337],
    [1, 421, 46, 463, 123, 463],
    [142, 463],
  ]
  const mirror = (curve: Contour) => curve.map((row) => row.map((v, i) => (i % 2 ? v : width - v)))
  hull(half)
  hull(mirror(half))
  if (joy) {
    const rail: Contour = [
      [142, 31],
      [159, 31],
      [165.6, 31, 165.6, 39],
      [165.6, 428],
      [165.6, 436, 159, 436],
      [142, 436],
    ]
    hull(rail)
    hull(mirror(rail))
  } else {
    hull([
      [142, 2],
      [width - 142, 2],
      [width - 142, 462],
      [142, 462],
    ])
  }
  stick('ls', 74, 121, 35)
  stick('rs', width - 74, 237, 35)
  dpad(74, 237, 48, 'buttons')
  face(width - 74, 121, 8.2, 17, 1.8, 16.3)
  menus(116, 55, 24, 22, 320, 31, width - 103)
  capture(103, 320)
  add('c', width - 103, 368, 25, 25, 'pad')
  shoulders(78, 104, 16)
}
