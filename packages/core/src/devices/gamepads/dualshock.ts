import type { GamepadDefinition } from '../spec.js'
export const dualshock = {
  kind: 'gamepad',
  id: 'dualshock',
  name: 'DualShock 4',
  manufacturer: 'Sony',
  hardwareIds: ['054c:05c4', '054c:09cc', '054c:0ba0'],
  match: /dual[ -]?shock|playstation\s*4|\bps4\b/i,
  style: 'sony',
  layout: 'playstation',
  size: [161, 100],
  depth: 57,
  shoulder: [68, 65, 13, 24, 9],
  names: { select: 'Share', start: 'Options', home: 'PlayStation button' },
} as const satisfies GamepadDefinition
export default dualshock
