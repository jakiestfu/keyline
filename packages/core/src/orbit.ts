import { joySticks, projectedGrip } from './thumbstick.js'
import { model, oneJoyCon } from './models.js'
import { drawModel } from './hidden.js'
import type { Options, resolve } from './model.js'
import type { KeyShape } from './boards.js'
import { gamepad } from './pads.js'
import { camera, fmt, rad, silhouette, smooth, type Point, type Project } from './projection.js'
import { projectSolid } from './solid.js'
import { frame, parts, pressure, recess, type TriggerId } from './shoulders.js'

type Device = ReturnType<typeof resolve>
type DrawKey = (key: KeyShape, bound: boolean, opacity: number) => string
const path = (d: string) => '<path d="' + d + '"/>'
const finite = (n?: number) => (Number.isFinite(n) ? fmt(n! % 360) : 0)

// Parallel projection of the two tangent vectors of a planar surface.
// Only flat artwork (legends, cap tops) can use this shortcut.
function plane(p: Project, origin: Point) {
  const [x, y] = p([-1, 0, 0]),
    [u, v] = p([0, 1, 0])
  return 'matrix(' + [x, y, u, v, ...origin.slice(0, 2)].map((n) => +n.toFixed(5)).join(' ') + ')'
}
function range(points: Point[]) {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1])
  const x = Math.min(...xs),
    y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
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
  const points: Point[] = []
  for (let corner = 0; corner < 4; corner++) {
    const u = x + (corner === 0 || corner === 3 ? w - r : r),
      v = y + (corner < 2 ? h - r : r)
    for (let i = 0; i <= 4; i++) {
      const a = ((corner + i / 4) * Math.PI) / 2
      const dx = r * Math.cos(a),
        dy = r * Math.sin(a)
      const du = corner === 0 || corner === 3 ? -taper : taper
      const dv = corner < 2 ? -taper : taper
      points.push(p([u + du + dx, v + dv + dy, z]), p([u + dx, v + dy, z + depth]))
    }
  }
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const chain = () => {
    const side: Point[] = []
    for (const q of points) {
      while (side.length >= 2) {
        const a = side.at(-2)!,
          b = side.at(-1)!
        if ((b[0] - a[0]) * (q[1] - a[1]) > (q[0] - a[0]) * (b[1] - a[1])) break
        side.pop()
      }
      side.push(q)
    }
    side.pop()
    return side
  }
  const low = chain()
  points.reverse()
  const outline = low.concat(chain())
  return { art: path(smooth(outline, true)), bounds: range(outline) }
}

export function orbit(
  device: Device,
  options: Options,
  drawKey: DrawKey,
  paper: string,
  selection?: { left: number; right: number; top: number; bottom: number },
) {
  const { keys, width, height, pad, profile, groups } = device
  const bound = new Set(groups.flatMap((g) => g.keys))
  const yaw = finite(options.rotation?.yaw),
    pitch = finite(options.rotation?.pitch)
  const settings = options.triggers ?? {}
  const focus = settings.focus === 'lt' ? 'lt' : 'rt'
  const preset =
    pad && settings.view && settings.view !== 'front'
      ? frame(profile, focus, settings).project
      : camera(180, 0)
  const turn = camera(-yaw, pitch)
  const direction: Project = (point) => turn(preset(point))
  const pair = pad ? model(profile, width, height, keys) : undefined
  const hand = device.joyCon && oneJoyCon(pair, device.joyCon, keys)
  const slim = options.layout?.startsWith('ma')
  const rise = slim ? 5 : 19
  const pivotX = selection ? (width - selection.left - selection.right) / 2 : (hand?.center ?? 0)
  const pivotY = selection ? (selection.top + selection.bottom) / 2 : height / 2
  const p: Project = ([x, y, z]) => direction([x - pivotX, y - pivotY, selection ? z + rise / 2 : z])
  const facing = direction([0, 0, -1])[2],
    top = direction([0, -1, 0])[2],
    side = direction([1, 0, 0])[2]
  const mesh = hand ?? pair
  if (mesh) {
    const result = drawModel(mesh, p, options, keys, bound, facing, top)
    const credits: Partial<Record<typeof profile, string>> = {
      deck: 'Steam Deck console by wallmasterr https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819',
      switchLite:
        'Nintendo Switch Lite by Fahim Jaowad https://sketchfab.com/3d-models/nintendo-switch-lite-89cffc7fc0824ab9b0c746e085e6a567',
      switchOLED:
        'Nintendo Switch (OLED model) by rtql8d https://sketchfab.com/3d-models/nintendo-switch-oled-model-9b8721e10a4f4a689fc4f72cdcee4b01',
    }
    const credit = credits[profile]
    const metadata = credit
      ? '<metadata>Adapted and simplified from ' +
        credit +
        ' under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/</metadata>'
      : ''
    return {
      width: hand?.width,
      art: metadata + result.art,
      visible: result.visible,
      box: range(result.extent),
      yaw,
      pitch,
    }
  }
  const uid = ['orbit', profile, ...direction([1, 0, 0]), ...direction([0, 1, 0])]
    .map((v) => (typeof v === 'number' ? +v.toFixed(6) : v))
    .join('-')
    .replaceAll('.', '_')
  const extent: Point[] = []
  const layers: { depth: number; art: string }[] = []
  const visible = new Map<string, KeyShape>()
  const layer = (depth: number, art: string) => layers.push({ depth, art })
  const group = (k: KeyShape, art: string, kind: string, box: ReturnType<typeof range>) => {
    if (kind !== 'cap' || facing > 0) visible.set(k.id, { ...k, ...box })
    extent.push([box.x, box.y, 0], [box.x + box.w, box.y + box.h, 0])
    const selected = bound.has(k)
    return `<g data-input="${k.id}" data-kind="${kind}" data-opacity="1" opacity="1"${selected ? ' data-bound=""' : ''} stroke-width="${selected ? 2.1 : 1.35}">${art}</g>`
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
    const cap = drawKey({ ...k, x: 0, y: 0, w: k.w - 2 * inset, h: k.h - 2 * inset }, bound.has(k), 1)
    // The input group wraps both the top and the walls, so a press inverts
    // all exposed surfaces together.
    const detail = cap.slice(cap.indexOf('>') + 1, -4)
    const surface = facing > 0.005 ? `<g transform="${plane(direction, origin)}">${detail}</g>` : ''
    const content = group(k, art + surface, 'cap', box)
    layer(depth, content)
  }
  let shell = ''
  if (!pad) {
    const thickness = slim ? 8 : 20
    const split = options.layout === 'split'
    const plates = split ? [-1, 1] : [0]
    for (const half of selection ? [] : plates) {
      const row = keys.filter((k) => !half || Math.sign(k.x + k.w / 2 - width / 2) === half)
      const a = Math.min(...row.map((k) => k.x)),
        b = Math.max(...row.map((k) => k.x + k.w))
      const plate = caseMesh(p, width / 2 - b - 8, -8, b - a + 16, height + 16, 14, 0, thickness)
      shell += plate.art
      const { x, y, w, h } = plate.bounds
      extent.push([x, y, 0], [x + w, y + h, 0])
    }
    for (const k of selection ? bound : keys) {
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
    layer(facing >= 0 ? -Infinity : Infinity, shell)
  } else {
    const { solid, markings } = gamepad(profile)
    const hulls = solid.hulls
      .map((mesh) => {
        const rings = projectSolid(mesh, p)
        for (const row of rings) extent.push(...row)
        return { rings, depth: rings[Math.floor(rings.length / 2)][0][2], art: path(silhouette(rings)) }
      })
      .sort((a, b) => a.depth - b.depth)
    shell = hulls.map((h) => h.art).join('')
    const shellId = uid + '-shell'
    const clip = (art: string) => `<g clip-path="url(#${shellId})">${art}</g>`
    shell += `<defs><clipPath id="${shellId}">${shell}</clipPath></defs>`
    if (facing > 0.12) {
      const z = solid.hulls[0][Math.floor(solid.hulls[0].length / 2)][24][2]
      shell += clip(
        `<g transform="${plane(direction, p([width / 2, 0, z]))}" stroke-width="1.5" fill="none">${markings.replaceAll('data-socket=""', 'fill="' + paper + '"')}</g>`,
      )
    }
    if (facing < -0.1) {
      const z = solid.z
      const back = (x: number, y: number, w: number, h: number, r: number) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
      const xbox = profile.startsWith('xbox')
      const detail = xbox
        ? back(-94, 66, 188, 114, 12) + back(-27, 72, 54, 10, 4) + '<path d="M-15 138L0 127L15 138"/>'
        : profile === 'switchOLED'
          ? back(-338, 184, 676, 216, 6)
          : profile === 'deck'
            ? back(-160, 148, 277, 98, 8)
            : ['sn30', 'joycon', 'switchLite'].includes(profile)
              ? ''
              : back(-76, 113, 152, 69, 5)
      shell += clip(
        `<g fill="none" stroke-width="1.4" transform="${plane(direction, p([0, 0, z]))}">${detail}</g>`,
      )
    }
    if (top > 0.04) {
      for (const { rings } of hulls) {
        const seam = rings.filter((row) => Math.abs(row[16][0]) < width / 2).map((row) => row[16])
        if (seam.length > 1) shell += clip(`<path fill="none" stroke-width="1.35" d="${smooth(seam)}"/>`)
      }
      if (!['joycon', 'switchLite', 'switchOLED'].includes(profile)) {
        const [u, v] = direction([1, 0, 0]),
          [a, b] = direction([0, 0, 1])
        const m = [u, v, a, b, ...p([0, 12, 0]).slice(0, 2)].map((n) => +n.toFixed(5)).join(' ')
        shell += clip(
          `<g transform="matrix(${m})" stroke-width="1.4"><rect x="-21" y="-22" width="42" height="17" rx="8"/><path d="M-11 -13H11"/></g>`,
        )
      }
    }
    layer(0, `<g stroke-width="2">${shell}</g>`)
    for (const part of solid.controls) {
      const k = keys.find((k) => k.id === part.id)!
      const [x, y, z] = part.center
      const center = p(part.center)
      const rings = part.mesh && projectSolid(part.mesh, p)
      const depth = (facing > 0 ? width : -width) + center[2]
      if (rings && k.kind === 'stick' && joySticks(profile)) {
        const { base, cap, crown } = projectedGrip(rings, facing)
        const input = group(k, cap, 'cap', range(crown.flat()))
        layer(depth, facing > 0 ? base + input : input + base)
        continue
      }
      const box = rings
        ? range(rings.flat())
        : caseMesh(p, x - k.w / 2, y - k.h / 2, k.w, k.h, Math.min(6, k.h / 2, k.w / 2), z, 7).bounds
      const art = rings && facing < 0.9999 ? path(silhouette(rings)) : ''
      face(k, z, art, box, depth)
    }
    const axis = frame(profile, focus, settings)
    const pose = {
      ...axis,
      project: p,
      side: side > 0 ? 1 : -1,
      yaw: Math.asin(Math.min(1, Math.abs(side))) / rad,
      pitch: facing >= 0 ? 90 + Math.asin(facing) / rad : Math.atan2(Math.max(0, top), -facing) / rad,
    }
    for (const id of ['lt', 'rt'] as TriggerId[]) {
      const dir = id === 'lt' ? 1 : -1,
        near = side * dir
      const bumper = keys.find((k) => k.id === id[0] + 'b')!
      const mesh = projectSolid(solid.bumpers[bumper.id as 'lb' | 'rb'], p)
      const box = range(mesh.flat())
      const showBar = top > 0.12 && near > -0.73 && top + near * 0.6 > 0.03
      const showLever = near > -0.78 && top * 0.92 - facing > 0.01 && top > -0.5
      let art = ''
      if (showLever || showBar) {
        const part = parts(profile, pose, id, [])
        if (showLever) {
          const k = keys.find((k) => k.id === id)!
          const points: Point[] = []
          const shape = part.lever(
            pressure(id, settings, options.pressed?.includes(id)),
            k.legend,
            points,
          )
          art = clip(recess(uid + '-' + id, part.opening, group(k, shape, 'trigger', range(points))))
        }
        if (showBar) art += group(bumper, part.bar(bumper.legend), 'bumper', box)
      }
      if (!showBar) {
        layer(-width * 2 + near, group(bumper, path(silhouette(mesh)), 'bumper', box))
        if (top < -0.25) visible.delete(bumper.id)
      }
      if (art) layer(width * 2 + near, `<g stroke-width="1.6">${art}</g>`)
    }
  }
  return {
    art: layers
      .sort((a, b) => a.depth - b.depth)
      .map((l) => l.art)
      .join(''),
    visible,
    yaw,
    pitch,
    box: range(extent),
  }
}
