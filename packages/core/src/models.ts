import { rocker, splitCap } from './geometry/rocker.js'
import { isSwitch2, switch2Housing } from './geometry/nintendo.js'
import { joySticks } from './thumbstick.js'
import type { KeyShape } from './boards.js'
import { details } from './details.js'
import { gamepads } from './devices/catalog.js'
import { buildTrigger } from './geometry/trigger.js'
import { gamepad, type Pad } from './pads.js'
import { loft, type Point } from './projection.js'

import {
  compactRings,
  extent,
  sweep,
  stickParts,
  topology,
  type Component,
} from './geometry/surfaces.js'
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
        if (pad === 'sn30') return [x, y, z]
        // The controller wall curves away from the lever's path.
        const dx = Math.abs(Math.abs(x) - axis)
        const channel =
          Math.min(1, Math.max(0, (60 - dx) / 15)) * Math.min(1, Math.max(0, (122 - y) / 34))
        return [x, y, z - Math.max(0, z - solid.z + 12) * channel]
      }),
    )
    if (pad === 'switch2') {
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
  for (const {
    id,
    mesh,
    center: [x, y, z],
  } of solid.controls) {
    const key = keys.find((k) => k.id === id)!
    if (key.dpad === 'split') {
      const cap = splitCap(id, [x, y, z], key.w)
      cap.id = id
      meshes.push(cap)
    } else if (mesh && joySticks(pad) && key.kind === 'stick') {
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
  // The shared grip profiles vary in thickness once sticks and levers
  // are attached. Fit the complete assembly before calculating normals.
  // Dedicated Switch 2 and SN30 profiles already use that scale.
  const { depth, size } = gamepads[pad]
  if (depth && !isSwitch2(pad) && pad !== 'sn30') {
    const points = meshes.flatMap((part) => part.points)
    const z = extent(points, 2)
    const sx = pad === 'joycon' ? 1 : width / extent(points, 0).size
    const sz = (depth * height) / size[1] / z.size
    // Preserve the source vertices when fitting the assembly to its physical depth.
    const fit = ([x, y, d]: Point): Point => [x * sx, y, (d - z.center) * sz]
    for (const part of meshes) {
      part.points = part.points.map(fit)
      part.pivot = fit(part.pivot)
      if (part.grip) part.grip = part.grip.map((row) => row.map(fit))
    }
  }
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
  for (const part of parts) {
    // On Sony controllers the touch surface and rim are coplanar at
    // zero yaw/pitch. The shell carries the rim even with the pad hidden.
    if (part.name === 'touchpad' && pad === 'dualsense') part.strokes = 'off-axis'
    topology(part)
  }
  const metadata = imported ? credit(pad) : ''
  const result = { parts, lines: details(pad, parts), metadata }
  cache.set(definition, result)
  return result
}

// Both hands share immutable geometry, but each rotates around its own center.
export function oneJoyCon(pair: Model, hand: 'left' | 'right') {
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
  return { parts, lines, metadata: pair.metadata, center: (min + max) / 2, width: max - min }
}

function credit(profile: Pad) {
  const credits: Partial<Record<typeof profile, string>> = {
    deck: 'Steam Deck console by wallmasterr https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819',
    switchLite:
      'Nintendo Switch Lite by Fahim Jaowad https://sketchfab.com/3d-models/nintendo-switch-lite-89cffc7fc0824ab9b0c746e085e6a567',
    switchOLED:
      'Nintendo Switch (OLED model) by rtql8d https://sketchfab.com/3d-models/nintendo-switch-oled-model-9b8721e10a4f4a689fc4f72cdcee4b01',
  }
  const credit = credits[profile]
  return credit
    ? '<metadata>Adapted and simplified from ' +
        credit +
        ' under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/</metadata>'
    : ''
}
