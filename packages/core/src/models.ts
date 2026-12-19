import { joySticks, thumbstick, grip } from './thumbstick.js'
import type { KeyShape } from './boards.js'
import { details } from './details.js'
import { frame, parts as shoulderParts } from './shoulders.js'
import { gamepad, type Pad } from './pads.js'
import { loft, type Point } from './projection.js'

type Encoded = [string, string, number, string, ...number[]]
type Pack = Partial<Record<Pad, Encoded[]>>
const files: Pack = {}
type Stations = Partial<Record<Pad | 'trigger', number[][][]>>
const stations: Stations = {}
export function install(data: Pack, scans: Stations) {
  Object.assign(files, data)
  Object.assign(stations, scans)
  cache.clear()
}
export type Component = {
  id: string
  name: string
  points: Point[]
  faces: number[]
  edges: number[]
  pivot: Point
  sweep: number
  grip?: Point[][]
}
const cache = new Map<Pad, { parts: Component[]; lines: Point[][] }>()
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
// Retain adjacency for occluding contours. Creases are selected by dihedral
// angle once, independent of camera orientation or rigid trigger movement.
function topology({ points, faces, edges, name }: Component) {
  const seen = new Map<number, number>(),
    normals: Point[] = []
  for (let i = 0; i < faces.length; i += 3) {
    const a = points[faces[i]],
      b = points[faces[i + 1]],
      c = points[faces[i + 2]]
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx,
      d = Math.hypot(x, y, z) || 1
    normals.push([x / d, y / d, z / d])
    for (let k = 0; k < 3; k++) {
      const u = faces[i + k],
        v = faces[i + ((k + 1) % 3)],
        key = Math.min(u, v) * points.length + Math.max(u, v)
      const index = seen.get(key)
      if (index == null) {
        seen.set(key, edges.length)
        edges.push(u, v, i / 3, -1, 0)
      } else {
        const [nx, ny, nz] = normals[edges[index + 2]]
        edges[index + 3] = i / 3
        edges[index + 4] = name !== 'scan' && (nx * x + ny * y + nz * z) / d < 0.49 ? 1 : 0
      }
    }
  }
}
// Sweep the measured sections around the shell. Both sides share the
// same samples so that the center plane has a single welded seam.
function sweep(rows: Point[][], part?: Component): Component {
  const n = rows[0].length,
    faces: number[] = []
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const a = i * n + k,
        b = i * n + ((k + 1) % n)
      faces.push(a, b, b + n, a, b + n, a + n)
    }
  const end = n * (rows.length - 1)
  for (let k = 2; k < n; k++) faces.push(0, k, k - 1, end, end + k - 1, end + k)
  return {
    ...(part ?? { id: '', name: 'scan', pivot: [0, 0, 0] as Point, sweep: 0 }),
    points: rows.flat(),
    edges: [],
    faces,
  }
}
// Keep the fixed boot out of the cap's fill and input bounds. A single
// convex outline around both pieces would bridge the gap under the lip.
function stickParts(rows: Point[][], id: string) {
  const { crown, stem, grooves } = grip(rows)
  return [sweep(stem), { ...sweep(crown), id, grip: grooves }]
}
function scanBody(data: number[][][], height: number, pad: Pad) {
  const ys = data.flat().map((a) => a[0]),
    top = Math.min(...ys),
    bottom = Math.max(...ys)
  const shell: Point[][] = []
  const offset = pad === 'sn30' ? 18 : pad === 'xbox' ? 15 : 9
  for (let j = 1 - data.length; j < data.length; j++) {
    const x = 300 * Math.sin((j * Math.PI) / (data.length - 1) / 2)
    const row: Point[] = data[Math.abs(j)].map(([v, d]) => {
      const y = offset + ((v - top) * (height - offset)) / (bottom - top)
      let z = -d * (pad === 'sn30' ? 0.416 : 0.387)
      // Leave a seat for the trigger, omitted by the convex skin extraction.
      const distance = Math.abs(Math.abs(x) - (pad === 'sn30' ? 167 : 176))
      const inset =
        Math.min(1, Math.max(0, (64 - distance) / 22)) * Math.min(1, Math.max(0, (115 - y) / 40))
      if (z > 8) z -= inset * (z - 8) * 0.64
      return [x, y, z]
    })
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
      : Math.min(1.3, key.w / (Math.max(...at(0)) - Math.min(...at(0))))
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
// Use the same shell sections, cap profiles and shoulder centers for
// rotation and for the zoomable, fixed-camera Switch 2 illustrations.
function switchModel(pad: Pad, keys: KeyShape[]) {
  const { solid } = gamepad(pad)
  const meshes: Component[] = []
  const add = (rows: Point[][], id = '') => {
    const part = sweep(rows)
    part.id = id
    meshes.push(part)
    return part
  }
  const front = frame(pad, 'rt', {})
  const world = { ...front, project: (p: Point) => p }
  for (const shell of solid.hulls) {
    const rows = shell.filter((_, i) => i % 2 === 0 || i === shell.length - 1)
    add(
      rows.map((row) =>
        row.map(([x, y, z]): Point => {
          // Leave material on either side of the digital trigger slot.
          const dx = Math.abs(Math.abs(x) - front.x)
          const channel =
            Math.min(1, Math.max(0, (60 - dx) / 15)) * Math.min(1, Math.max(0, (122 - y) / 34))
          return [x, y, z - Math.max(0, z - solid.z + 12) * channel]
        }),
      ),
    )
  }
  for (const id of ['lt', 'rt'] as const) {
    const bar = id === 'lt' ? 'lb' : 'rb'
    add(solid.bumpers[bar], bar)
    const cap = add(shoulderParts(pad, world, id, []).cap(0), id)
    cap.name = 'digital'
  }
  for (const {
    id,
    mesh,
    center: [x, y, z],
  } of solid.controls) {
    const key = keys.find((k) => k.id === id)!
    if (mesh && joySticks(pad) && key.kind === 'stick') {
      meshes.push(...stickParts(mesh, id))
    } else if (mesh && key.kind === 'stick') {
      // The Pro cap narrows to its stem at the fourth capMesh station.
      // Only the crown moves with a press. Its inner rim has no Joy-Con cuts.
      const [face] = mesh
      const rim = face.map(([u, v, d]): Point => [x + (u - x) * 0.86, y + (v - y) * 0.86, d - 0.2])
      add(mesh.slice(9))
      add(mesh.slice(0, 10), id).grip = [[...rim, rim[0]]]
    } else if (mesh) {
      add(
        mesh.filter((_, i) => i % 3 === 0),
        id,
      )
    } else {
      const a = key.w / 2,
        b = key.h / 2
      add(
        loft(
          [
            [0, -a + 1, a - 1, -b + 1, b - 1],
            [2, -a, a, -b, b],
            [12, -a, a, -b, b],
          ],
          0.32,
          ([d, u, v]) => [x + u, y + v, z + d],
          1,
        ),
        id,
      )
    }
  }
  return meshes
}

export function model(pad: Pad, width: number, height: number, keys: KeyShape[]) {
  const loaded = cache.get(pad)
  if (loaded) return loaded
  if (pad === 'switch2' || pad === 'switch2Handheld' || pad === 'joycon2') {
    return finish(pad, switchModel(pad, keys))
  }
  const source =
    files[pad] ??
    (pad === 'xbox' || pad === 'standard'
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
    const xbox = source === files.xboxOne
    // Recess the Xbox trigger behind the leading edge of the bumper.
    const recess = shoulder ? (xbox ? 18 : pad === 'deck' ? 6 : 0) : 0
    part.pivot[1] += recess
    for (const point of part.points) {
      point[1] += recess
      if (id && !shoulder && !['lb', 'rb', 'ls', 'rs'].includes(id)) point[2] -= 4
      if (id === 'lb' || id === 'rb') {
        point[1] -= 2
        if (pad === 'xbox') point[1] = 16 + (point[1] - 9) * 0.58
      }
    }
  }
  // Preserve the imported stick locations, replacing the overlapping cap
  // and ring parts with a single continuous surface at each socket.
  if (joySticks(pad)) {
    for (const id of ['ls', 'rs']) {
      const source = parts.filter((part) => part.id === id)
      if (!source.length) continue
      const points = source.flatMap((part) => part.points)
      const mid = (i: number) => {
        const values = points.map((p) => p[i])
        return (Math.max(...values) + Math.min(...values)) / 2
      }
      const z = Math.min(...points.map((p) => p[2]))
      const x = mid(0),
        y = mid(1)
      // This shell embeds its own low-poly ball and socket. Level the seat
      // at its outside rim before adding the boot and the draped socket line.
      if (pad === 'joycon')
        for (const part of parts)
          if (part.name === 'top_shell')
            for (const point of part.points)
              if (point[2] < 0 && Math.hypot(point[0] - x, point[1] - y) < 35) point[2] = -26.3
      const rows = thumbstick([x, y, z], keys.find((k) => k.id === id)!.w / 2, 30)
      parts = parts.filter((part) => part.id !== id)
      parts.push(...stickParts(rows, id))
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
  return finish(pad, parts)
}
// Each housing, rail, control and detail belongs entirely to one side of
// the pair's midplane. Keep the cached pair immutable, even during a drag.
export function oneJoyCon(pair: ReturnType<typeof model>, hand: 'left' | 'right', keys: KeyShape[]) {
  // The first generation also works without the optional scanned model.
  if (!pair) {
    const parts = switchModel('joycon', keys)
    for (const part of parts) topology(part)
    pair = { parts, lines: details('joycon', parts) }
  }
  const belongs = ([x]: Point) => x > 0 === (hand === 'left')
  const parts = pair.parts.filter((part) => belongs(part.points[0]))
  const lines = pair.lines.filter((line) => belongs(line[0]))
  let min = Infinity,
    max = -Infinity
  for (const part of parts)
    for (const [x] of part.points) {
      min = Math.min(x, min)
      max = Math.max(x, max)
    }
  return { parts, lines, center: (min + max) / 2, width: max - min }
}

function finish(pad: Pad, parts: Component[]) {
  for (const part of parts) topology(part)
  const result = { parts, lines: details(pad, parts) }
  cache.set(pad, result)
  return result
}
