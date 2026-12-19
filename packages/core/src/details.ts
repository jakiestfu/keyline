import type { Component } from './models.js'
import type { Pad } from './pads.js'
import type { Point } from './projection.js'

// Drape panel lines over the front or back skin once, in model coordinates.
// These strokes go through the same hidden-line pass as the triangle edges.
export function details(pad: Pad, parts: Component[]) {
  const shell = parts.filter((part) => !part.id)
  const lines: Point[][] = []
  let upper = false
  const upperShell = shell.map((part) => ({
    ...part,
    points: part.points.map(([x, y, z]) => [x, z, y]),
  }))
  const at = (x: number, y: number, back: boolean): Point | undefined => {
    let z = -Infinity
    const sign = back ? 1 : -1
    for (const { points, faces } of upper ? upperShell : shell)
      for (let i = 0; i < faces.length; i += 3) {
        const a = points[faces[i]],
          b = points[faces[i + 1]],
          c = points[faces[i + 2]]
        if (
          x < Math.min(a[0], b[0], c[0]) ||
          x > Math.max(a[0], b[0], c[0]) ||
          y < Math.min(a[1], b[1], c[1]) ||
          y > Math.max(a[1], b[1], c[1])
        )
          continue
        const bx = b[0] - a[0],
          by = b[1] - a[1],
          cx = c[0] - a[0],
          cy = c[1] - a[1]
        const d = bx * cy - by * cx
        if (Math.abs(d) < 1e-7) continue
        const u = ((x - a[0]) * cy - (y - a[1]) * cx) / d,
          v = ((y - a[1]) * bx - (x - a[0]) * by) / d
        if (u >= 0 && v >= 0 && u + v <= 1)
          z = Math.max(z, sign * (a[2] * (1 - u - v) + b[2] * u + c[2] * v))
      }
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
  const xbox = pad === 'xbox' || pad === 'xboxOne' || pad === 'standard'
  if (xbox || pad === 'xbox360') {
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
      line([
        [59, 164],
        [97, 164],
        [124, 191],
        [124, 229],
        [97, 256],
        [59, 256],
        [32, 229],
        [32, 191],
        [59, 164],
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
    if (pad === 'dualshock') box(0, 78, 197, 110, 14)
    if (pad === 'dualsense') box(0, 227, 34, 10, 5)
    if (pad !== 'dualshock3') {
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
  if (pad === 'sn30') {
    ring(-176, 116, 82)
    box(36, 188, 21, 21, 4)
    box(0, 112, 166, 60, 8, true)
    for (const s of [-1, 1]) for (const y of [70, 166]) ring(s * 254, y, 5, true)
  }
  if (pad === 'switch') box(43, 127, 23, 23, 4)
  if (pad === 'switch2') {
    for (const s of [-1, 1]) {
      line([
        [s * 228, 51],
        [s * 236, 85],
        [s * 236, 127],
        [s * 225, 174],
        [s * 204, 219],
        [s * 178, 256],
        [s * 157, 280],
        [s * 132, 287],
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
  if (pad === 'switch2Handheld' || pad === 'joycon2') {
    const r = pad === 'joycon2' ? 210 : 544
    if (pad === 'switch2Handheld') {
      box(0, 232, 700, 394, 6)
      box(0, 312, 752, 264, 10, true)
      box(0, 292, 676, 224, 10, true)
    }
    for (const s of [-1, 1]) {
      for (const back of [false, true])
        line(
          [
            [s * (r - 142), 7],
            [s * (r - 142), 460],
          ],
          back,
        )
      box(s * (r - 117), 113, 26, 48, 12, true)
      for (const y of [148, 399]) ring(s * (r - 117), y, 4, true)
      if (pad === 'joycon2') {
        for (const y of [77, 312]) box(s * (r - 155), y + 36, 9, 73, 4)
        for (let i = 0; i < 4; i++) box(s * (r - 155), 211 + 13 * i, 4, 5, 1)
      }
    }
  }
  if (pad === 'switchOLED') {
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
  if (pad === 'switchLite') {
    box(0, 185, 538, 319, 11)
    for (const s of [-1, 1]) {
      box(s * 156, 334, 86, 8, 4, true)
      for (const y of [81, 296]) ring(s * 381, y, 4, true)
    }
  }
  if (pad === 'deck') box(0, 235, 604, 375, 4)
  if (!['dualshock', 'xbox360'].includes(pad)) {
    for (const id of ['ls', 'rs']) {
      const part = parts.find((p) => p.id === id)
      if (!part) continue
      const xs = part.points.map((p) => p[0]),
        ys = part.points.map((p) => p[1])
      const x = (Math.max(...xs) + Math.min(...xs)) / 2,
        y = (Math.max(...ys) + Math.min(...ys)) / 2
      const radius = Math.max(...xs) - x
      // The dust boot seats inside the bezel. Its contact line closes the
      // visible stem at oblique angles and disappears under the cap head-on.
      if (part.grip && pad !== 'switch2') ring(x, y, radius * 0.78)
      ring(x, y, radius + (pad === 'deck' ? 18 : pad === 'switch2' ? 11 : 4))
    }
  }
  // The pocket stays fixed to the case as the trigger rotates into it.
  if (['xbox', 'sn30', 'dualshock3'].includes(pad)) {
    for (const lever of parts.filter((p) => p.id === 'rt' || p.id === 'lt')) {
      const xs = lever.points.map((p) => p[0]),
        ys = lever.points.map((p) => p[1])
      const l = Math.min(...xs) - 3,
        r = Math.max(...xs) + 3,
        b = Math.max(...ys) + 5,
        t = Math.min(...ys)
      line(
        [
          [l + 9, t],
          [l, b - 14],
          [l + 2, b - 4],
          [l + 11, b],
          [r - 11, b],
          [r - 2, b - 4],
          [r, b - 14],
          [r - 9, t],
        ],
        true,
      )
    }
  }
  if (!['deck', 'joycon', 'joycon2', 'switchLite', 'switchOLED', 'xbox360'].includes(pad)) {
    upper = true
    const z = pad === 'xbox' ? -18 : pad === 'sn30' ? -8 : 0
    box(0, z, 37, 14, 6)
    line([
      [-10, z],
      [10, z],
    ])
  }
  return lines
}
