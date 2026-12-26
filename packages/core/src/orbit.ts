import { bounds, padded } from './layout/callouts.js'
import { extent, showStroke } from './geometry/surfaces.js'
import { hull, plane } from './geometry/plane.js'
import { model, oneJoyCon } from './models.js'
import { traceModel } from './hidden.js'
import type { Options, resolve } from './model.js'
import type { KeyShape } from './boards.js'
import { camera, fmt, smooth, type Point, type Project } from './projection.js'
import { keyFace, keycap, type Paint } from './renderers/input.js'
import { frame } from './shoulders.js'

type Device = ReturnType<typeof resolve>
const path = (d: string) => '<path d="' + d + '"/>'
const finite = (n?: number) => (Number.isFinite(n) ? fmt(n! % 360) : 0)

function range(points: Point[]) {
  const { min: x, size: w } = extent(points, 0)
  const { min: y, size: h } = extent(points, 1)
  return { x, y, w, h }
}

// Exact silhouette of the extrusion of a rounded key top. Only the two
// end rings can contribute vertices to its projected convex hull.
function caseMesh(
  p: Project,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  z: number,
  depth: number,
  taper = 0,
) {
  const steps = 4
  const points: Point[] = []
  for (let corner = 0; corner < 4; corner++) {
    const u = x + (corner === 0 || corner === 3 ? w - r : r),
      v = y + (corner < 2 ? h - r : r)
    for (let i = 0; i <= steps; i++) {
      const a = ((corner + i / steps) * Math.PI) / 2
      const dx = r * Math.cos(a),
        dy = r * Math.sin(a)
      const du = corner === 0 || corner === 3 ? -taper : taper
      const dv = corner < 2 ? -taper : taper
      points.push(p([u + du + dx, v + dv + dy, z]), p([u + dx, v + dy, z + depth]))
    }
  }
  const outline = hull(points, 0)
  return { art: path(smooth(outline, true)), bounds: range(outline) }
}

// Cache only unpainted axial geometry. The mesh identity changes when the
// optional detailed pack loads, so no procedural projection can survive it.
function trace(...args: Parameters<typeof traceModel>) {
  const { shell, controls, visible, extent } = traceModel(...args)
  return { shell, controls, visible, box: range(extent) }
}
const fronts = new WeakMap<object, ReturnType<typeof trace>>()

export function orbit(
  device: Device,
  options: Options,
  paint: Paint,
  selection?: { left: number; right: number; top: number; bottom: number },
) {
  const { keys, width, height, pad, profile, groups } = device
  const bound = new Set(groups.flatMap((g) => g.keys))
  const yaw = finite(options.rotation?.yaw),
    pitch = finite(options.rotation?.pitch)
  const settings = options.triggers ?? {}
  const focus = settings.focus === 'lt' ? 'lt' : 'rt'
  const angled =
    pad &&
    (options.rotation || options.rotatable || device.joyCon) &&
    settings.view &&
    settings.view !== 'front'
  const preset = angled ? frame(focus, settings).project : camera(180, 0)
  const turn = camera(-yaw, pitch)
  const direction: Project = (point) => turn(preset(point))
  const pair = pad ? model(profile, width, height, keys) : undefined
  const hand = pair && device.joyCon ? oneJoyCon(pair, device.joyCon) : undefined
  const keyboard = device.definition.kind === 'keyboard' ? device.definition : undefined
  const slim = keyboard?.mac
  const rise = slim ? 5 : 19
  const front = !selection && !hand && !angled && !yaw && !pitch && options.mode !== 'single'
  const pivotX = front
    ? width / 2
    : selection
      ? (width - selection.left - selection.right) / 2
      : (hand?.center ?? 0)
  const pivotY = front ? 0 : selection ? (selection.top + selection.bottom) / 2 : height / 2
  const p: Project = ([x, y, z]) => direction([x - pivotX, y - pivotY, selection ? z + rise / 2 : z])
  const facing = direction([0, 0, -1])[2],
    top = direction([0, -1, 0])[2],
    side = direction([1, 0, 0])[2]
  const mesh = hand ?? pair
  let foreground = ''
  if (mesh) {
    const cacheable = front && !['lt', 'rt', 'lb', 'rb'].some(paint.travel)
    let result = cacheable ? fronts.get(mesh) : undefined
    if (!result) {
      result = trace(mesh, p, direction, keys, facing, top, paint.travel)
      if (cacheable) fronts.set(mesh, result)
    }
    let art = mesh.metadata + result.shell
    for (const { key, shape, marker } of result.controls) {
      const active = bound.has(key)
      const control = paint.projected(
        key.id,
        active,
        key.kind === 'stick' ? 'stick' : 'mesh',
        active ? 2 : 1.35,
        active ? shape + marker : shape,
      )
      if (front && active) foreground += control
      else art += control
    }
    return {
      width: hand?.width,
      front,
      foreground,
      art,
      visible: result.visible,
      box: result.box,
      yaw,
      pitch,
    }
  }
  const showDepth = showStroke('off-axis', facing)
  const crop =
    front && (options.mode ?? 'fitted') === 'fitted' && bound.size
      ? padded(bounds([...bound]), 65)
      : undefined
  const extent: Point[] = []
  const layers: { depth: number; art: string }[] = []
  const visible = new Map<string, KeyShape>()
  const layer = (depth: number, art: string) => layers.push({ depth, art })
  const group = (k: KeyShape, art: string, kind: string, box: ReturnType<typeof range>) => {
    if (kind !== 'cap' || facing > 0) visible.set(k.id, { ...k, ...box })
    extent.push([box.x, box.y, 0], [box.x + box.w, box.y + box.h, 0])
    const selected = bound.has(k)
    return paint.projected(k.id, selected, kind, selected ? 2.1 : 1.35, art)
  }
  const face = (
    k: KeyShape,
    z: number,
    art: string,
    box: ReturnType<typeof range>,
    depth: number,
    inset = 0,
  ) => {
    const origin = p([width / 2 - k.x - inset, k.y + inset, z])
    // The input group wraps both the top and the walls, so a press inverts
    // all exposed surfaces together.
    const edge =
      crop &&
      (k.x + k.w / 2 > crop.right - 12 ||
        k.x + k.w / 2 < crop.left + 12 ||
        k.y + k.h / 2 > crop.bottom - 7 ||
        k.y + k.h / 2 < crop.top + 7)
    const cap = inset ? { ...k, w: k.w - 2 * inset, h: k.h - 2 * inset } : k
    const style = selection ? undefined : keycap(options, k.id)
    const active = bound.has(k)
    const detail = edge
      ? keyFace({ ...cap, legend: '' }, active)
      : keyFace(cap, active, false, style, options.pressed?.includes(k.id))
    const transform = front ? `translate(${fmt(origin[0])} ${fmt(origin[1])})` : plane(direction, origin)
    const surface = facing > 0.005 ? `<g transform="${transform}">${detail}</g>` : ''
    if (front) visible.set(k.id, k)
    let content = front
      ? paint.group(
          k.id,
          active,
          'cap',
          active ? 1.65 : 1.05,
          surface,
          '',
          active || style || options.highContrast ? 1 : 0.38,
        )
      : group(k, art + surface, 'cap', box)
    // The input inherits idle colors so release restores the face and walls together.
    if (style)
      content = `<g fill="${style.fill ?? paint.paper}" stroke="${style.stroke ?? paint.ink}" color="${style.legendColor ?? paint.ink}">${content}</g>`
    if (front && active) foreground += content
    else layer(depth, content)
  }
  let shell = ''
  if (device.kind === 'keyboard') {
    const thickness = slim ? 8 : 20
    const plates = selection || !showDepth ? [] : keyboard?.split ? [-1, 1] : [0]
    for (const half of plates) {
      const row = keys.filter((k) => !half || Math.sign(k.x + k.w / 2 - width / 2) === half)
      const a = Math.min(...row.map((k) => k.x)),
        b = Math.max(...row.map((k) => k.x + k.w))
      const plate = caseMesh(p, width / 2 - b - 8, -8, b - a + 16, height + 16, 14, 0, thickness)
      shell += plate.art
      const { x, y, w, h } = plate.bounds
      extent.push([x, y, 0], [x + w, y + h, 0])
    }
    for (const k of selection ? bound : keys) {
      if (
        crop &&
        (k.x > crop.right || k.y > crop.bottom || k.x + k.w < crop.left || k.y + k.h < crop.top)
      )
        continue
      // Looking straight down, stroke the outer ring once. Only an oblique
      // camera needs the inset top, connecting edges and projected skirt.
      if (!showDepth) {
        const box = selection
          ? {
              x: k.x - (selection.left + selection.right) / 2,
              y: k.y - (selection.top + selection.bottom) / 2,
              w: k.w,
              h: k.h,
            }
          : k
        face(k, -rise, '', box, 0)
        continue
      }
      const taper = slim || k.shape === 'iso' ? 0 : 4.5
      const x = width / 2 - k.x - k.w
      const center = p([x + k.w / 2, k.y + k.h / 2, -rise])
      const mesh = caseMesh(
        p,
        x + 2.8,
        k.y + 2.8,
        k.w - 5.6,
        k.h - 5.6,
        Math.min(8, k.h / 4),
        -rise,
        rise,
        taper,
      )
      // At a quarter view both near walls are visible. Follow the rounded
      // corner's diagonal from its narrow top ring down to the skirt.
      if (taper && Math.abs(side) > 0.15 && Math.abs(top) > 0.15) {
        const sx = Math.sign(side),
          sy = -Math.sign(top)
        const corner = (inset: number, z: number) =>
          p([
            x + k.w / 2 + sx * (k.w / 2 - 2.8 - 8 + Math.SQRT1_2 * 8 - inset),
            k.y + k.h / 2 + sy * (k.h / 2 - 2.8 - 8 + Math.SQRT1_2 * 8 - inset),
            z,
          ])
        mesh.art += path(smooth([corner(taper, -rise), corner(0, 0)]))
      }
      if (selection && facing < -0.005) {
        const origin = p([x + k.w / 2, k.y + k.h / 2, 0])
        const socket = taper ? '<circle r="7"/><path d="M-4 0H4M0 -4V4"/>' : ''
        const w = k.w - 11,
          h = k.h - 11
        mesh.art += `<g transform="${plane(direction, origin)}" stroke-width="1.2"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="5"/>${socket}</g>`
      }
      face(k, -rise, mesh.art, mesh.bounds, center[2], taper)
    }
    if (shell) layer(facing >= 0 ? -Infinity : Infinity, shell)
  }
  return {
    front,
    foreground,
    art: layers
      .sort((a, b) => a.depth - b.depth)
      .map((l) => l.art)
      .join(''),
    visible,
    yaw,
    pitch,
    box: front ? { x: 0, y: 0, w: width, h: height } : range(extent),
  }
}
