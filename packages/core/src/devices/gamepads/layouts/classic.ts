import type { Layout } from '../../../pads.js'
export function classic({
  p,
  definition,
  yScale,
  lift,
  hull,
  outline,
  art,
  box,
  circle,
  stick,
  dpad,
  face,
  menus,
  shoulders,
}: Layout) {
  const old = p === 'xbox360',
    one = p === 'xboxOne',
    generic = p !== 'xbox' && !old && !one
  if (generic) {
    const g = definition.geometry
    hull(
      g?.outline?.map((segment) => [...segment]) ?? [
        [128, 28],
        [472, 28],
        [537, 28, 558, 131],
        [596, 324],
        [612, 414, 541, 420, 505, 361],
        [431, 276],
        [169, 276],
        [95, 361],
        [59, 420, -12, 414, 4, 324],
        [42, 131],
        [63, 28, 128, 28],
      ],
    )
    dpad(...(g?.dpad ?? [125, 138]), 50)
    stick('ls', ...(g?.leftStick ?? [204, 219]), 32)
    stick('rs', ...(g?.rightStick ?? [396, 219]), 32)
    face(...(g?.face ?? [475, 138]), 45, 18)
    menus(254, 143, 28, 22, 91, 30)
  } else {
    hull(
      old
        ? [
            [300, 30],
            [140, 28],
            [76, 28, 33, 107, 13, 234],
            [-8, 356, 6, 398, 44, 398],
            [72, 398, 111, 332],
            [141, 289, 191, 286],
            [409, 286],
            [459, 289, 489, 332],
            [528, 398, 556, 398],
            [594, 398, 608, 356, 587, 234],
            [567, 107, 524, 28, 460, 28],
          ]
        : [
            [300, 34],
            [155, 25],
            [82, 19, 58, 83, 29, 183],
            [5, 265, -13, 364, 15, 390],
            [49, 422, 82, 374, 119, 319],
            [138, 291, 172, 282],
            [300, 264, 428, 282],
            [462, 291, 481, 319],
            [518, 374, 551, 422, 585, 390],
            [613, 364, 595, 265, 571, 183],
            [542, 83, 518, 19, 445, 25],
          ],
    )
    if (!old) outline(one ? 'M164 26L206 91Q300 110 394 91L436 26' : 'M181 27Q300 176 419 27')
    stick('ls', old ? 135 : one ? 148 : 149, old ? 118 : 132, 33, 11)
    stick('rs', old ? 378 : 377, old ? 211 : one ? 219 : 217, 33, 10)
    circle(old ? 214 : 222, old ? 211 : one ? 226 : 218, 54)
    dpad(old ? 214 : 222, old ? 211 : one ? 226 : 218, old ? 45 : 43, old || one ? 'cross' : 'dish')
    face(old ? 465 : one ? 452 : 451, old ? 120 : 132, old || one ? 44 : 40, 18)
    menus(old ? 235 : 253, old ? 132 : 129, 27, 23, old ? 130 : 68, old ? 62 : 41)
    if (!old && !one) art.body += box(281, (166 - lift) * yScale, 38, 18, 9)
    if (old) circle(300, 130, 38)
  }
  shoulders(old ? 132 : 139, old ? 114 : 124, 30)
}
