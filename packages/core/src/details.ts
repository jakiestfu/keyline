import { faceButton } from './geometry/face.js'
import type { KeyShape } from './boards.js'
import { visibility } from './geometry/visibility.js'
import { railDetails } from './geometry/nintendo.js'
import type { Component } from './models.js'
import type { Pad } from './pads.js'
import type { Point } from './projection.js'

// Drape panel lines over the front or back skin once, in model coordinates.
// These strokes go through the same hidden-line pass as the triangle edges.
export function details(pad: Pad, parts: Component[], keys: KeyShape[], width: number) {
  const shell = parts.filter((part) => !part.id && part.name !== 'boot' && !part.regions)
  const lines: Point[][] = []
  let upper = false
  function index(edge: boolean) {
    const scene = visibility()
    for (const part of shell) {
      const points = edge ? part.points.map(([x, y, z]): Point => [x, z, y]) : part.points
      const { faces } = part
      for (let i = 0; i < faces.length; i += 3)
        scene.add(points[faces[i]], points[faces[i + 1]], points[faces[i + 2]], part)
    }
    return scene.surface
  }
  let surface = index(false)
  const profile =
    pad.startsWith('xbox') || pad === 'deck' ? 'dome' : pad === 'dualsense' ? 'lens' : 'flat'
  for (const key of keys)
    if (key.faceHeight) {
      const cap = faceButton(key, width, profile, surface)
      if (cap) parts.push(cap)
    }
  // Fit procedural button skirts and stick boots to the actual housing.
  // Keep the depth limit on boots to bridge open sockets on scanned bodies.
  for (const { name, points, ring } of parts) {
    const boot = name === 'boot'
    if (!ring || (!boot && name !== 'button')) continue
    const rim = boot ? points.slice(-2 * ring, -ring) : points.slice(-ring)
    for (const p of rim) {
      const z = -surface(p[0], p[1], -1)
      if (Number.isFinite(z)) p[2] = boot ? Math.min(p[2], z - 0.85) : z
    }
    if (boot) lines.push([...rim, rim[0]])
  }
  const at = (x: number, y: number, back: boolean): Point | undefined => {
    const sign = back ? 1 : -1
    const z = surface(x, y, sign)
    if (Number.isFinite(z)) return upper ? [x, sign * (z + 0.48), y] : [x, y, sign * (z + 0.48)]
  }
  type Pair = [number, number]
  function line(path: Pair[], back = false) {
    let row: Point[] = []
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i - 1],
        [u, v] = path[i]
      const n = Math.ceil(Math.hypot(x - u, y - v) / 5)
      for (let j = i === 1 ? 0 : 1; j <= n; j++) {
        const p = at(x + ((u - x) * j) / n, y + ((v - y) * j) / n, back)
        if (!p || (row.length && Math.abs(p[upper ? 1 : 2] - row.at(-1)![upper ? 1 : 2]) > 11)) {
          if (row.length > 1) lines.push(row)
          row = []
        }
        if (p) row.push(p)
      }
    }
    if (row.length > 1) lines.push(row)
  }
  function box(x: number, y: number, w: number, h: number, r: number, back = false) {
    const path: Pair[] = []
    for (let i = 0; i < 4; i++) {
      const cx = x + (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r),
        cy = y + (i < 2 ? 1 : -1) * (h / 2 - r)
      const steps = Math.max(3, Math.round(r * 0.31))
      for (let j = 0; j <= steps; j++) {
        const a = ((i + j / steps) * Math.PI) / 2
        path.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
      }
    }
    line([...path, path[0]], back)
  }
  const ring = (x: number, y: number, r: number, back = false) => box(x, y, 2 * r, 2 * r, r, back)
  const xbox = pad === 'xbox' || pad === 'xbox-one'
  if (pad === 'xbox-360' && !parts.some((p) => p.name === 'top_shell')) ring(86, 207, 65)
  if (xbox || pad === 'xbox-360') {
    box(0, 134, 188, 119, 12, true)
    box(0, 87, 49, 11, 4, true)
    line(
      [
        [-10, 143],
        [0, 135],
        [10, 143],
      ],
      true,
    )
    if (xbox)
      line([
        [-92, 45],
        [-63, 66],
        [-29, 79],
        [0, 83],
        [29, 79],
        [63, 66],
        [92, 45],
      ])
    if (pad === 'xbox') {
      box(0, 148, 36, 20, 10)
      line([
        [-5, 147],
        [-5, 152],
        [5, 152],
        [5, 147],
      ])
      line([
        [0, 149],
        [0, 142],
      ])
      for (const s of [-1, 1])
        line(
          [
            [s * 125, 104],
            [s * 142, 164],
            [s * 193, 223],
            [s * 217, 285],
            [s * 225, 357],
          ],
          true,
        )
    }
  }
  if (pad.startsWith('dual')) {
    // Fill the missing panel seams on the compact shell with model-space
    // samples. Imported Sony shells already carry these physical edges.
    if (!parts.some((p) => p.name === 'top_shell'))
      for (const s of [-1, 1]) {
        if (pad === 'dualsense')
          line([
            [s * 130, 22],
            [s * 115, 28],
            [s * 93, 125],
            [s * 104, 145],
            [s * 162, 189],
            [s * 205, 241],
            [s * 228, 288],
            [s * 252, 372],
            [s * 259, 388],
          ])
        if (pad === 'dualshock') {
          line([
            [s * 148, 253],
            [s * 160, 273],
            [s * 172, 287],
            [s * 187, 295],
            [s * 212, 302],
            [s * 240, 306],
            [s * 261, 306],
            [s * 278, 299],
            [s * 290, 289],
            [s * 299, 269],
          ])
        }
      }
    if (pad === 'dualshock') box(0, 78, 197, 110, 14)
    if (pad === 'dualsense') {
      box(0, 227, 34, 10, 5)
      if (!parts.some((p) => p.name.includes('touch')))
        line([
          [-112, 20],
          [-82, 136],
          [-75, 143],
          [75, 143],
          [82, 136],
          [112, 20],
          [-112, 20],
        ])
    }
    if (pad !== 'dualshock-3') {
      for (let i = -3; i <= 3; i++)
        for (let j = 0; j < (Math.abs(i) < 3 ? 3 : 2); j++) ring(i * 9, 150 + j * 7, 1.55)
    } else {
      for (const s of [-1, 1]) ring(s * 184, 128, 79)
    }
    box(0, 151, 150, 59, 6, true)
    for (const s of [-1, 1]) {
      ring(s * 113, 79, 5, true)
      ring(s * 210, 260, 5, true)
    }
  }
  if (pad === 'sn-30') {
    // The faceplate ends at the two raised stick bezels.
    box(0, 123, 548, 204, 102)
    ring(177, 207, 14)
    box(0, 101, 142, 41, 20)
    box(0, 65, 166, 68, 6, true)
    for (const s of [-1, 1]) {
      ring(s * 98, 44, 6, true)
      ring(s * 266, 158, 6, true)
      ring(s * 90, 187, 54, true)
    }
    ring(0, 192, 6, true)
  }
  if (pad === 'switch') box(43, 127, 23, 23, 4)
  if (pad === 'switch-2') {
    for (const s of [-1, 1]) {
      line([
        [s * 231, 54],
        [s * 239, 75],
        [s * 243, 97],
        [s * 243, 133],
        [s * 239, 158],
        [s * 231, 184],
        [s * 220, 208],
        [s * 204, 234],
        [s * 186, 257],
        [s * 171, 272],
        [s * 155, 282],
        [s * 139, 286],
        [s * 123, 287],
        [0, 287],
      ])
      line(
        [
          [s * 140, 242],
          [s * 171, 203],
          [s * 182, 198],
          [s * 195, 206],
          [s * 207, 246],
          [s * 204, 258],
          [s * 163, 285],
          [s * 157, 281],
          [s * 140, 242],
        ],
        true,
      )
    }
  }
  if (pad === 'switch-2-handheld' || pad === 'joy-con-2') {
    const r = pad === 'joy-con-2' ? 210 : 544
    if (pad === 'switch-2-handheld') {
      box(0, 232, 700, 394, 6)
      box(0, 312, 752, 264, 10, true)
      box(0, 292, 676, 224, 10, true)
    }
    for (const s of [-1, 1]) {
      if (pad === 'switch-2-handheld')
        for (const back of [false, true])
          line(
            [
              [s * (r - 142), 7],
              [s * (r - 142), 460],
            ],
            back,
          )
      box(s * (r - 113), 81, 32, 30, 8, true)
      for (const y of [148, 399]) ring(s * (r - 117), y, 4, true)
      if (pad === 'joy-con-2') {
        railDetails(s, lines)
        for (let i = 0; i < 4; i++) box(s * (r - 155), 211 + 13 * i, 4, 5, 1)
      }
    }
  }
  if (pad === 'switch-oled') {
    for (const s of [-1, 1]) {
      for (const back of [true, false])
        line(
          [
            [s * 349, 7],
            [s * 349, 401],
          ],
          back,
        )
      for (const y of [90, 331]) ring(s * 449, y, 5, true)
    }
    box(0, 203, 640, 363, 10)
    box(0, 287, 654, 208, 5, true)
  }
  if (pad === 'switch-lite') {
    box(0, 185, 538, 319, 11)
    for (const s of [-1, 1]) {
      box(s * 156, 334, 86, 8, 4, true)
      for (const y of [81, 296]) ring(s * 381, y, 4, true)
    }
  }
  if (pad === 'joy-con') {
    box(100, 295, 24, 24, 4)
    ring(100, 295, 8)
  }
  if (pad === 'deck') {
    box(0, 235, 604, 377, 4)
    for (const sign of [-1, 1]) {
      box(sign * 414, 229, 130, 130, 15)
      for (let i = 0; i < 6; i++)
        line([
          [sign * 354, 360 + i * 7],
          [sign * 422, 360 + i * 7],
        ])
    }
    box(-389, 330, 64, 29, 14)
  }
  if (!['deck', 'joy-con', 'joy-con-2', 'switch-lite', 'switch-oled', 'xbox-360'].includes(pad)) {
    upper = true
    surface = index(true)
    const z = pad === 'xbox' ? -18 : pad === 'sn-30' ? -13 : 0
    if (pad === 'sn-30') {
      ring(41, z, 8)
      ring(-41, z, 2.2)
      line([
        [-52, 3],
        [52, 3],
      ])
      for (const side of [-1, 1]) {
        line([
          [side * 58, 9],
          [side * 58, 3],
          [side * 77, 3],
        ])
        line([
          [side * 260, 3],
          [side * 298, 3],
        ])
      }
    }
    box(0, z, 37, 14, 6)
    line([
      [-10, z],
      [10, z],
    ])
  }
  return lines
}
