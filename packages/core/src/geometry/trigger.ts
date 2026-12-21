import { isTrigger, isBumper, type TriggerId } from '../bindings/triggers.js'
import { gamepads, type Pad } from '../devices/catalog.js'
import { loft, rad, type Project } from '../projection.js'
import { sn30Switch } from './sn-30.js'
import { isSwitch2, switch2Cap } from './nintendo.js'
import { compactRings, sweep, type Component } from './surfaces.js'

export function buildTrigger(pad: Pad, id: TriggerId, x: number, z: number) {
  const side = id === 'lt' ? 1 : -1
  if (pad === 'sn-30' || isSwitch2(pad)) {
    const part = sweep(pad === 'sn-30' ? sn30Switch(side, true) : compactRings(switch2Cap(pad, side, x)))
    part.id = id
    return part
  }
  const { shoulder, style } = gamepads[pad]
  const [width, h, lip, , taper] = shoulder
  const compact = z < 42
  const sony = style === 'sony'
  const xbox = style === 'xbox'
  const w = width / 2,
    b = w - taper
  // The lever sits nearer the outside corner on wraparound shoulders.
  const offset = pad === 'xbox-360' ? -12 : xbox ? 20 : pad === 'switch' ? 10 : 0
  const axis = (x + offset) * side
  const y = compact ? 14 : sony ? 11 : pad === 'switch' ? 15 : 9
  const front = compact ? 14 : pad === 'deck' ? 15 : 0
  const depth = compact
    ? z + 7
    : pad === 'deck'
      ? 80
      : pad === 'xbox-360' || pad === 'xbox-one'
        ? 55
        : pad === 'dualshock-3'
          ? 30
          : pad === 'switch'
            ? 51
            : 42
  const pinY = compact ? 20 : pad === 'deck' ? 6 : pad === 'xbox' ? 14 : 32
  const pinZ = pad === 'xbox-360' ? 19 : front + 9
  const base = front - depth
  const roll = compact ? 32 : sony ? 6 : pad === 'xbox-360' ? 0 : pad === 'switch' ? 43 : 28
  const tip = sony ? b * 0.22 : b * 0.48
  const root = sony ? w : w - 6
  const part = sweep(
    loft(
      [
        [0, -root, root, base + 4, 1],
        [10, -w, w, base, sony ? 3 : 12],
        [h * 0.41, -w + 2, w - 2, base * 0.7, sony ? 9 : 16],
        [h * 0.7, -b, b, base * 0.42, 14 + lip * 0.35],
        [h - 8, -b + 4, b - 4, 0, 16 + lip * 0.7],
        [h, -tip, tip, 7 + lip * 0.7, 11 + lip * 0.7],
      ],
      0.48,
      ([v, u, d]) => [side * u + axis, v + y + roll * Math.max(0, u / w) ** 2 * (1 - v / h), d + depth],
      2,
    ),
  )
  part.id = id
  part.pivot = [axis, pinY, pinZ]
  return part
}

// Only anchors come from the mesh pack. Stroke is a property of the hardware.
// The top edge faces -Y and the back of the case faces +Z.
export function fitMotion(part: Component, pad: Pad) {
  const { id } = part
  if (isBumper(id)) {
    part.press = [0, 3, 0]
  } else if (isTrigger(id)) {
    const { shoulder, layout } = gamepads[pad]
    part.sweep = shoulder[3] * rad
    if (!part.sweep) part.press = pad === 'sn-30' ? [0, 4, 0] : [0, 0, layout === 'pro' ? -5 : -4]
  }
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
