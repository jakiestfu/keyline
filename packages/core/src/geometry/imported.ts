import { joySticks, thumbstick } from '../thumbstick.js'
import type { KeyShape } from '../boards.js'
import { gamepads, type Pad } from '../devices/catalog.js'
import { sn30Switch } from './sn30.js'
import { buildTrigger } from './trigger.js'
import { registerLoader } from '../models.js'
import { extent, sweep, stickParts, type Component } from './surfaces.js'
import { loft, rad, type Point } from '../projection.js'
type Encoded = [string, string, number, string, ...number[]]
type Pack = Partial<Record<Pad, Encoded[]>>

type Stations = Partial<Record<Pad | 'trigger', number[][][]>>

export function install(files: Pack, stations: Stations) {
  registerLoader((pad, width, height, keys) => load(files, stations, pad, width, height, keys))
}
function decode([id, name, n, encoded, px = 0, py = 0, pz = 0, sweep = 0]: Encoded) {
  const data = atob(encoded)
  let i = 0
  function delta() {
    let value = 0,
      shift = 0,
      b
    do {
      b = data.charCodeAt(i++)
      value |= (b & 127) << shift
      shift += 7
    } while (b & 128)
    return (value >>> 1) ^ -(value & 1)
  }
  const points: Point[] = []
  let x = 0,
    y = 0,
    z = 0
  for (let j = 0; j < n; j++)
    points.push([(x += delta()) / 2048, (y += delta()) / 2048, (z += delta()) / 2048])
  const faces: number[] = []
  let ix = 0
  while (i < data.length) faces.push((ix += delta()))
  return { id, name, points, faces, pivot: [px, py, pz] as Point, sweep, edges: [] as number[] }
}
function scanBody(data: number[][][], height: number, pad: Pad) {
  const ys = data.flat().map((a) => a[0]),
    top = Math.min(...ys),
    bottom = Math.max(...ys)
  const shell: Point[][] = []
  const offset = pad === 'sn30' ? 6 : pad === 'xbox' ? 15 : 9
  for (let j = 1 - data.length; j < data.length; j++) {
    const x = 300 * Math.sin((j * Math.PI) / (data.length - 1) / 2)
    const row: Point[] = data[Math.abs(j)].map(([v, d]) => {
      const y = offset + ((v - top) * (height - offset)) / (bottom - top)
      let z = -d * (pad === 'sn30' ? 0.416 : 0.387)
      // Leave a seat for the trigger, omitted by the convex skin extraction.
      if (pad !== 'sn30' && z > 8) {
        const distance = Math.abs(Math.abs(x) - 176)
        const opening =
          Math.min(1, Math.max(0, (64 - distance) / 22)) * Math.min(1, Math.max(0, (115 - y) / 40))
        z -= opening * (z - 8) * 0.64
      }
      return [x, y, z]
    })
    // The two long facets across the Series trigger seat twist as the grip
    // curves away. Subdivide them so diagonal triangles do not cut sawteeth
    // into the contact line between the cap and the housing.
    if (pad === 'xbox') {
      for (const i of [20, 19]) {
        const a = row[i],
          b = row[i + 1]
        const split = (u: number) => a.map((v, k) => v + (b[k] - v) * u) as Point
        row.splice(i + 1, 0, split(0.25), split(0.5), split(0.75))
      }
    }
    shell.push(row)
  }
  return sweep(shell)
}
function seat(part: Component, body: Component, pad: Pad, keys: KeyShape[]) {
  const { id, points } = part
  const key = keys.find((k) => k.id === id)
  if (!key || ['lt', 'rt', 'lb', 'rb'].includes(id)) return
  const at = (i: number) => points.map((p) => p[i])
  const mid = (i: number) => (Math.max(...at(i)) + Math.min(...at(i))) / 2
  const x = 300 - key.x - key.w / 2,
    y = key.y + key.h / 2
  const a = mid(0),
    b = mid(1)
  const stick = id === 'ls' || id === 'rs'
  const direction = ['up', 'down', 'left', 'right'].includes(id)
  const scale = stick
    ? pad === 'sn30'
      ? 0.76
      : 0.91
    : direction
      ? 1
      : Math.min(pad === 'sn30' ? 2 : 1.3, key.w / (Math.max(...at(0)) - Math.min(...at(0))))
  const top = Math.min(
    ...body.points.filter((p) => Math.abs(p[0] - x) < 22 && Math.abs(p[1] - y) < 27).map((p) => p[2]),
  )
  const lift = Number.isFinite(top) ? top : -60
  const scaleY =
    stick || direction
      ? scale * (pad === 'sn30' ? 1.57 : 1)
      : key.h / (Math.max(...at(1)) - Math.min(...at(1)))
  const dz = stick ? lift + (pad === 'sn30' ? 68 : 72) : lift - 9 - Math.min(...at(2))
  for (const p of points) {
    p[0] = x + (p[0] - a) * scale
    p[1] = y + (p[1] - b) * scaleY
    p[2] += dz
  }
}

function load(
  files: Pack,
  stations: Stations,
  pad: Pad,
  width: number,
  height: number,
  keys: KeyShape[],
) {
  const source =
    files[pad] ??
    (pad === 'xbox'
      ? files.xboxOne
      : pad === 'sn30'
        ? files.switch
        : pad === 'dualshock3'
          ? files.dualshock
          : undefined)
  if (!source) return
  let parts: Component[] = source.map(decode)
  const values = parts.flatMap((p) => p.points)
  const bounds = [0, 1, 2].map((i) => {
    const a = values.map((p) => p[i])
    return [Math.min(...a), Math.max(...a)]
  })
  const [[left, right], [bottom, top], [start, end]] = bounds
  const scale = width / (right - left)
  const convert = ([x, y, z]: Point): Point => [
    ((right + left) / 2 - x) * scale,
    ((z - start) * height) / (end - start),
    ((top + bottom) / 2 - y) * scale,
  ]
  for (const part of parts) {
    part.points = part.points.map(convert)
    part.pivot = convert(part.pivot)
    if (pad === 'switchLite' && part.name === 'shell') part.name = 'envelope'
    const { id } = part
    const shoulder = id === 'lt' || id === 'rt'
    for (const point of part.points) {
      if (id && !shoulder && !['lb', 'rb', 'ls', 'rs'].includes(id)) point[2] -= 4
      if (id === 'lb' || id === 'rb') {
        point[1] -= 2
        if (pad === 'xbox') point[1] = 16 + (point[1] - 9) * 0.58
      }
    }
  }
  const scan = stations[pad]
  if (scan) {
    const body = scanBody(scan, height, pad)
    parts = parts
      .filter((a) => a.id)
      .map((part) => {
        if (pad === 'xbox' && stations.trigger && (part.id === 'lt' || part.id === 'rt')) {
          const [x, y, z] = part.pivot
          const direction = part.id === 'rt' ? -1 : 1
          return sweep(
            stations.trigger.map((row) =>
              row.map(([a, b, d]) => [x + direction * a * 0.387, y + d * 0.387, z - b * 0.387]),
            ),
            part,
          )
        }
        seat(part, body, pad, keys)
        return part
      })
    parts.push(body)
  }
  if (pad === 'xbox' || pad === 'xboxOne' || pad === 'deck') fitLevers(parts, pad)
  if (pad === 'deck') parts = refineDeck(parts)
  // The first generation capture switch is represented by a draped square.
  if (pad === 'joycon') parts = parts.filter((p) => p.name !== 'misc')
  fitSticks(parts, keys, pad)
  if (pad === 'joycon') {
    for (const p of parts) if (p.name === 'top_shell') p.name = 'envelope'
  }
  if (pad === 'sn30') {
    // The donor's shoulder buttons and pivots have no relation to the
    // stacked switches. Exclude them even from the calibration bounds.
    parts = parts.filter((part) => !['lb', 'rb', 'lt', 'rt'].includes(part.id))
  }
  calibrate(parts, pad, width, height)
  if (pad === 'sn30') {
    for (const id of ['lt', 'rt'] as const) {
      const bar = sweep(sn30Switch(id === 'lt' ? 1 : -1, false))
      bar.id = id[0] + 'b'
      parts.push(bar, buildTrigger(pad, id, 0, 0))
    }
  }
  return parts
}

// Fit once at rest, before topology and before trigger movement. Points shared by
// adjoining rings, groove paths and hinge anchors must be transformed exactly once.
function calibrate(parts: Component[], pad: Pad, width: number, height: number) {
  const { size, depth } = gamepads[pad]
  if (!depth) return
  const points = parts.flatMap((p) => p.points)
  const y = extent(points, 1),
    z = extent(points, 2)
  const units = height / size[1]
  // In the top view of the SN30 Pro the stick tips, faceplate and rear
  // switch edges sit at 0, 30 and 100 percent of its 33 mm thickness.
  const body = pad === 'sn30' ? extent(parts.find((part) => !part.id)!.points, 2) : undefined
  const vertices = new Set(points)
  for (const part of parts) {
    vertices.add(part.pivot)
    for (const line of part.grip ?? []) for (const p of line) vertices.add(p)
  }
  // The source includes a wide rail attachment on the inner edge. Narrow
  // only the rail so that the face buttons and stick caps stay circular.
  const rail = width / 2 - size[0] * units
  const inner = pad === 'joycon' ? Math.min(...points.map((p) => Math.abs(p[0]))) : 0
  const seam = 62
  for (const p of vertices) {
    if (pad === 'joycon' && Math.abs(p[0]) < seam)
      p[0] = Math.sign(p[0]) * (rail + ((Math.abs(p[0]) - inner) * (seam - rail)) / (seam - inner))
    if (body) {
      p[1] = (p[1] * height) / y.max
      const face = -45,
        back = 49,
        tip = 51 - depth * units
      p[2] =
        p[2] < body.min
          ? tip + ((p[2] - z.min) * (face - tip)) / (body.min - z.min)
          : face + ((p[2] - body.min) * (back - face)) / body.size
    } else {
      p[1] = ((p[1] - y.min) * height) / y.size
      p[2] = ((p[2] - z.center) * depth * units) / z.size
    }
  }
}

// Separate the fixed dust boot from the clickable crown. The imported meshes
// group both under one button, making the whole socket move and invert on press.
function fitSticks(parts: Component[], keys: KeyShape[], pad: Pad) {
  for (const id of ['ls', 'rs']) {
    const points = parts.filter((p) => p.id === id).flatMap((p) => p.points)
    if (!points.length) continue
    const x = extent(points, 0).center,
      y = extent(points, 1).center,
      z = extent(points, 2).min
    const radius = keys.find((k) => k.id === id)!.w / 2
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].id === id) parts.splice(i, 1)
    if (pad === 'joycon')
      for (const part of parts)
        if (part.name === 'top_shell')
          for (const p of part.points) if (p[2] < 0 && Math.hypot(p[0] - x, p[1] - y) < 35) p[2] = -26.3
    if (joySticks(pad)) {
      parts.push(...stickParts(thumbstick([x, y, z], radius, 30), id))
      continue
    }
    const height = pad === 'switchLite' ? 31 : pad === 'deck' ? 49 : 60
    const rows = loft(
      [
        [0, -radius + 3, radius - 3, -radius + 3, radius - 3],
        [3, -radius, radius, -radius, radius],
        [height * 0.23, -radius, radius, -radius, radius],
        [height * 0.32, -radius * 0.54, radius * 0.54, -radius * 0.54, radius * 0.54],
        [height * 0.56, -radius * 0.48, radius * 0.48, -radius * 0.48, radius * 0.48],
        [height * 0.86, -radius, radius, -radius, radius],
        [height, -radius * 1.12, radius * 1.12, -radius * 1.12, radius * 1.12],
      ],
      1,
      ([d, u, v]) => [x + u, y + v, z + d],
      2,
    )
    const rim = rows[0].map(([a, b, c]): Point => [x + (a - x) * 0.84, y + (b - y) * 0.84, c - 0.2])
    parts.push(sweep(rows.slice(6)), { ...sweep(rows.slice(0, 7)), id, grip: [[...rim, rim[0]]] })
  }
}

function refineDeck(parts: Component[]) {
  // Replace the decimated speaker perforations and trackpad bevels with
  // continuous panel contours on the same skin. Keep the original rear grips.
  for (const part of parts) {
    if (part.name === 'shell') {
      // Weld each small grille into a fan. Simply flattening both walls of
      // the slot leaves duplicate triangles with conflicting winding.
      const { points, faces } = part
      const roots = new Map<number, number>()
      const weld = points.map(([x, y, z], i) => {
        if (Math.abs(x) < 333 || Math.abs(x) > 440 || y <= 348 || y >= 410 || z >= -28) return i
        const sign = Math.sign(x)
        if (!roots.has(sign)) {
          roots.set(sign, i)
          points[i] = [sign * 385, 380, -53]
        }
        return roots.get(sign)!
      })
      part.faces = []
      for (let i = 0; i < faces.length; i += 3) {
        const a = weld[faces[i]],
          b = weld[faces[i + 1]],
          c = weld[faces[i + 2]]
        if (a !== b && b !== c && c !== a) part.faces.push(a, b, c)
      }
    }
    if (!['south', 'east', 'west', 'north'].includes(part.id)) continue
    // The source includes the socket collar on each face button.
    const x = extent(part.points, 0).center,
      y = extent(part.points, 1).center
    const z = extent(part.points, 2).min
    Object.assign(
      part,
      sweep(
        loft(
          [
            [0, -14, 14, -14, 14],
            [3, -16, 16, -16, 16],
            [21, -16, 16, -16, 16],
          ],
          1,
          ([d, u, v]) => [x + u, y + v, z + d],
          1,
        ),
        part,
      ),
    )
  }

  return parts.filter((p) => p.name !== 'pads' && p.name !== 'menu')
}

// Rotate the cap into its neutral position around the bumper seam. The
// separate Series scan has no axle. Use the molded shoulder seat as its pin.
// Keep the original Deck angle and the donor Xbox One pivot.
function fitLevers(parts: Component[], pad: Pad) {
  const angle = (pad === 'xbox' ? 17 : pad === 'xboxOne' ? 15 : 0) * rad
  const s = Math.sin(angle),
    c = Math.cos(angle)
  for (const lever of parts) {
    if (lever.id !== 'lt' && lever.id !== 'rt') continue
    if (pad === 'xbox') lever.pivot[1] = 25
    if (pad !== 'deck') lever.sweep = 17 * rad
    // Keep a half millimeter of physical clearance at the hinge so the
    // compressed skirt cannot break through the bumper under full travel.
    const clearance = pad === 'xboxOne' ? 0 : 2
    lever.pivot[2] += clearance
    const [cx, cy, cz] = lever.pivot
    for (const p of lever.points) {
      // Leave about 0.4 mm at each edge where simplified triangles otherwise
      // intersect the edge of the bumper, exposing slivers in the front view.
      if (pad !== 'xbox') p[0] = cx + (p[0] - cx) * 0.96
      const y = p[1] - cy,
        z = p[2] + clearance - cz
      p[1] = cy + y * c + z * s
      p[2] = cz - y * s + z * c
    }
  }
}
