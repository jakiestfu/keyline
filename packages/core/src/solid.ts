import { sn30Switch } from './geometry/sn30.js'
import { joySticks, thumbstick } from './thumbstick.js'
import type { Pad } from './pads.js'
import type { KeyShape } from './boards.js'
import { loft, type Point, type Project, type Section } from './projection.js'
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
  if (
    p === 'joycon' ||
    p === 'joycon2' ||
    p === 'switch2Handheld' ||
    p === 'switchOLED' ||
    p === 'switchLite'
  ) {
    const z = ['switchLite', 'switch2Handheld', 'joycon2'].includes(p) ? 28 : 31
    return [
      [0, -z, z],
      [r - 38, -z, z],
      [r - 10, -26, 26],
      [r, -10, 10],
    ]
  }
  if (p === 'sn30')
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
    dualshock3: [
      [128, -71, 60],
      [161, -70, 94],
      [197, -61, 102],
      [225, -58, 113],
      [260, -48, 115],
      [284, -21, 122],
    ],
    xboxOne: [
      [128, -71, 72],
      [161, -73, 87],
      [190, -78, 107],
      [226, -74, 129],
      [259, -58, 135],
      [284, -21, 134],
    ],
    xbox360: [
      [128, -71, 72],
      [161, -73, 87],
      [197, -64, 110],
      [230, -58, 122],
      [255, -46, 120],
      [287, -25, 110],
    ],
    switch2: [
      // Section limits from Nintendo's top view. The two sides of the
      // grip meet at one tangent, without the generic squared-off end.
      [119, -69, 59],
      [159, -73, 73],
      [200, -75, 97],
      [233, -67, 115],
      [252, -55, 117],
      [273, -34, 109],
      [289, -5, 92],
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
  if (p !== 'switch2') profile.push([297, 22, z + 41], [300, 65, 66])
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
function capMesh(kind: KeyShape['kind'], [x, y, z]: Point, r: number, h: number) {
  if (kind !== 'circle' && kind !== 'stick') return
  const stem = kind === 'stick'
  const axis: Project = ([v, u, d]) => [x + u, y + d, z + v]
  const stations: Section[] = stem
    ? [
        [0, -r + 4, r - 4, -r + 4, r - 4],
        [4, -r, r, -r, r],
        [12, -r, r, -r, r],
        [17, -r * 0.53, r * 0.53, -r * 0.53, r * 0.53],
        [h * 0.7, -r * 0.5, r * 0.5, -r * 0.5, r * 0.5],
        [h, -r, r, -r, r],
      ]
    : [
        [0, -r + 3, r - 3, -r + 3, r - 3],
        [3, -r, r, -r, r],
        [h, -r, r, -r, r],
      ]
  return loft(stations, 1, axis, 3)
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
  const handheld =
    pad === 'deck' ||
    pad === 'joycon' ||
    pad === 'joycon2' ||
    pad === 'switch2Handheld' ||
    pad === 'switchLite' ||
    pad === 'switchOLED'
  const hulls = curves.map((c) =>
    buildShell(
      c,
      r,
      scale,
      lift,
      depth,
      handheld ? 0.34 : pad === 'sn30' ? 0.42 : pad === 'switch2' ? 0.85 : 0.66,
    ),
  )
  const z = depth[0][2]
  // Carry the molded shoulder around the pocket. Ease the extra material
  // into the palm rest without moving the XY outline seen from the front.
  const shoulder = keys.find((k) => k.id === 'lb')!
  const centerX = r - shoulder.x - shoulder.w / 2
  const [span, reach, lip] = gamepads[pad].shoulder
  // The tablet and magnetic rails have a uniform depth behind the controls.
  for (const mesh of pad === 'sn30' || pad === 'switch2'
    ? []
    : pad === 'switch2Handheld' || pad === 'joycon2'
      ? hulls.slice(0, 2)
      : hulls)
    for (const ring of mesh) {
      const dx = Math.abs(Math.abs(ring[0][0]) - centerX)
      const blend = Math.min(1, Math.max(0, (span * 0.48 + 57 - dx) / 57))
      const shoulderDepth = z + 33 + lip * 0.8
      for (let j = 7; j <= 15; j++) {
        const v = ring[j]
        const depth = shoulderDepth - (Math.max(0, j - 11) ** 2 * (shoulderDepth - 14)) / 23
        const falloff = Math.min(1, Math.max(0, (reach + 130 - v[1]) / 115))
        const weight = blend * blend * (3 - 2 * blend) * falloff
        v[2] += Math.max(0, depth - v[2]) * weight
        // Wrap the outside cheek forward around the shoulder cutout.
        const forward = Math.min(1, Math.max(0, (j - 8) / 4))
        v[1] -= (v[1] - ring[16][1]) * forward * weight * 0.52
      }
    }
  const bumper = (id: 'lb' | 'rb') => {
    const k = keys.find((k) => k.id === id)!
    const side = id === 'lb' ? 1 : -1
    if (pad === 'sn30') return sn30Switch(side, false)
    const b = k.w / 2
    const center = r - k.x - b
    // The outer edge rolls down to meet the grip. The upper edge is tangent
    // to the original front silhouette, including the thin Xbox rim.
    const lip = Math.min(-7, (z < 42 ? 6 : 18) - z)
    if (pad === 'switch2') {
      // The bumper wraps over the shell. Its inner tip sits below the
      // center ridge and the outer tip follows the downward shoulder arc.
      return loft(
        [
          [-b, 12, 36, -40, lip - 5],
          [-b + 15, 3, 39, -54, lip],
          [-b + 28, 0, 40, -59, lip],
          [8, 5, 45, -63, lip],
          [39, 12, 51, -59, lip - 2],
          [b - 8, 25, 57, -52, lip - 6],
          [b, 47, 56, -42, lip - 10],
        ],
        0.6,
        ([u, y, d]) => [center + side * u, y, d + z],
        2,
      )
    }
    if (pad === 'dualsense' || pad === 'dualshock') {
      // Both triggers sit behind a narrow shoulder lip. The hinge location
      // is shared with the corresponding controller's trigger assembly.
      return loft(
        [
          [-b, 5, 31, -50, lip - 6],
          [-b + 7, 0, 34, -58, lip],
          [0, 1, 37, -61, lip],
          [b - 5, 9, 41, -56, lip - 3],
          [b, 17, 42, -45, lip - 7],
        ],
        0.55,
        ([u, y, d]) => [center + side * u, y, d + z],
        2,
      )
    }
    const low = 49
    return loft(
      [
        [-b, 8, 39, -z - 11, lip - 5],
        [-b + 9, 0, 41, -z - 26, lip],
        [b * 0.08, 0, 45, -z - 33, lip],
        [b * 0.62, 7, 48, -z - 29, lip - 1],
        [b * 0.89, 24, low, -z - 21, lip - 6],
        [b, low - 3, low + 6, -z - 10, lip - 10],
      ],
      0.6,
      ([u, y, d]) => [center + side * u, y, d + z],
    )
  }
  const controls = keys
    .filter((k) => !['lt', 'rt', 'lb', 'rb'].includes(k.id))
    .map((k) => {
      const x = r - k.x - k.w / 2,
        y = k.y + k.h / 2
      const face = depths(depth, x)[1]
      const height =
        k.kind === 'stick' ? (pad === 'sn30' ? 41.5 : handheld ? 34 : 56) : k.kind === 'circle' ? 12 : 7
      const center: Point = [x, y, face - height]
      return {
        id: k.id,
        center,
        mesh:
          k.kind === 'stick' && joySticks(pad)
            ? thumbstick(center, k.w / 2, height)
            : capMesh(k.kind, center, k.w / 2, height),
      }
    })
  return { hulls, bumpers: { lb: bumper('lb'), rb: bumper('rb') }, controls, z }
}
export type Solid = ReturnType<typeof createSolid>
