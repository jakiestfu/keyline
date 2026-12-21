import { isCompactStick } from './thumbstick.js'
import { sn30Switch } from './geometry/sn-30.js'
import type { Pad } from './pads.js'
import type { KeyShape } from './boards.js'
import { loft, type Point, type Section } from './projection.js'
import { gamepads } from './devices/catalog.js'
// Closed XY profile in front-view coordinates. Subsequent points are line,
// quadratic or cubic Bezier segments, according to the number of coordinates.
export type Contour = number[][]
type Depth = [x: number, face: number, back: number]
function depthProfile(p: Pad, r: number): Depth[] {
  if (p === 'deck')
    return [
      [0, -55, 53],
      [370, -55, 53],
      [425, -55, 85],
      [482, -55, 118],
      [520, -55, 120],
      [570, -50, 100],
      [591, -34, 64],
      [r, 3, 18],
    ]
  if (isCompactStick(p)) {
    const z = p === 'joy-con' || p === 'switch-oled' ? 31 : 28
    return [
      [0, -z, z],
      [r - 38, -z, z],
      [r - 10, -26, 26],
      [r, -10, 10],
    ]
  }
  if (p === 'sn-30')
    return [
      [0, -45, 49],
      [235, -45, 49],
      [280, -36, 37],
      [299, -19, 25],
      [300, 1, 2],
    ]
  const ps = gamepads[p].style === 'sony',
    z = ps ? 56 : gamepads[p].style === 'nintendo' ? 61 : 68
  const grips: Partial<Record<Pad, Depth[]>> = {
    dualsense: [
      [115, -73, 64],
      [153, -76, 82],
      [206, -77, 102],
      [252, -65, 124],
      [273, -48, 122],
      [289, -9, 104],
    ],
    dualshock: [
      [128, -71, 60],
      [161, -70, 94],
      [198, -72, 119],
      [228, -71, 127],
      [254, -60, 132],
      [284, -21, 122],
    ],
    'dualshock-3': [
      [128, -71, 60],
      [161, -70, 94],
      [197, -61, 102],
      [225, -58, 113],
      [260, -48, 115],
      [284, -21, 122],
    ],
    'xbox-one': [
      [128, -71, 72],
      [161, -73, 87],
      [190, -78, 107],
      [226, -74, 129],
      [259, -58, 135],
      [284, -21, 134],
    ],
    'xbox-360': [
      [128, -71, 72],
      [161, -73, 87],
      [197, -64, 110],
      [230, -58, 122],
      [255, -46, 120],
      [287, -25, 110],
    ],
    'switch-2': [
      // Section limits from Nintendo's top view. The two sides of the
      // grip meet at one tangent, without the generic squared-off end.
      [119, -69, 59],
      [159, -73, 73],
      [200, -75, 107],
      [233, -67, 130],
      [252, -55, 135],
      [273, -34, 126],
      [289, -5, 99],
      [297, 21, 68],
      [299, 41, 48],
    ],
    switch: [
      [125, -71, 64],
      [168, -74, 74],
      [192, -76, 101],
      [221, -72, 126],
      [246, -58, 130],
      [282, -17, 121],
    ],
  }
  const grip = grips[p] ?? [
    [128, -71, z + 4],
    [161, -73, z + 19],
    [193, -73, z + 40],
    [226, -68, z + 59],
    [255, -54, z + 64],
    [284, -21, z + 66],
  ]
  const profile: Depth[] = [[0, -69, z], [90, -69, z], ...grip]
  if (p !== 'switch-2') profile.push([297, 22, z + 41], [300, 65, 66])
  return profile
}
function depths(profile: Depth[], x: number) {
  const i = profile.findIndex((d) => d[0] >= Math.abs(x))
  if (i < 0) return profile[profile.length - 1]
  if (i === 0) return profile[0]
  const a = profile[i - 1],
    b = profile[i],
    t = (Math.abs(x) - a[0]) / (b[0] - a[0])
  const sample = (k: number) => {
    const prev = profile[i - 2] ?? a,
      next = profile[i + 1] ?? b
    const tangent = (left: Depth, mid: Depth, right: Depth) =>
      (mid[k] - left[k]) * (right[k] - mid[k]) > 0 ? (right[k] - left[k]) / (right[0] - left[0]) : 0
    return (
      a[k] +
      t * t * (3 - 2 * t) * (b[k] - a[k]) +
      t * (1 - t) * (b[0] - a[0]) * ((1 - t) * tangent(prev, a, b) - t * tangent(a, b, next))
    )
  }
  return [x, sample(1), sample(2)]
}
// Sample the same contour for every camera. Slice at the authored joins and
// cluster additional sections near the sides where the surface turns fastest.
function buildShell(
  curve: Contour,
  r: number,
  scale: number,
  lift: number,
  depth: Depth[],
  roundness: number,
) {
  const points: number[][] = [],
    joins: number[] = []
  let [x, y] = curve[0]
  const push = (u: number, v: number) => points.push([r - u, (v - lift) * scale])
  push(x, y)
  for (const segment of [...curve.slice(1), curve[0]]) {
    joins.push(r - x)
    const [a, b, c, d, e, f] = segment
    if (segment.length === 2) push(a, b)
    else
      for (let i = 1; i <= 40; i++) {
        const t = i / 40,
          s = 1 - t
        if (segment.length === 4)
          push(s * s * x + 2 * s * t * a + t * t * c, s * s * y + 2 * s * t * b + t * t * d)
        else
          push(
            s ** 3 * x + 3 * s * s * t * a + 3 * s * t * t * c + t ** 3 * e,
            s ** 3 * y + 3 * s * s * t * b + 3 * s * t * t * d + t ** 3 * f,
          )
      }
    x = segment.at(-2)!
    y = segment.at(-1)!
  }
  const xs = points.map((p) => p[0])
  const min = Math.min(...xs),
    max = Math.max(...xs)
  const count = Math.ceil(44 + (max - min) / 8)
  for (let i = 0; i <= count; i++)
    joins.push(min + (max - min) * (0.5 - 0.5 * Math.cos((Math.PI * i) / count)))
  const stations: Section[] = []
  for (const x of [...new Set(joins)].sort((a, b) => a - b)) {
    let top = Infinity,
      bottom = -Infinity
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      if (x < Math.min(a[0], b[0]) - 1e-7 || x > Math.max(a[0], b[0]) + 1e-7 || a[0] === b[0]) continue
      const y = a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0])
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
    const [, front, back] = depths(depth, x)
    if (Number.isFinite(top)) stations.push([x, top, Math.max(top + 0.01, bottom), front, back])
  }
  return loft(stations, roundness, (v) => v, 1)
}
export function createSolid(
  pad: Pad,
  width: number,
  curves: Contour[],
  scale: number,
  lift: number,
  keys: KeyShape[],
) {
  const r = width / 2,
    depth = depthProfile(pad, r)
  const handheld = pad === 'deck' || isCompactStick(pad)
  const hulls = curves.map((c) =>
    buildShell(
      c,
      r,
      scale,
      lift,
      depth,
      handheld ? 0.34 : pad === 'sn-30' ? 0.42 : pad === 'switch-2' ? 0.85 : 0.66,
    ),
  )
  const z = depth[0][2]
  const bumper = (id: 'lb' | 'rb') => {
    const k = keys.find((k) => k.id === id)!
    const side = id === 'lb' ? 1 : -1
    if (pad === 'sn-30') return sn30Switch(side, false)
    const b = k.w / 2
    const center = r - k.x - b
    // Stations run from the inside edge to the outer shoulder. Measured
    // front and back limits control the width of the finger contact patch.
    const sony = gamepads[pad].style === 'sony'
    const pro = gamepads[pad].layout === 'pro'
    const deck = pad === 'deck'
    const compact = handheld && !deck
    const front = compact ? -17 : deck ? -28 : pad === 'dualsense' ? -69 : -55
    const back = compact ? 5 : deck ? 13 : pad === 'dualsense' ? -5 : pro ? -13 : -17
    const rise = sony ? 13 : pro ? 34 : compact ? 37 : 23
    const bend = pro ? 10 : sony || compact ? 0 : 6
    return loft(
      [
        [-b, 5, 30, front + 5, back - 7],
        [-b + 9, 0, 35, front + 1, back - 4],
        [-b * 0.42, 0, 38, front, back],
        [b * 0.3, 3, 41, front + 3, back - bend * 0.25],
        [b * 0.78, rise * 0.41, 48, front + 9, back - bend * 0.7],
        [b, rise, rise + 21, front + (back - front) * 0.52, back - bend],
      ],
      0.56,
      ([u, y, d]) => [center + side * u, y, d],
      2,
    )
  }
  const controls = keys
    .filter((k) => !['lt', 'rt', 'lb', 'rb'].includes(k.id))
    .map((k) => {
      const x = r - k.x - k.w / 2,
        y = k.y + k.h / 2
      const face = depths(depth, x)[1]
      const height =
        k.kind === 'stick'
          ? pad === 'deck'
            ? 46
            : handheld
              ? 34
              : pad === 'switch-2'
                ? 36
                : 42
          : pad === 'switch-2'
            ? k.w > 40
              ? 10
              : k.dpad
                ? 8
                : 5
            : k.kind === 'circle'
              ? 12
              : 7
      const center: Point = [x, y, face - height]
      return {
        key: k,
        center,
      }
    })
  return { hulls, bumpers: { lb: bumper('lb'), rb: bumper('rb') }, controls, z }
}
export type Solid = ReturnType<typeof createSolid>
