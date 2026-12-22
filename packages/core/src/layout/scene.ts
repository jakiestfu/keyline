import type { KeyShape } from '../boards.js'
import { messages, type ControlsDescription } from '../accessibility.js'
import type { Options, resolveView } from '../model.js'
import type { orbit } from '../orbit.js'
import { bounds, padded, extent, leaders, type Bounds, type Callout } from './callouts.js'
import { closeups, type Closeup } from './shoulders.js'

import { listScene, tokenFor, sideLabels, type LegendLayer } from './legend.js'
type View = ReturnType<typeof resolveView>
type Projection = ReturnType<typeof orbit>
export type Front = {
  type: 'front'
  clip: Bounds
  fade?: Bounds
  background: string
  foreground: string
}
export type Layer =
  | LegendLayer
  | Front
  | Closeup
  | { type: 'projection'; art: string }
  | { type: 'prompt'; key: KeyShape }
  | { type: 'text'; action?: string; x: number; y: number; value: string; size: number }
  | {
      type: 'leader'
      line: Callout
      size: number
      rail: number
      start: number
      end: number
      bend?: number
      projected: boolean
      short?: boolean
    }

export type Scene = {
  box: Bounds
  layers: Layer[]
  pose?: { yaw: number; pitch: number }
}

// Track extents as labels and extra views are placed outside the main crop.
function fitLabel(box: Bounds, x: number, width: number) {
  box.left = Math.min(box.left, x - width / 2)
  box.right = Math.max(box.right, x + width / 2)
}
// Labels above the device grow upward. Keep the primary line first on both rails.
function fitCallout(box: Bounds, line: Callout, size: number, rail: number) {
  fitLabel(box, line.end, line.width)
  const extra = (line.rows?.length ?? 0) * size * 1.24
  const first = line.top ? rail - extra : rail
  box.top = Math.min(box.top, first - size * 0.8)
  box.bottom = Math.max(box.bottom, first + extra + size * 0.8)
  return first
}
function projectedScene(
  view: View,
  projection: Projection,
  scale: number,
  labels: boolean,
  separate?: boolean,
): Scene {
  const {
    device: { groups, pad, width, height },
    single,
    selected,
  } = view
  const caps = single && !pad
  const selection = caps ? bounds(selected) : undefined
  // Reserve the frontal footprint, expanding only for foreshortened corners.
  const w = selection ? selection.right - selection.left : (projection.width ?? width)
  const h = selection ? selection.bottom - selection.top : height
  const margin = caps ? 0 : 9
  const half = Math.max(
    w / 2 + margin * 2,
    -projection.box.x + margin,
    projection.box.x + projection.box.w + margin,
  )
  const vertical = Math.max(
    h / 2 + (caps ? 0 : 20),
    -projection.box.y + margin,
    projection.box.y + projection.box.h + margin,
  )

  const box = { left: -half, right: half, top: -vertical, bottom: vertical }
  const layers: Layer[] = [{ type: 'projection', art: projection.art }]
  if (labels) {
    const projected = groups.map((g) => ({
      ...g,
      keys: g.keys.flatMap((k) => projection.visible.get(k.id) ?? []),
    }))
    const size = scale * Math.max(15, Math.min(24, w / 39))
    box.top -= size * 2.5
    box.bottom += size * 2.5
    for (const line of leaders(projected, 0, size, [...projection.visible.values()], separate)) {
      const sign = line.top ? -1 : 1
      const rail = sign * (vertical + size * 1.5)
      const end = rail - sign * size * 0.9
      layers.push({
        type: 'leader',
        line,
        size,
        rail: fitCallout(box, line, size, rail),
        start: line.y,
        end,
        projected: true,
        short: caps,
        bend: line.y + sign * 12,
      })
    }
  }
  return { box, layers, pose: { yaw: projection.yaw, pitch: projection.pitch } }
}

function promptScene(
  view: View,
  description: ControlsDescription,
  scale: number,
  labels: boolean,
): Scene {
  const { pad, groups, keys } = view.device
  const g = groups[0]
  const layers: Layer[] = []
  const box = { left: 0, top: 0, right: 0, bottom: 52 }
  const spatial = g.join === ' ' && g.keys.length > 1 && !g.missing.length
  if (pad && g.keys.length) {
    const size = 28
    const token = tokenFor(description.actions[0].inputs[0], size, keys)
    box.right = token.width
    layers.push({ type: 'token', token, size, x: box.right / 2, y: 26 })
  } else if (spatial) {
    const b = bounds(g.keys)
    for (const k of g.keys)
      layers.push({ type: 'prompt', key: { ...k, x: k.x - b.left, y: k.y - b.top } })
    box.right = b.right - b.left
    box.bottom = b.bottom - b.top
  } else {
    const inline = (value: string, size: number, width: number) => {
      layers.push({ type: 'text', value, x: box.right + width / 2, y: 26, size })
      box.right += width
    }
    for (const [i, k] of g.parts.entries()) {
      if (i) inline(g.join, 15, 34)
      if (typeof k === 'string') {
        inline(k, 16, extent(k, 16) + 10)
      } else {
        const w = Math.min(120, k.w)
        const y = (52 - k.h) / 2
        layers.push({ type: 'prompt', key: { ...k, w, x: box.right, y } })
        box.top = Math.min(box.top, y)
        box.bottom = Math.max(box.bottom, (52 + k.h) / 2)
        box.right += w
      }
    }
  }
  if (labels) {
    const size = 18 * scale
    const length = Math.max(extent(g.label, size), g.sublabel ? extent(g.sublabel, size * 0.87) : 0)
    const center = (box.bottom + box.top) / 2
    if (g.sublabel) {
      box.top = Math.min(box.top, center - size * 1.3)
      box.bottom = Math.max(box.bottom, center + size * 1.3)
      layers.push({
        type: 'text',
        value: g.sublabel,
        x: box.right + 10 + length / 2,
        y: center + size * 0.62,
        size: size * 0.87,
      })
    }
    layers.push({
      type: 'text',
      value: g.label,
      action: g.id,
      x: box.right + 10 + length / 2,
      y: center - (g.sublabel ? size * 0.62 : 0),
      size,
    })
    box.right += length + 18
  }
  return { box, layers }
}

function frontScene(
  view: View,
  projection: Projection,
  description: ControlsDescription,
  options: Options,
  scale: number,
  labels: boolean,
): Scene {
  const {
    device: { groups, height, width, keys, pad },
    selected,
    detailIds,
    mode,
  } = view
  // A hidden lever shares the projected bumper anchor. Its badge still
  // carries the actual trigger identity and receives pressure events.
  const anchor = (key: KeyShape) => {
    const hit =
      projection.visible.get(key.id) ??
      (key.kind === 'trigger' ? projection.visible.get(key.id[0] + 'b') : undefined)
    return hit ? { ...key, x: hit.x, y: hit.y, w: hit.w, h: hit.h } : key
  }
  const targets = pad ? keys.map(anchor) : keys
  const front = selected.filter((k) => !detailIds.has(k.id)).map(anchor)
  const dense = pad && (groups.length >= 5 || selected.some((k) => /^[lr][bt]$/.test(k.id)))
  const sides = options.labelLayout === 'columns' || (options.labelLayout !== 'spatial' && dense)
  const fit = mode === 'fitted' && front.some((k) => k.kind !== 'trigger')
  const margin = pad ? 97 : 65
  const { x, y, w, h } = projection.box
  const full = padded({ left: x, top: y, right: x + w, bottom: y + h }, pad ? 2 : 0)
  const b = fit ? bounds(front) : full
  // Fade around the full selection even if it touches a device edge.
  const crop = padded(b, margin)
  const clip = fit
    ? {
        left: Math.max(full.left, crop.left),
        right: Math.min(full.right, crop.right),
        top: Math.max(full.top, crop.top),
        bottom: Math.min(full.bottom, crop.bottom),
      }
    : full
  const { left, right, top, bottom } = clip
  const fade = fit && !options.highContrast && options.fade !== false ? crop : undefined
  const layers: Layer[] = [
    { type: 'front', clip, fade, background: projection.art, foreground: projection.foreground },
  ]
  const box = { ...clip }
  const scene: Scene = { box, layers }
  if (view.rotating) scene.pose = { yaw: projection.yaw, pitch: projection.pitch }
  if (labels) {
    const size = scale * Math.max(14, Math.min(25, (right - left) / 39))
    const mainGroups = groups.filter((g) => !g.keys.some((k) => detailIds.has(k.id)))
    if (sides) {
      sideLabels(
        scene,
        clip,
        keys,
        mainGroups,
        targets,
        description.actions.filter((a) => mainGroups.some((g) => g.id === a.id)),
        Math.max(18, (right - left) / 36) * scale,
        pad,
        messages(options).or,
      )
      return scene
    }
    const center = fit ? (b.top + b.bottom) / 2 : height / 2
    for (const line of leaders(
      mainGroups.map((g) => ({ ...g, keys: g.keys.map(anchor) })),
      center,
      size,
      targets,
      !!options.rebind,
    )) {
      const sign = line.top ? -1 : 1
      const rail = line.top ? top - size * 2 : bottom + size * 2
      const start = line.y + sign * (pad ? 0 : -2.5)
      const end = rail - sign * size * 0.88
      const bend =
        line.lane === line.x ? undefined : start + sign * Math.min(16, Math.abs(end - start) / 2)
      layers.push({
        type: 'leader',
        line,
        size,
        rail: fitCallout(box, line, size, rail),
        start,
        end,
        bend,
        projected: false,
      })
    }
  }
  return scene
}

export function compose(
  view: View,
  description: ControlsDescription,
  options: Options,
  projection?: Projection,
): Scene {
  const {
    device: { groups },
    single,
    isolated,
    shoulders,
  } = view
  const labels = options.labels !== false
  const scale = Math.max(1, Math.min(2, Number(options.labelScale) || 1))
  let scene: Scene
  if (view.mode === 'list' && groups.length) {
    return listScene(
      description,
      view.device.keys,
      16 * scale,
      labels,
      options.direction === 'rtl',
      messages(options).or,
    )
  }
  if (projection)
    scene = projection.front
      ? frontScene(view, projection, description, options, scale, labels)
      : projectedScene(view, projection, scale, labels, !!options.rebind)
  else if (isolated) scene = { box: { left: 0, top: 0, right: 0, bottom: 0 }, layers: [] }
  else if (single && groups.length) scene = promptScene(view, description, scale, labels)
  else scene = listScene(description, view.device.keys, 16 * scale, labels, false, messages(options).or)
  const { box, layers } = scene
  if (shoulders.length) layers.push(...closeups(view, box, scale, labels, options.pressed))
  const notes = description.actions
    .filter((a) => a.inputs.some((i) => !i.available))
    .map((a) => ({
      action: a.id,
      value:
        a.label +
        ' · ' +
        a.inputs
          .filter((i) => !i.available)
          .map((i) => i.name)
          .join(', ') +
        ' · ' +
        description.unavailable,
    }))
  if (!groups.length && !isolated) notes.push({ value: description.summary, action: '' })

  for (const { value, action } of notes) {
    const size = 16 * scale
    const x = (box.right + box.left) / 2
    layers.push({ type: 'text', value, action, x, y: box.bottom + 18 * scale, size })
    fitLabel(box, x, extent(value, size))
    box.bottom += 36 * scale
  }
  return scene
}
