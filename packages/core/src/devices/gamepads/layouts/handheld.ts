import type { Layout } from '../../../pads.js'
import type { Contour } from '../../../solid.js'
export function handheld({
  width,
  height,
  lite,
  oled,
  hull,
  art,
  box,
  path,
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
  if (oled || lite) {
    const bezel = lite ? 124 : 153
    art.body += box(bezel, 14, width - bezel * 2, h - 27, 14)
    const screen = lite ? 487 : 620
    art.body += box((width - screen) / 2, (h - (screen * 9) / 16) / 2, screen, (screen * 9) / 16, 4)
  } else art.body += path('M137 10V405M239 10V405')
  const x = lite ? 74 : 72,
    upper = lite ? 110 : 111,
    lower = lite ? 220 : 219
  stick('ls', x, upper, 30, 5)
  stick('rs', width - x, lower, 30, 5)
  dpad(x, lower, lite ? 38 : 46, lite ? 'cross' : 'buttons')
  face(width - x, upper, 32, 13)
  menus(lite ? 112 : 111, 46, 24, 20, lite ? 304 : 296, 33, width - (lite ? 106 : 100))
  art.body += box((lite ? 106 : 100) - 13, (lite ? 304 : 296) - 13, 26, 26, 4)
  shoulders(lite ? 73 : 84, lite ? 84 : 96, 19)
}
