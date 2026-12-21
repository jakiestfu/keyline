import { rocker, splitCap } from './geometry/rocker.js'
import { isSwitch2, switch2Housing } from './geometry/nintendo.js'
import { stickParts } from './thumbstick.js'
import type { KeyShape } from './boards.js'
import { details } from './details.js'
import { gamepads } from './devices/catalog.js'
import { buildTrigger, fitMotion } from './geometry/trigger.js'
import { gamepad, type Pad } from './pads.js'
import { loft, type Point } from './projection.js'

import { compactRings, extent, sweep, topology, type Component } from './geometry/surfaces.js'
export type { Component } from './geometry/surfaces.js'
type Loader = (id: Pad, width: number, height: number, keys: KeyShape[]) => Component[] | undefined
let load: Loader | undefined
export function registerLoader(loader: Loader) {
  load = loader
  cache = new WeakMap()
}
type Model = { parts: Component[]; lines: Point[][]; metadata: string }
let cache = new WeakMap<object, Model>()
// Use the same shell sections, cap profiles and shoulder centers for
// rotation and for the zoomable, fixed-camera Switch 2 illustrations.
function proceduralModel(pad: Pad, keys: KeyShape[]) {
  const { solid, width, height } = gamepad(pad)
  const meshes: Component[] = []
  let fit = (point: Point) => point
  const add = (rows: Point[][], id = '') => {
    const part = sweep(compactRings(rows))
    part.id = id
    meshes.push(part)
    return part
  }
  const bumper = keys.find((k) => k.id === 'lb')!
  const axis = (width - bumper.w) / 2 - bumper.x
  for (const [hullIndex, shell] of solid.hulls.entries()) {
    const rows = shell.filter((_, i) => i % 2 === 0 || i === shell.length - 1)
    const profile = rows.map((row) =>
      row.map(([x, y, z], i): Point => {
        if (isSwitch2(pad)) return switch2Housing(pad, row, i, hullIndex)
        if (pad === 'sn-30') return [x, y, z]
        // The controller wall curves away from the lever's path.
        const dx = Math.abs(Math.abs(x) - axis)
        const channel =
          Math.min(1, Math.max(0, (bumper.w / 2 + 12 - dx) / 17)) *
          Math.min(1, Math.max(0, (122 - y) / 34))
        return [x, y, z - Math.max(0, z + 16) * channel * 0.9]
      }),
    )
    if (pad === 'switch-2') {
      const body = sweep(profile)
      body.rounding = 24
      meshes.push(body)
    } else add(profile)
  }
  for (const id of ['lt', 'rt'] as const) {
    const bar = id === 'lt' ? 'lb' : 'rb'
    add(solid.bumpers[bar], bar)
    meshes.push(buildTrigger(pad, id, axis, solid.z))
  }
  for (const { key, center } of solid.controls) {
    const { id } = key
    if (key.dpad === 'split') {
      const cap = splitCap(id, center, key.w)
      cap.id = id
      meshes.push(cap)
    } else if (key.kind !== 'stick' && !key.faceHeight) {
      const [x, y, z] = center
      const a = key.w / 2,
        b = key.h / 2,
        circle = key.kind === 'circle',
        bevel = circle ? 3 : 1
      add(
        loft(
          [
            [0, -a + bevel, a - bevel, -b + bevel, b - bevel],
            [circle ? 3 : 2, -a, a, -b, b],
            [12, -a, a, -b, b],
          ],
          circle ? 1 : 0.32,
          ([d, u, v]) => [x + u, y + v, z + d],
          1,
        ),
        id,
      ).name = 'button'
    }
  }
  // The shared grip profiles vary in thickness once sticks and levers
  // are attached. Fit the complete assembly before calculating normals.
  // Dedicated Switch 2 and SN30 profiles already use that scale.
  const { depth, size } = gamepads[pad]
  if (depth && !isSwitch2(pad) && pad !== 'sn-30') {
    const points = meshes.flatMap((part) => part.points).concat(solid.controls.map((s) => s.center))
    const z = extent(points, 2)
    const sx = pad === 'joy-con' ? 1 : width / extent(points, 0).size
    const sz = (depth * height) / size[1] / z.size
    // Preserve the source vertices when fitting the assembly to its physical depth.
    fit = ([x, y, d]) => [x * sx, y, (d - z.center) * sz]
    for (const part of meshes) {
      part.points = part.points.map(fit)
      part.pivot = fit(part.pivot)
    }
  }
  for (const { key, center } of solid.controls)
    if (key.kind === 'stick') meshes.push(...stickParts(pad, key.id, fit(center), key.w / 2))
  return meshes
}

export function model(pad: Pad, width: number, height: number, keys: KeyShape[]) {
  const definition = gamepads[pad]
  const loaded = cache.get(definition)
  if (loaded) return loaded
  const imported = load?.(pad, width, height, keys)
  let parts = imported ?? proceduralModel(pad, keys)
  const inputs = keys.filter((k) => k.dpad)
  const style = inputs[0]?.dpad
  if (style && style !== 'buttons' && style !== 'split') {
    const directions = new Set(inputs.map((k) => k.id))
    const targets = parts.filter((p) => directions.has(p.id))
    parts = [...parts.filter((p) => !directions.has(p.id)), rocker(targets, style)]
  }
  const lines = details(pad, parts, keys, width)
  for (const part of parts) {
    // On Sony controllers the touch surface and rim are coplanar at
    // zero yaw/pitch. The shell carries the rim even with the pad hidden.
    if (part.name === 'touchpad' && pad === 'dualsense') part.strokes = 'off-axis'
    fitMotion(part, pad)
    topology(part)
  }
  const metadata = imported ? credit(pad) : ''
  const result = { parts, lines, metadata }
  cache.set(definition, result)
  return result
}

// Both hands share immutable geometry, but each rotates around its own center.
export function oneJoyCon(pair: Model, hand: 'left' | 'right') {
  const belongs = ([x]: Point) => x > 0 === (hand === 'left')
  const parts = pair.parts.filter((part) => belongs(part.points[0]))
  const lines = pair.lines.filter((line) => belongs(line[0]))
  const { center, size: width } = extent(
    parts.flatMap((p) => p.points),
    0,
  )
  return { parts, lines, metadata: pair.metadata, center, width }
}

function credit(profile: Pad) {
  const credits: Partial<Record<typeof profile, string>> = {
    deck: 'Steam Deck console by wallmasterr https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819',
    'switch-lite':
      'Nintendo Switch Lite by Fahim Jaowad https://sketchfab.com/3d-models/nintendo-switch-lite-89cffc7fc0824ab9b0c746e085e6a567',
    'switch-oled':
      'Nintendo Switch (OLED model) by rtql8d https://sketchfab.com/3d-models/nintendo-switch-oled-model-9b8721e10a4f4a689fc4f72cdcee4b01',
  }
  const credit = credits[profile]
  return credit
    ? '<metadata>Adapted and simplified from ' +
        credit +
        ' under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/</metadata>'
    : ''
}
