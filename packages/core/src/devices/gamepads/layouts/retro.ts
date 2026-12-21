import type { Layout } from '../../../pads.js'
export function retro({ hull, stick, dpad, face, menus, shoulders }: Layout) {
  hull([
    [130, 6],
    [470, 6],
    [541, 6, 599, 64, 599, 134],
    [599, 210, 544, 264, 474, 264],
    [420, 264, 381, 227],
    [219, 227],
    [180, 264, 126, 264],
    [56, 264, 1, 210, 1, 134],
    [1, 64, 59, 6, 130, 6],
  ])
  dpad(123, 102, 53)
  face(478, 102, 53, 21)
  stick('ls', 209, 183, 35.4)
  stick('rs', 391, 183, 35.4)
  menus(259, 101, 46, 15, 207, 28, 478)
  shoulders(128, 130, 18, 1)
}
