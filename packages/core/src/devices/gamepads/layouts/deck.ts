import type { Layout } from '../../../pads.js'
export function deck({ hull, stick, dpad, face, menus, shoulders }: Layout) {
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
  dpad(81, 79, 41)
  face(1119, 81, 8, 17.6, 2.1)
  stick('ls', 189, 100, 32)
  stick('rs', 1003, 100, 32)
  menus(140, 34, 36, 18, 330, 29, 207)
  shoulders(99, 165, 23)
}
