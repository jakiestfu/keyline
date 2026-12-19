import { frontGrip, joySticks } from './thumbstick.js'
import { camera, silhouette, type Project } from './projection.js'
import { createSolid, projectSolid, type Contour, type Solid } from './solid.js'
import type { Geometry, KeyShape } from './boards.js'
export const pads = {
  standard: 'Generic gamepad',
  xbox: 'Xbox Series',
  xboxOne: 'Xbox One',
  xbox360: 'Xbox 360',
  dualsense: 'DualSense',
  dualshock: 'DualShock 4',
  dualshock3: 'DualShock 3',
  switch: 'Switch Pro',
  switch2: 'Switch 2 Pro',
  switch2Handheld: 'Switch 2',
  joycon2: 'Joy-Con 2 pair',
  joycon: 'Joy-Con pair',
  switchLite: 'Switch Lite',
  switchOLED: 'Switch OLED',
  deck: 'Steam Deck',
  sn30: '8BitDo SN30 Pro',
}
export type Pad = keyof typeof pads
export const buttons = [
  'south',
  'east',
  'west',
  'north',
  'lb',
  'rb',
  'lt',
  'rt',
  'select',
  'start',
  'ls',
  'rs',
  'up',
  'down',
  'left',
  'right',
  'home',
] as const
// These inputs have no standard browser button indices. A host can supply them via press().
export const extraButtons = ['c', 'capture'] as const
export type Button = (typeof buttons)[number] | (typeof extraButtons)[number]
export function family(id: string): Pad {
  if (/sn30[ -]?pro(?!\s*\+)/i.test(id)) return 'sn30'
  if (/steam deck|28de.*1205/i.test(id)) return 'deck'
  if (/dualsense|0ce6|0df2|ps5/i.test(id)) return 'dualsense'
  if (/dualshock\s*3|054c.*0268|playstation\s*3|ps3/i.test(id)) return 'dualshock3'
  if (/dualshock|054c|playstation|ps4/i.test(id)) return 'dualshock'
  if (/switch[ -]?2.*pro|pro controller[ -]?2/i.test(id)) return 'switch2'
  if (/joy[ -]?con[ -]?2|switch[ -]?2.*joy[ -]?con/i.test(id)) return 'joycon2'
  if (/switch[ -]?2/i.test(id)) return 'switch2Handheld'
  if (/switch lite/i.test(id)) return 'switchLite'
  if (/switch oled/i.test(id)) return 'switchOLED'
  if (/joy.con/i.test(id)) return 'joycon'
  if (/nintendo|switch|057e/i.test(id)) return 'switch'
  if (/xbox 360|045e.*028e/i.test(id)) return 'xbox360'
  if (/xbox one|045e.*(02d1|02dd|02ea|02fd)/i.test(id)) return 'xboxOne'
  if (/xbox|xinput|045e/i.test(id)) return 'xbox'
  return 'standard'
}

// Frontal envelope, in mm. Joy-Con dimensions describe a single half.
// The generic preset has no physical reference.
export const padSize: Record<Pad, readonly [number, number]> = {
  standard: [150, 98],
  xbox: [153, 102],
  xboxOne: [152.9, 101.9],
  xbox360: [154, 105],
  dualsense: [160, 106],
  dualshock: [161, 100],
  dualshock3: [157, 94],
  switch: [152, 106],
  switch2: [148, 105],
  switch2Handheld: [272, 116],
  joycon2: [41.4, 116],
  joycon: [35.9, 102],
  switchLite: [208, 91.1],
  switchOLED: [242, 102],
  deck: [298, 117],
  sn30: [144, 63.5],
}
type Controller = Geometry & { solid: Solid; markings: string }
const cache = new Map<Pad, Controller>()
const path = (d: string) => '<path d="' + d + '"/>'
const box = (x: number, y: number, w: number, h: number, r: number) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>'
const ring = (x: number, y: number, r: number) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"/>'
const symbols = [
  'M-6 -6L6 6M6 -6L-6 6',
  'M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0',
  'M-7 -7H7V7H-7Z',
  'M0 -8L8 6H-8Z',
]
const cross =
  'M-13 -44H13Q16 -44 16 -41V-16H41Q44 -16 44 -13V13Q44 16 41 16H16V41Q16 44 13 44H-13Q-16 44 -16 41V16H-41Q-44 16 -44 13V-13Q-44 -16 -41 -16H-16V-41Q-16 -44 -13 -44Z'
export function gamepad(p: Pad): Controller {
  const cached = cache.get(p)
  if (cached) return cached
  const keys: KeyShape[] = []
  const ps = p.startsWith('dual'),
    joy = p === 'joycon' || p === 'joycon2',
    handheld2 = p === 'switch2Handheld' || p === 'joycon2',
    lite = p === 'switchLite',
    oled = p === 'switchOLED',
    deck = p === 'deck',
    sn = p === 'sn30'
  const nin = p.startsWith('switch') || joy || sn
  const [mm, hmm] = padSize[p]
  const width = handheld2 ? (joy ? 420 : 1088) : deck ? 1192 : oled ? 968 : lite ? 832 : joy ? 376 : 600
  const height = handheld2 ? 464 : joy ? 408 : (width * hmm) / mm

  const lift = p.startsWith('xbox')
    ? 17
    : ps
      ? 9
      : nin && !joy && !handheld2 && !lite && !oled && !sn
        ? 10
        : 0
  const yScale = handheld2 || deck || oled || joy || lite ? 1 : height / ((sn ? 265 : 400) - lift)
  let body = ''
  const contours: Contour[] = []
  const hull = (curve: Contour) => contours.push(curve)
  const cameraFront = camera(180, 0)
  const project: Project = (v) => {
    const [x, y, z] = cameraFront(v)
    return [x + width / 2, y, z]
  }
  // Keep circular parts circular when mapping authored outlines to their physical aspect ratio.
  const outline = (d: string) =>
    (body += '<g transform="scale(1 ' + yScale + ') translate(0 ' + -lift + ')">' + path(d) + '</g>')
  const add = (
    id: Button,
    legend: string,
    x: number,
    y: number,
    w: number,
    h = w,
    kind: KeyShape['kind'] = 'circle',
    art?: string,
  ) => {
    const k: KeyShape = { id, legend, x: x - w / 2, y: (y - lift) * yScale - h / 2, w, h, kind, art }
    keys.push(k)
    return k
  }
  const circle = (x: number, y: number, r: number) => (body += ring(x, (y - lift) * yScale, r))
  const socket = (x: number, y: number, r: number) =>
    (body += '<circle data-socket="" cx="' + x + '" cy="' + (y - lift) * yScale + '" r="' + r + '"/>')
  const stick = (id: 'ls' | 'rs', x: number, y: number, r: number, bezel = 9) => {
    socket(x, y, r + bezel)
    add(
      id,
      '',
      x,
      y,
      2 * r,
      2 * r,
      'stick',
      ring(r, r, r) + (joySticks(p) ? frontGrip(r) : ring(r, r, r - 4)),
    )
  }
  const face = (x: number, y: number, d: number, r: number) => {
    const labels = ps
      ? ['×', '○', '□', '△']
      : nin
        ? ['B', 'A', 'Y', 'X']
        : p === 'standard'
          ? ['1', '2', '3', '4']
          : ['A', 'B', 'X', 'Y']
    const ids = ['south', 'east', 'west', 'north'] as const
    ids.forEach((id, i) => {
      const art = ps
        ? ring(r, r, r) +
          '<g transform="translate(' +
          r +
          ' ' +
          r +
          ') scale(' +
          r / 17 +
          ')" stroke="currentColor" fill="none">' +
          path(symbols[i]) +
          '</g>'
        : undefined
      add(
        id,
        labels[i],
        x + [0, d, -d, 0][i] * (sn ? 1.12 : 1),
        y + ([d, 0, 0, -d][i] * (sn ? 0.87 : 1)) / yScale,
        r * 2,
        r * 2,
        'circle',
        art,
      )
    })
  }
  const dpad = (
    x: number,
    y: number,
    r = 44,
    style: 'cross' | 'split' | 'dish' | 'buttons' = 'cross',
  ) => {
    const ids = ['up', 'right', 'down', 'left'] as const
    const factor = r / 44
    const transform = 'translate(' + x + ' ' + (y - lift) * yScale + ') scale(' + factor + ')'
    if (style === 'cross') body += '<g transform="' + transform + '">' + path(cross) + '</g>'
    if (style === 'dish')
      body +=
        '<g transform="' +
        transform +
        '">' +
        path(
          'M-17 -42H17L42 -17V17L17 42H-17L-42 17V-17Z M-17 -42V-17H-42M42 -17H17V-42M17 42V17H42M-42 17H-17V42',
        ) +
        '</g>'
    ids.forEach((id, i) => {
      const d = (style === 'buttons' ? 31 : 28) * factor,
        t = style === 'buttons' ? 12.5 * factor : 16 * factor
      const cap =
        style === 'split'
          ? 'M-12 -15H12Q15 -15 15 -12V3L0 16L-15 3V-12Q-15 -15 -12 -15Z'
          : 'M-14 -13H14V10L0 21L-14 10Z'
      const art =
        style === 'buttons'
          ? undefined
          : '<g transform="translate(' +
            t +
            ' ' +
            t +
            ') rotate(' +
            i * 90 +
            ') scale(' +
            factor +
            ')"><path d="' +
            cap +
            '" ' +
            (style === 'split' ? '' : 'stroke="none"') +
            '/><path d="M-4 -2L0 -6L4 -2" stroke="currentColor" fill="none"/></g>'
      add(
        id,
        ['↑', '→', '↓', '←'][i],
        x + [0, d, 0, -d][i],
        y + [-d, 0, d, 0][i] / yScale,
        t * 2,
        t * 2,
        style === 'buttons' ? 'circle' : 'pad',
        art,
      )
    })
  }
  const menus = (
    x: number,
    y: number,
    w: number,
    h: number,
    homeY: number,
    homeSize: number,
    homeX = width / 2,
  ) => {
    const old = p === 'dualshock3'
    add('select', nin ? '−' : ps ? (old ? '' : '⋮') : '⧉', x, y, w, h, 'pill')
    add(
      'start',
      nin ? '+' : ps ? (old ? '' : '⋮') : '≡',
      width - x,
      y,
      w,
      h,
      'pill',
      old ? path('M0 0L' + w + ' ' + h / 2 + 'L0 ' + h + 'Z') : undefined,
    )
    add('home', '', homeX, homeY, homeSize)
  }
  const shoulders = (x: number, w: number, low: number, span = 0.63) => {
    for (const right of [false, true]) {
      const a = right ? width - x : x,
        l = right ? 'R' : 'L'
      const bump = low - lift
      add(
        right ? 'rt' : 'lt',
        ps || sn ? l + '2' : nin ? 'Z' + l : l + 'T',
        a,
        lift + bump / 2 / yScale,
        w * span,
        bump,
        'trigger',
      )
      add(
        right ? 'rb' : 'lb',
        ps || sn ? l + '1' : nin ? l : l + 'B',
        a,
        lift + bump / 2 / yScale,
        w,
        bump,
        'pill',
      )
    }
  }
  if (deck) {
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
    body += box(236, 14, 720, 448, 19) + box(294, 46, 604, 376, 5)
    for (const x of [72, 992]) {
      body += box(x, 225, 128, 128, 21)
      for (let i = 0; i < 7; i++)
        body += path('M' + (x === 992 ? 1064 : x) + ' ' + (382 + 6 * i) + 'h56')
    }
    dpad(76, 126, 47)
    face(1116, 126, 39, 15)
    stick('ls', 177, 144, 34, 10)
    stick('rs', 1015, 144, 34, 10)
    menus(164, 48, 36, 22, 397, 25, 171)
    body += box(1002, 386, 38, 22, 11)
    shoulders(96, 106, 23)
  } else if (handheld2) {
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
      for (const x of [155, width - 155]) {
        for (let i = 0; i < 4; i++) body += box(x - 2, 209 + 13 * i, 4, 5, 1)
        for (const y of [77, 312]) body += box(x - 4, y, 9, 73, 4)
      }
    } else {
      hull([
        [142, 2],
        [width - 142, 2],
        [width - 142, 462],
        [142, 462],
      ])
      body += box(194, 35, 700, 394, 6)
    }
    stick('ls', 74, 121, 33, 5)
    stick('rs', width - 74, 237, 33, 5)
    dpad(74, 237, 48, 'buttons')
    face(width - 74, 121, 34, 17)
    menus(116, 55, 24, 22, 320, 31, width - 103)
    add('capture', '', 103, 320, 25, 25, 'pill', box(0, 0, 25, 25, 4) + ring(12.5, 12.5, 8))
    add('c', 'C', width - 103, 368, 25, 25, 'pad')
    shoulders(78, 104, 16)
  } else if (joy || oled || lite) {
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
      body += box(bezel, 14, width - bezel * 2, h - 27, 14)
      const screen = lite ? 487 : 620
      body += box((width - screen) / 2, (h - (screen * 9) / 16) / 2, screen, (screen * 9) / 16, 4)
    } else body += path('M137 10V405M239 10V405')
    const x = lite ? 64 : 72,
      upper = lite ? 99 : 111,
      lower = lite ? 213 : 241
    stick('ls', x, upper, 30, 5)
    stick('rs', width - x, lower, 30, 5)
    dpad(x, lower, lite ? 38 : 46, lite ? 'cross' : 'buttons')
    face(width - x, upper, 32, 13)
    menus(lite ? 99 : 113, 43, 24, 20, lite ? 299 : 328, 33, width - (lite ? 91 : 98))
    body += box((lite ? 91 : 98) - 13, (lite ? 299 : 328) - 13, 26, 26, 4)
    shoulders(lite ? 73 : 84, lite ? 84 : 96, 19)
  } else if (sn) {
    hull([
      [130, 16],
      [470, 16],
      [547, 16, 599, 71, 599, 140],
      [599, 210, 544, 264, 474, 264],
      [420, 264, 381, 227],
      [219, 227],
      [180, 264, 126, 264],
      [56, 264, 1, 210, 1, 140],
      [1, 71, 53, 16, 130, 16],
    ])
    circle(476, 116, 88)
    dpad(124, 116, 55)
    face(476, 116, 50, 21)
    stick('ls', 214, 201, 33, 10)
    stick('rs', 386, 201, 33, 10)
    menus(257, 116, 36, 13, 188, 23, 336)
    body += box(252, 176, 24, 24, 8)
    shoulders(136, 121, 28)
  } else if (ps) {
    const ds3 = p === 'dualshock3',
      ds4 = p === 'dualshock'
    if (ds3) {
      hull([
        [96, 40],
        [504, 40],
        [557, 44, 570, 133],
        [598, 327],
        [604, 382, 570, 409, 543, 396],
        [520, 388, 504, 350],
        [463, 258],
        [423, 319, 352, 270],
        [248, 270],
        [177, 319, 137, 258],
        [96, 350],
        [80, 388, 57, 396],
        [30, 409, -4, 382, 2, 327],
        [30, 133],
        [43, 44, 96, 40],
      ])
      circle(116, 148, 84)
      circle(484, 148, 84)
      stick('ls', 207, 241, 36, 12)
      stick('rs', 393, 241, 36, 12)
      dpad(116, 148, 54, 'split')
      face(484, 148, 46, 19)
      menus(242, 142, 31, 16, 209, 36)
      shoulders(114, 89, 41)
    } else if (ds4) {
      hull([
        [115, 36],
        [485, 36],
        [552, 36, 570, 147],
        [586, 219, 606, 312, 595, 354],
        [582, 409, 533, 417, 506, 362],
        [455, 265],
        [410, 306, 352, 268],
        [248, 268],
        [190, 306, 145, 265],
        [94, 362],
        [67, 417, 18, 409, 5, 354],
        [-6, 312, 14, 219, 30, 147],
        [48, 36, 115, 36],
      ])
      outline('M214 41H386V125Q386 139 371 139H229Q214 139 214 125Z')
      circle(120, 141, 77)
      circle(480, 141, 77)
      stick('ls', 200, 227, 33, 13)
      stick('rs', 400, 227, 33, 13)
      dpad(120, 141, 54, 'split')
      face(480, 141, 46, 19)
      menus(189, 78, 15, 31, 224, 33)
      shoulders(119, 101, 37)
    } else {
      hull([
        [300, 37],
        [233, 37, 169, 27, 118, 38],
        [66, 49, 43, 110, 23, 189],
        [6, 264, -9, 358, 13, 390],
        [35, 420, 68, 373, 89, 341],
        [120, 295, 159, 269],
        [198, 294, 244, 270],
        [356, 270],
        [402, 294, 441, 269],
        [480, 295, 511, 341],
        [532, 373, 565, 420, 587, 390],
        [609, 358, 594, 264, 577, 189],
        [557, 110, 534, 49, 482, 38],
        [431, 27, 367, 37, 300, 37],
      ])
      outline(
        'M24 397Q40 281 147 205Q172 186 187 183M576 397Q560 281 453 205Q428 186 413 183 M190 44Q300 36 410 44L383 144Q381 151 371 151H229Q219 151 217 144Z M198 51L224 143M402 51L376 143',
      )
      stick('ls', 204, 229, 33, 12)
      stick('rs', 396, 229, 33, 12)
      dpad(119, 142, 54, 'split')
      face(481, 142, 44, 18)
      menus(180, 86, 15, 30, 211, 29)
      body += box(284, (244 - lift) * yScale, 32, 8, 4)
      shoulders(121, 103, 36)
    }
    if (!ds3)
      for (let i = -2; i <= 2; i++)
        for (let j = 0; j < 3; j++)
          circle(300 + i * 8 + (j % 2) * 4, ds4 ? 158 + j * 7 : 165 + j * 7, 1.25)
  } else if (p === 'switch' || p === 'switch2') {
    const next = p === 'switch2'
    hull(
      next
        ? [
            [300, 18],
            [175, 18, 116, 29],
            [60, 39, 49, 92, 34, 157],
            [18, 233, 0, 284, 1, 337],
            [2, 376, 21, 399, 56, 399],
            [99, 399, 116, 339, 143, 301],
            [150, 288, 157, 286, 169, 286],
            [431, 286],
            [443, 286, 450, 288, 457, 301],
            [484, 339, 501, 399, 544, 399],
            [579, 399, 598, 376, 599, 337],
            [600, 284, 582, 233, 566, 157],
            [551, 92, 540, 39, 484, 29],
            [425, 18, 300, 18],
          ]
        : [
            [300, 29],
            [216, 29, 146, 25],
            [80, 21, 55, 86, 32, 165],
            [-16, 323, 11, 373],
            [32, 410, 64, 395],
            [83, 386, 118, 316],
            [139, 278, 181, 278],
            [419, 278],
            [461, 278, 482, 316],
            [517, 386, 536, 395],
            [568, 410, 589, 373],
            [616, 323, 568, 165],
            [545, 86, 520, 21, 454, 25],
            [384, 29, 300, 29],
          ],
    )
    if (next) {
      outline('M72 57C41 136 77 211 118 252Q134 273 168 273H432Q466 273 482 252C523 211 559 136 528 57')
      stick('ls', 136, 128, 38, 11)
      stick('rs', 373, 206, 38, 11)
      dpad(212, 206, 47)
      face(455, 128, 47, 23)
      menus(228, 86, 28, 28, 128, 31, 336)
      add('capture', '', 264, 128, 25, 25, 'pad', box(0, 0, 25, 25, 4) + ring(12.5, 12.5, 8))
      add('c', 'C', 300, 247, 25, 25, 'pad')
      shoulders(142, 137, 25)
    } else {
      outline('M19 213Q83 246 132 297M581 213Q517 246 468 297')
      stick('ls', 134, 133, 35, 10)
      stick('rs', 392, 221, 35, 10)
      dpad(209, 220, 45)
      face(466, 133, 43, 20)
      menus(211, 78, 28, 24, 128, 31, 356)
      body += box(233, (116 - lift) * yScale, 25, 25, 5)
      shoulders(144, 129, 27)
    }
  } else {
    const old = p === 'xbox360',
      one = p === 'xboxOne',
      generic = p === 'standard'
    if (generic) {
      hull([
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
      ])
      dpad(125, 138, 50)
      stick('ls', 204, 219, 32)
      stick('rs', 396, 219, 32)
      face(475, 138, 45, 18)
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
      stick('ls', old ? 126 : one ? 132 : 149, old ? 142 : 132, 33, 11)
      stick('rs', old ? 395 : one ? 393 : 377, old ? 221 : 217, 33, 10)
      circle(old || one ? 207 : 222, 218, 54)
      dpad(old || one ? 207 : 222, 218, old ? 45 : 43, old || one ? 'cross' : 'dish')
      face(old ? 474 : one ? 468 : 451, old ? 142 : 132, old || one ? 44 : 40, 18)
      menus(old ? 235 : 253, old ? 132 : 129, 27, 23, old ? 130 : 68, old ? 62 : 41)
      if (!old && !one) body += box(281, (166 - lift) * yScale, 38, 18, 9)
      if (old) circle(300, 130, 38)
    }
    shoulders(old ? 132 : 139, old ? 114 : 124, 30)
  }
  const solid = createSolid(p, width, contours, yScale, lift, keys)
  // The opaque face hides the rear levers and the lower part of each bumper.
  const shell = solid.hulls
    .map((h) => '<path data-socket="" d="' + silhouette(projectSolid(h, project)) + '"/>')
    .join('')
  for (const k of keys) {
    if (k.id === 'lb' || k.id === 'rb') {
      const offset: Project = (p) => {
        const [x, y, z] = project(p)
        return [x - k.x, y - k.y, z]
      }
      k.art = path(silhouette(projectSolid(solid.bumpers[k.id], offset)))
    }
    const part = solid.controls.find((c) => c.id === k.id)
    if (part) {
      const [x, y] = project(part.center)
      // The axial silhouette of a turned cap is a circle. Recover its
      // radius from the widest ring to keep the SVG arc mathematically exact.
      if (part.mesh) {
        const radius = Math.max(...part.mesh.map((row) => Math.abs(project(row[0])[0] - x)))
        k.w = k.h = +(2 * radius).toFixed(4)
      }
      k.x = x - k.w / 2
      k.y = y - k.h / 2
    }
  }
  const result = { keys, width, height, body: shell + body, markings: body, solid }
  cache.set(p, result)
  return result
}
