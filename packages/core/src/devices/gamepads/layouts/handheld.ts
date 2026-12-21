import type { Layout } from '../../../pads.js'
import type { Contour } from '../../../solid.js'
export function handheld({
  width,
  height,
  lite,
  oled,
  hull,
  stick,
  dpad,
  face,
  menus,
  shoulders,
}: Layout) {
  const unit = lite ? 127 : 143.6
  const h = height - 1
  if (lite) {
    hull([
      [69, 7],
      [width - 69, 7],
      [width - 31, 7, width - 1, 37, width - 1, 75],
      [width - 1, h - 68],
      [width - 1, h - 30, width - 31, h, width - 69, h],
      [69, h],
      [31, h, 1, h - 30, 1, h - 68],
      [1, 75],
      [1, 37, 31, 7, 69, 7],
    ])
  } else {
    const half: Contour = [
      [unit, 8],
      [91, 8],
      [1, 8, 1, 104],
      [1, h - 96],
      [1, h, 98, h],
      [unit, h],
    ]
    hull(half)
    hull(half.map((row) => row.map((n, i) => (i % 2 ? n : width - n))))
    if (oled)
      hull([
        [unit, 2],
        [width - unit, 2],
        [width - unit, h],
        [unit, h],
      ])
  }
  const x = lite ? 74 : 72,
    upper = lite ? 110 : 111,
    lower = lite ? 220 : 219
  stick('ls', x, upper, 30)
  stick('rs', width - x, lower, 30)
  dpad(x, lower, lite ? 38 : 46, lite ? 'cross' : 'buttons')
  face(width - x, upper, 7, 15.5, 1.65, 15)
  menus(lite ? 112 : 111, 46, 24, 20, lite ? 304 : 296, 33, width - (lite ? 106 : 100))
  shoulders(lite ? 61 : 60, lite ? 106 : 108, 19)
}
