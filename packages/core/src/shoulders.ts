import { gamepad, type Pad } from './pads.js'
import { model } from './models.js'
import { drawModel, triggerArt } from './hidden.js'
import { projectPart } from './geometry/trigger.js'
import { visibleContours } from './geometry/occlusion.js'
import { camera, tableCamera, rad, type Point } from './projection.js'
import { triggerPresets, limit, type TriggerId, type TriggerOptions } from './bindings/triggers.js'
export { pressure, triggerPresets, type TriggerId, type TriggerOptions } from './bindings/triggers.js'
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
export function frame(focus: TriggerId, settings: TriggerOptions) {
  const [yaw, pitch] = angles(settings),
    side = focus === 'lt' ? 1 : -1
  const project = onTable(settings) ? tableCamera(-side * yaw, pitch - 90) : camera(side * yaw, pitch)
  return { project, side, yaw, pitch }
}

const cache = new Map<string, ReturnType<typeof build>>()
function build(pad: Pad, focus: TriggerId, settings: TriggerOptions, device: ReturnType<typeof model>) {
  const { project } = frame(focus, settings)
  const { keys } = gamepad(pad)
  const facing = project([0, 0, -1])[2],
    elevation = project([0, -1, 0])[2]
  // Cache one fixed surface per camera. A pressure event only projects the
  // moving cap and intersects it with these same housing triangles.
  const bars = new Map<string, string>()
  const fixed = drawModel(
    {
      parts: device.parts.filter((part) => part.id !== 'lt' && part.id !== 'rt'),
      lines: device.lines,
    },
    project,
    project,
    keys,
    new Set(),
    facing,
    elevation,
    {
      travel: () => 0,
      projected: (id, _active, _kind, _stroke, art) => {
        if (id === 'lb' || id === 'rb') {
          bars.set(id, art)
          return ''
        }
        return art
      },
    },
  )
  const shell = device.metadata + fixed.art
  const fixtures = fixed.projected.map(({ part, points }) => ({ part, points }))
  const points = fixed.extent
  const pair = ([focus, focus === 'lt' ? 'rt' : 'lt'] as const).map((id) => {
    const part = device.parts.find((part) => part.id === id)!
    const key = keys.find((k) => k.id === id)!
    const barId = id[0] + 'b'
    const bounds = part.points.map(project)
    const end = projectPart(part, project, 1)
    bounds.push(...end.points)
    const bar = fixtures.find((item) => item.part.id === barId)!
    bounds.push(...bar.points)
    points.push(...bounds)
    const x = bounds.map((p) => p[0]),
      y = bounds.map((p) => p[1])
    const left = Math.min(...x),
      right = Math.max(...x),
      low = Math.min(...y),
      high = Math.max(...y)
    const range = { left, right, top: low, bottom: high }
    const center: Point = [(left + right) / 2, (low + high) / 2, 0]
    const lever = (value: number) => {
      const target = value === 1 ? end : projectPart(part, project, value)
      return triggerArt(project, visibleContours(target, fixtures), key.legend, target.t)
    }
    return { id, bar: bars.get(barId) ?? '', center, lever, idle: lever(0), range }
  })
  // Use a common framing envelope for mirrored cameras on asymmetric pads.
  const back = frame(focus === 'lt' ? 'rt' : 'lt', settings).project
  for (const part of device.parts) {
    for (const [x, y, z] of part.points) {
      const point = back([x, y, z])
      points.push([-point[0], point[1], 0])
    }
  }
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const left = Math.min(...xs) - 18,
    top = Math.min(...ys) - (onTable(settings) ? 10 : 45)
  const width = Math.max(...xs) - left + 18,
    height = Math.max(...ys) - top + 14
  return { device, shell, pair, left, top, width, height }
}
export function shoulder(pad: Pad, focus: TriggerId, settings: TriggerOptions) {
  const key = [pad, focus, ...angles(settings)].join('-')
  let view = cache.get(key)
  const { width: w, height: h, keys } = gamepad(pad)
  const device = model(pad, w, h, keys)
  if (view?.device !== device) {
    view = build(pad, focus, settings, device)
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
