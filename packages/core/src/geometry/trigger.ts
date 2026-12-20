import { gamepads, type Pad } from '../devices/catalog.js'
import type { TriggerId } from '../bindings/triggers.js'
import { loft, rad, type Project } from '../projection.js'
import { sn30Switch, sn30Press } from './sn30.js'
import { isSwitch2, switch2Cap } from './nintendo.js'
import { sweep, type Component } from './surfaces.js'

const identity: Project = (p) => p
export function buildTrigger(pad: Pad, id: TriggerId, x: number, z: number) {
  const side = id === 'lt' ? 1 : -1
  if (pad === 'sn30' || isSwitch2(pad)) {
    const part = sweep(pad === 'sn30' ? sn30Switch(side, true) : switch2Cap(pad, side, x, 0, identity))
    part.press = pad === 'sn30' ? [0, sn30Press, 0] : [0, 0, -6]
    part.id = id
    return part
  }
  const { shoulder, style } = gamepads[pad]
  const [width, h, lip, angle, taper] = shoulder
  const compact = z < 42
  const sony = style === 'sony'
  // The third-generation DualShock has a narrower bumper. Its trigger
  // sits closer to the outer edge than the two later Sony models.
  const margin = pad === 'dualshock3' ? 15 : sony ? 8 : 3
  const w = width / 2 - margin,
    b = w - taper
  const inset = compact ? 4 : sony && pad !== 'dualshock3' ? 14 : 9
  const axis = (x - inset) * side
  // Hinge through the cap rather than the leading edge of the skirt.
  // This keeps the finger pad clear of the housing throughout the stroke.
  const pinY = compact ? 20 : sony ? 18 : 6
  const pinZ = compact ? 5 : 40
  const depth = z + (compact ? 7 : 6)
  const base = (compact ? 12 : 20) - depth
  const part = sweep(
    loft(
      [
        [0, -w + 9, w - 9, base + 6, 1],
        [10, -w, w, base, 12],
        [h * 0.41, -w + 2, w - 2, base * 0.55, 16],
        [h * 0.7, -b - 3, b + 3, 0, 14 + lip * 0.35],
        [h - 8, -b, b, 8, 16 + lip * 0.7],
        [h, -b + 5, b - 5, 7 + lip * 0.7, 11 + lip * 0.7],
      ],
      0.48,
      ([v, u, d]) => [u + axis, v + pinY, d + depth],
      2,
    ),
  )
  part.id = id
  part.pivot = [axis, pinY, pinZ]
  if (angle) part.sweep = angle * rad
  // Low-profile digital switches travel about 1 mm in the illustration.
  else part.press = [0, 0, compact ? -4 : -6]
  return part
}

// Both cameras apply the same rigid hinge rotation or short switch stroke.
export function projectPart(part: Component, project: Project, travel = 0) {
  const { pivot, press } = part
  const t = part.sweep * travel
  const c = Math.cos(t),
    s = Math.sin(t)
  const points = part.points.map((p) => {
    if (!travel) return project(p)
    const [x, y, z] = p
    if (press) return project([x + press[0] * travel, y + press[1] * travel, z + press[2] * travel])
    return project([
      x,
      pivot[1] + (y - pivot[1]) * c + (z - pivot[2]) * s,
      pivot[2] - (y - pivot[1]) * s + (z - pivot[2]) * c,
    ])
  })
  return { part, points, t }
}
