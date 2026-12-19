import { shoulderLegend, triggerSlope } from './legend.js'
import { joySticks, projectedGrip } from './thumbstick.js'
import { profiles, projectSolid } from './solid.js'
import { gamepad, type Pad } from './pads.js'
import {
  camera,
  tableCamera,
  loft,
  silhouette,
  smooth,
  xy,
  rad,
  type Point,
  type Section,
  type Project,
} from './projection.js'
export type TriggerId = 'lt' | 'rt'
export type TriggerOptions = {
  view?: 'rear' | 'flat' | 'front' | 'quarter' | 'side' | 'iso'
  /** Magnification of the focused shoulder, 1 to 3. */
  zoom?: number
  /** Camera elevation above a face-up controller in degrees. */
  elevation?: number
  display?: 'both' | 'bound' | 'only'
  focus?: 'lt' | 'rt' | 'both'
  /** Radial falloff strength, from 0 to 1. */
  fade?: number
  placement?: 'above' | 'below'
  /** Horizontal rotation toward the focused shoulder, in degrees. */
  angle?: number
  /** Elevation from the underside towards the top edge, in degrees. */
  tilt?: number
  travel?: Partial<Record<TriggerId, number>>
}
export const triggerPresets = {
  flat: { view: 'flat', elevation: 4 },
  low: { view: 'quarter', angle: 26, elevation: 6 },
  quarter: { view: 'quarter', angle: 38, elevation: 20 },
  high: { view: 'quarter', angle: 44, elevation: 25 },
  side: { view: 'side', tilt: 34 },
  iso: { view: 'iso' },
  rearQuarter: { view: 'rear', angle: 33, tilt: 34 },
  rear: { view: 'rear', angle: 0, tilt: 0 },
  front: { view: 'front' },
} as const satisfies Record<string, TriggerOptions>
const limit = (x: number | undefined, max: number, fallback: number) =>
  Number.isFinite(x) ? Math.min(max, Math.max(0, x!)) : fallback
export function pressure(id: TriggerId, settings?: TriggerOptions, pressed = false) {
  return pressed ? 1 : limit(settings?.travel?.[id], 1, 0)
}
const path = (d: string) => '<path d="' + d + '"/>'
function line(p: Project, points: Point[], close = false) {
  return '<path fill="none" d="M' + points.map((q) => xy(p(q))).join('L') + (close ? 'Z' : '') + '"/>'
}
function panel(p: Project, x: number, y: number, z: number, w: number, h: number, r: number) {
  const a = (u: number, v: number) => xy(p([x + u, y + v, z]))
  return (
    '<path fill="none" d="M' +
    a(r, 0) +
    'L' +
    a(w - r, 0) +
    'Q' +
    a(w, 0) +
    ' ' +
    a(w, r) +
    'L' +
    a(w, h - r) +
    'Q' +
    a(w, h) +
    ' ' +
    a(w - r, h) +
    'L' +
    a(r, h) +
    'Q' +
    a(0, h) +
    ' ' +
    a(0, h - r) +
    'L' +
    a(0, r) +
    'Q' +
    a(0, 0) +
    ' ' +
    a(r, 0) +
    'Z"/>'
  )
}
function chassis(pad: Pad, project: Project, side: number) {
  const { width: w, height: h } = gamepad(pad)
  const joy = pad === 'joycon' || pad === 'joycon2',
    next = pad === 'switch2Handheld' || pad === 'joycon2',
    deck = pad === 'deck',
    oled = pad === 'switchOLED' || pad === 'switch2Handheld',
    lite = pad === 'switchLite'
  const ps = pad.startsWith('dual'),
    xbox = pad.startsWith('xbox'),
    sn = pad === 'sn30'
  const { hulls, z } = gamepad(pad).solid
  const front = hulls[0][Math.floor(hulls[0].length / 2)][16][1]
  const points: Point[] = []
  let shell = ''
  for (const solid of hulls) {
    const rings = projectSolid(solid, project)
    points.push(...rings.flat())
    shell += path(silhouette(rings))
    // Parting line across the top edge and down the visible outside wall.
    const rows = side > 0 ? rings : [...rings].reverse()
    // The shoulder seam continues around the end of the closest grip.
    const mid = rows.filter((row) => joy || Math.abs(row[16][0] - project([0, front, 0])[0]) < w * 0.32)
    const seam = rows.slice(joy ? 0 : Math.max(0, rows.indexOf(mid[0])))
    shell += '<path fill="none" stroke-width="1.5" d="' + smooth(seam.map((row) => row[16])) + '"/>'
    if (!joy) {
      const edge = rings
        .slice(Math.floor(rings.length * 0.29), Math.ceil(rings.length * 0.71))
        .map((row) => row[13])
      shell += '<path fill="none" stroke-width="1.4" d="' + smooth(edge) + '"/>'
    }
  }
  if (!joy) {
    const top: Project = ([x, y, d]) => project([x, front + d, y])
    if (!lite && !oled) {
      shell +=
        panel(top, -21, -22, 0, 42, 17, 8) +
        line(top, [
          [-11, -13, 0],
          [11, -13, 0],
        ])
      if (xbox) shell += panel(top, 63, -24, 0, 25, 21, 10)
    }
    if (xbox) {
      const old = pad === 'xbox360'
      if (old) {
        const pack = loft(
          [
            [-91, 77, 187, 0, 20],
            [-79, 60, 215, 0, 49],
            [79, 60, 215, 0, 49],
            [91, 77, 187, 0, 20],
          ],
          0.35,
          ([x, y, d]) => project([x, y, z + d]),
        )
        shell += path(silhouette(pack)) + panel(project, -28, 75, z + 49, 56, 20, 6)
      } else shell += panel(project, -94, 66, z, 188, 114, 12) + panel(project, -27, 72, z, 54, 10, 4)
      if (!old)
        shell += line(project, [
          [-15, 138, z],
          [0, 127, z],
          [15, 138, z],
        ])
    } else if (deck) {
      shell += panel(project, -160, 148, z, 277, 98, 8)
      for (let i = 0; i < 9; i++) shell += panel(project, 180 + i * 17, 229, z, 9, 108, 4)
      for (let i = 0; i < 13; i++) shell += panel(top, -274 + i * 17, -30, 0, 8, 52, 4)
    } else if (oled || lite) {
      if (next) {
        shell += panel(project, -376, 180, z, 752, 264, 10) + panel(project, -338, 180, z, 676, 224, 10)
      } else if (oled) shell += panel(project, -338, 184, z, 676, 216, 6)
      for (const x of [-1, 1])
        for (let j = 0; j < 5; j++) shell += panel(project, x * (174 + j * 16), h - 102, z, 6, 57, 3)
    } else if (!sn) {
      shell += panel(project, -76, 113, z, 152, 69, 5)
      if (ps) shell += panel(project, 91, 122, z, 8, 8, 4)
    }
  }
  for (const dir of [-1, 1]) {
    const outside = (dir * w) / 2
    if (joy || oled) {
      const x = outside - dir * (next ? 117 : 118)
      shell += next ? panel(project, x - 13, 89, z, 26, 48, 12) : panel(project, x - 9, 47, z, 18, 18, 9)
      for (const v of [148, h - 65]) shell += panel(project, x - 4, v, z, 8, 8, 4)
      if (oled)
        shell += line(project, [
          [x - dir * 25, 10, z],
          [x - dir * 25, h - 3, z],
        ])
    } else if (deck) {
      for (const y of [157, 247]) shell += panel(project, dir * 443 - 40, y, 101, 80, 76, 14)
    } else if (lite || sn) {
      for (const v of [74, h - 61]) shell += panel(project, dir * (w / 2 - 86) - 5, v, z, 10, 10, 5)
    } else {
      const rear = dir === side
      const scale = h / 400
      // Mold line between palm rest and back plate.
      if ((!rear || Math.abs(project([1, 0, 0])[0]) > 0.9) && project([0, 1, 0])[1] > 0.55) {
        const seam: Point[] =
          pad === 'switch'
            ? [
                [136, 303, 77],
                [167, 271, 86],
                [219, 237, 110],
                [266, 215, 107],
              ]
            : [
                [119, 69, z],
                [120, 134, z + 3],
                [147, 199, z + 15],
                [188, 252, z + 33],
                [219, 298, z + 41],
                [245, 342, z + 32],
                [264, 364, z + 20],
              ]
        shell +=
          '<path fill="none" stroke-width="1.5" d="' +
          smooth(seam.map(([x, y, d]) => project([dir * x, y * scale, d]))) +
          '"/>'
      }
      if ((ps || pad.startsWith('switch')) && project([0, 1, 0])[1] > 0.6) {
        shell += panel(project, dir * 88 - 5, 189 * scale, z, 10, 10, 5)
        if (!rear || Math.abs(project([1, 0, 0])[0]) > 0.73)
          shell += panel(project, dir * 244 - 5, 252 * scale, z + 54, 10, 10, 5)
      }
      if (pad === 'switch2') {
        const paddle: Point[] = [
          [140, 242, 78],
          [171, 203, 92],
          [182, 198, 96],
          [195, 206, 102],
          [207, 246, 109],
          [204, 258, 109],
          [163, 285, 90],
          [157, 281, 86],
        ]
        shell +=
          '<path d="' +
          smooth(
            paddle.map(([x, y, z]) => project([dir * x, y, z])),
            true,
          ) +
          '"/>'
      }
    }
  }
  return { shell, points }
}
// Keep the table horizontal. The camera sits at the charging-port edge,
// just above the plane of the controller, facing down the length of its grips.
function tableView(pad: Pad, project: Project, elevation: number) {
  const { solid } = gamepad(pad)
  const points: Point[] = []
  let shell = ''
  for (const mesh of solid.hulls) {
    const rings = projectSolid(mesh, project)
    points.push(...rings.flat())
    shell += path(silhouette(rings))
    for (const j of [19, 15]) {
      // A reversed projected edge runs along the hidden side of the grip.
      const seam = rings.map((row) => row[j])
      const first = seam.indexOf(seam.reduce((a, b) => (a[0] < b[0] ? a : b)))
      const last = seam.indexOf(seam.reduce((a, b) => (a[0] > b[0] ? a : b)))
      if (first < last)
        shell +=
          '<path fill="none" stroke-width="1.25" d="' + smooth(seam.slice(first, last + 1)) + '"/>'
    }
  }
  const top: Project = ([x, y, z]) => project([x, 12 + z, y])
  if (pad !== 'joycon' && pad !== 'joycon2') {
    shell +=
      panel(top, -21, -22, 0, 42, 17, 8) +
      line(top, [
        [-11, -13, 0],
        [11, -13, 0],
      ])
    if (pad.startsWith('xbox')) shell += panel(top, 63, -24, 0, 25, 21, 10)
  }
  const faceParts = []
  for (const part of solid.controls) {
    if (!part.mesh) continue
    const y = -project(part.center)[2]
    const mesh = projectSolid(part.mesh, project)
    points.push(...mesh.flat())
    // Reserve identical framing for both hands on asymmetric pads. Only
    // the real caps are drawn, mirrored extents keep the crop from jumping.
    for (const row of part.mesh) for (const [x, y, z] of row) points.push(project([-x, y, z]))
    if (joySticks(pad) && (part.id === 'ls' || part.id === 'rs')) {
      const { base, cap } = projectedGrip(mesh, Math.sin(elevation * rad))
      faceParts.push({ y, art: base + cap })
    } else faceParts.push({ y, art: path(silhouette(mesh)) + path(smooth(mesh[0], true)) })
  }
  // The far controls go down first. The top edge of the shell hides the bases.
  const caps = faceParts
    .sort((a, b) => b.y - a.y)
    .map((p) => p.art)
    .join('')
  return { shell: elevation >= 10 ? shell + caps : caps + shell, points }
}
export function onTable(settings: TriggerOptions) {
  return (
    settings.view === 'flat' ||
    ((!settings.view || settings.view === 'quarter') && settings.tilt == null)
  )
}
export function magnification(settings: TriggerOptions) {
  return Math.max(1, limit(settings.zoom, 3, onTable(settings) ? 1.7 : 1))
}
export function angles(settings: TriggerOptions) {
  if (settings.view === 'flat')
    return [0, 90 + limit(settings.elevation, 16, triggerPresets.flat.elevation)] as const
  if (onTable(settings))
    return [
      limit(settings.angle, 55, triggerPresets.quarter.angle),
      90 + limit(settings.elevation, 25, triggerPresets.quarter.elevation),
    ] as const
  if (settings.view === 'iso') return [45, Math.atan(1 / Math.sqrt(2)) / rad] as const
  return [
    settings.view === 'side' ? 69 : limit(settings.angle, 65, triggerPresets.rearQuarter.angle),
    limit(settings.tilt, 65, triggerPresets.rearQuarter.tilt),
  ] as const
}
// Rear view reverses the physical hands. A left-trigger close-up rotates the
// camera to the right, so the active side faces the viewer.
export function frame(pad: Pad, focus: TriggerId, settings: TriggerOptions) {
  const [yaw, pitch] = angles(settings),
    side = focus === 'lt' ? 1 : -1
  const project = onTable(settings) ? tableCamera(-side * yaw, pitch - 90) : camera(side * yaw, pitch)
  const { keys, width } = gamepad(pad)
  const axis = keys.find((k) => k.id === 'lb')!
  const x = width / 2 - axis.x - axis.w / 2
  const z = gamepad(pad).solid.z
  const y = pad.startsWith('dual') ? 12 : 1
  return { project, side, x, z, y, yaw, pitch }
}
type Frame = ReturnType<typeof frame>
export function parts(pad: Pad, frame: Frame, id: TriggerId, bounds: Point[]) {
  const dir = id === 'lt' ? 1 : -1
  const { project, x, y, z } = frame
  const [width, reach, lip, sweep, taper] = profiles[pad]
  const w = width / 2 - (pad.startsWith('dual') ? 8 : 3)
  const inset = z < 42 ? 4 : pad.startsWith('dual') ? 14 : 9
  const center = (x - inset) * dir
  const at: Project = ([u, v, d]) => project([u + center, v + y, d + z])
  const root = (z < 42 ? 5 : 14) - z
  const hinge = z < 42 ? 19 : 24
  // Follow the bend from the bumper seat to the underside of the grip.
  // The opening is fixed to the shell and independent of lever travel.
  const rim: Point[] = [],
    bumper: Point[] = []
  const pocket = () => {
    const end = reach + hinge
    const b = w - taper
    const depth = (z < 42 ? 19 : 12) + lip * 0.5
    // A face-up view only sees the cut to the tangent of the rounded
    // housing. Beyond that line the underside turns away from the camera.
    const profile: Section[] = [
      [9, -w + 9, w - 9, root - 5, root + 1],
      [13, -w + 1, w - 1, root - 1, root + 7],
      [18, -w - 4, w + 4, root + 8, 4],
      [29, -w - 4, w + 4, 1, depth - 6],
    ]
    if (frame.pitch < 90)
      profile.push(
        [end * 0.55, -w - 1, w + 1, 3, depth],
        [end - 8, -b - 5, b + 5, 6, depth + 3],
        [end + 4, -b + 4, b - 4, depth, depth + 3],
        [end + 8, -b + 11, b - 11, depth + 1, depth + 2],
      )
    else {
      const edge = 38 + Math.max(0, 10 - (frame.pitch - 90)) * 1.2
      profile.push(
        [edge, -w + 2, w - 2, depth - 8, depth + 1],
        [edge + 2, -w + 9, w - 9, depth - 3, depth + 3],
        [edge + 3, -w + 18, w - 18, depth + 2, depth + 4],
      )
    }
    const rings = loft(profile, 0.7, ([v, u, d]) => at([u, v, d]))
    bounds.push(...rings.flat())
    return silhouette(rings, rim)
  }
  const opening = pocket()
  const barMesh = projectSolid(gamepad(pad).solid.bumpers[id === 'lt' ? 'lb' : 'rb'], project)
  bounds.push(...barMesh.flat())
  const barShape = path(silhouette(barMesh, bumper))
  // Keep the inscription on the broad strip between the two rolled edges.
  const panel = barMesh.map((row) => row[20]).concat(barMesh.map((row) => row[12]).reverse())
  const label = (name: string) => shoulderLegend(project, panel, name, 15, Math.PI / 2, bumper)
  const bar = (name: string) => {
    const rings = barMesh
    if (frame.pitch >= 90) {
      const ridge =
        frame.yaw > 10
          ? '<path stroke="currentColor" fill="none" stroke-width="1.2" d="' +
            smooth(rings.slice(4, -3).map((row) => row[20])) +
            '"/>'
          : ''
      return barShape + ridge + label(name)
    }
    return (
      barShape +
      (frame.pitch > 12
        ? '<path fill="none" stroke-width="1.6" d="' + smooth(rings.map((row) => row[12])) + '"/>'
        : '') +
      (frame.pitch > 14 && frame.yaw < 60 ? label(name) : '')
    )
  }
  const cap = (value: number) => {
    const a = value * sweep * rad,
      ca = Math.cos(a),
      sa = Math.sin(a)
    // Rotate about the pin at the buried end of the lever.
    const rotate = (v: number, u: number, d: number): Point => [
      u,
      hinge + v * ca + (d - root) * sa,
      root - v * sa + (d - root) * ca - (sweep ? 0 : value * 6),
    ]
    const move: Project = ([v, u, d]) => at(rotate(v, u, d + (z < 42 ? 7 : 0)))
    const b = w - taper,
      h = reach
    return loft(
      [
        [0, -w + 9, w - 9, root + 6, 1],
        [10, -w, w, root, 12],
        [h * 0.41, -w + 2, w - 2, root * 0.55, 16],
        [h * 0.7, -b - 3, b + 3, 0, 14 + lip * 0.35],
        [h - 8, -b, b, 8, 16 + lip * 0.7],
        [h, -b + 5, b - 5, 7 + lip * 0.7, 11 + lip * 0.7],
      ],
      0.48,
      move,
    )
  }
  const lever = (value: number, name: string, bounds?: Point[]) => {
    const rings = cap(value)
    if (bounds) bounds.push(...rings.flat())
    const outline: Point[] = []
    const shape = path(silhouette(rings, outline))
    const groove =
      frame.pitch >= 90 || frame.yaw < 54
        ? ''
        : '<path fill="none" stroke="currentColor" stroke-width="1.35" d="' +
          smooth(rings.map((row) => row[frame.side === 1 ? 4 : 12])) +
          '"/>'
    return (
      shape +
      groove +
      (frame.pitch < 90 && (frame.yaw > 54 || frame.pitch > 53)
        ? ''
        : shoulderLegend(
            project,
            outline,
            name,
            frame.pitch >= 90 ? 16 : Math.min(18, w * 0.6, reach * 0.3),
            triggerSlope(frame.pitch >= 90, value * sweep * rad),
            rim,
            bumper,
          ))
    )
  }
  return {
    bar,
    cap,
    lever,
    opening,
    center: frame.pitch >= 90 ? at([0, 0, 24 - z]) : at([0, 19 + reach * 0.4, 22]),
  }
}
// Draw the lever through the stationary opening. A live repaint only
// replaces the inner input group, keeping the lip and hinge in place.
export function recess(clip: string, opening: string, input: string) {
  return (
    `<defs><path id="${clip}-edge" d="${opening}"/><clipPath id="${clip}"><use href="#${clip}-edge"/></clipPath></defs>` +
    `<g clip-path="url(#${clip})"><use stroke="none" href="#${clip}-edge"/>` +
    input +
    `</g><use fill="none" pointer-events="none" href="#${clip}-edge"/>`
  )
}
const cache = new Map<string, ReturnType<typeof build>>()
function build(pad: Pad, focus: TriggerId, settings: TriggerOptions) {
  const f = frame(pad, focus, settings)
  const { shell, points } = onTable(settings)
    ? tableView(pad, f.project, f.pitch - 90)
    : chassis(pad, f.project, f.side)
  const pair = ([focus, focus === 'lt' ? 'rt' : 'lt'] as const).map((id) => {
    const bounds: Point[] = []
    const part = parts(pad, f, id, bounds)
    const bumper = gamepad(pad).keys.find((k) => k.id === id[0] + 'b')!
    const legend = gamepad(pad).keys.find((k) => k.id === id)!.legend
    // Frame the entire range of motion once so the camera never tracks pressure.
    const idle = part.lever(0, legend, bounds)
    part.lever(1, legend, bounds)
    points.push(...bounds)
    const bx = bounds.map((point) => point[0]),
      by = bounds.map((point) => point[1])
    const range = {
      left: Math.min(...bx),
      right: Math.max(...bx),
      top: Math.min(...by),
      bottom: Math.max(...by),
    }
    return {
      id,
      bar: part.bar(bumper.legend),
      opening: part.opening,
      center: part.center,
      lever: (v: number) => part.lever(v, legend),
      idle,
      range,
    }
  })
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const left = Math.min(...xs) - 18,
    top = Math.min(...ys) - (onTable(settings) ? 10 : 45)
  const width = Math.max(...xs) - left + 18,
    height = Math.max(...ys) - top + 14
  return { shell, pair, left, top, width, height }
}
export function shoulder(pad: Pad, focus: TriggerId, settings: TriggerOptions) {
  const key = [pad, focus, ...angles(settings)].join('-')
  let view = cache.get(key)
  if (!view) {
    view = build(pad, focus, settings)
    if (cache.size >= 32) cache.delete(cache.keys().next().value!)
    cache.set(key, view)
  }
  const zoom = magnification(settings)
  if (zoom === 1) return view
  const [fx, fy] = view.pair[0].center
  const { left, right, top, bottom } = view.pair[0].range
  const width = Math.min(view.width, Math.max(right - left + 18, view.width / zoom))
  const height = Math.min(
    view.height,
    Math.max(
      bottom - top + 18,
      view.height / zoom,
      onTable(settings)
        ? Math.max(width * 0.84, view.height * Math.min(1, (settings.view === 'flat' ? 2 : 1.4) / zoom))
        : 0,
    ),
  )
  const crop = (start: number, full: number, span: number, pivot: number) => {
    const room =
      onTable(settings) && settings.view !== 'flat' ? Math.min(span * 0.21, (full - span) * 0.5) : 0
    return Math.min(start + full - span + room, Math.max(start - room, pivot - span / 2))
  }
  return {
    ...view,
    width,
    height,
    left: crop(
      view.left,
      view.width,
      width,
      Math.max(right + 9 - width / 2, Math.min(left - 9 + width / 2, fx)),
    ),
    top: crop(
      view.top,
      view.height,
      height,
      Math.max(
        bottom + 9 - height / 2,
        Math.min(
          top - 9 + height / 2,
          fy - (settings.view !== 'flat' && onTable(settings) ? height * 0.14 : 0),
        ),
      ),
    ),
  }
}
export function fadeStrength(settings: TriggerOptions) {
  return limit(settings.fade, 1, 0.91)
}
