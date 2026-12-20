import type { Layout } from '../../../pads.js'
export function deck({ hull, art, box, path, stick, dpad, face, menus, shoulders }: Layout) {
  hull([
    [103, 9],
    [1089, 9],
    [1161, 9, 1191, 55, 1191, 145],
    [1191, 330],
    [1191, 417, 1152, 467, 1079, 467],
    [113, 467],
    [40, 467, 1, 417, 1, 330],
    [1, 145],
    [1, 55, 31, 9, 103, 9],
  ])
  art.body += box(254, 20, 684, 428, 14) + box(294, 46, 604, 377, 5)
  for (const x of [117, 945]) {
    art.body += box(x, 164, 130, 130, 15)
    for (let i = 0; i < 6; i++)
      art.body += path('M' + (x === 945 ? 950 : 174) + ' ' + (360 + 7 * i) + 'h68')
  }
  dpad(81, 79, 41)
  face(1119, 80, 36, 16)
  stick('ls', 189, 100, 34, 10)
  stick('rs', 1003, 100, 34, 10)
  menus(140, 34, 36, 18, 330, 29, 207)
  art.body += box(953, 316, 64, 29, 14)
  shoulders(96, 106, 23)
}
