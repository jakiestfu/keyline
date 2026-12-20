import type { Layout } from '../../../pads.js'
export function retro({ hull, art, box, stick, dpad, face, menus, shoulders }: Layout) {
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
  art.body += '<path d="M128 225A102 102 0 0 1 128 21H472A102 102 0 0 1 472 225Z"/>'
  art.body += box(229, 80, 142, 41, 20)
  dpad(123, 102, 53)
  face(478, 102, 53, 21)
  stick('ls', 209, 183, 35.4, 22)
  stick('rs', 391, 183, 35.4, 22)
  menus(259, 101, 46, 15, 207, 28, 478)
  art.body += box(109, 193, 28, 28, 14)
  shoulders(128, 130, 18, 1)
}
