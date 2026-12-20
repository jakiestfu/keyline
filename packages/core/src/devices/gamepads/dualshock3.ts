import type { GamepadDefinition } from '../spec.js'
export const dualshock3 = {
  kind: 'gamepad',
  id: 'dualshock3',
  name: 'DualShock 3',
  manufacturer: 'Sony',
  hardwareIds: ['054c:0268'],
  match: /dual[ -]?shock\s*3|playstation\s*3|\bps3\b/i,
  style: 'sony',
  layout: 'playstation',
  size: [157, 94],
  depth: 62,
  shoulder: [95, 67, 5, 12, 4],
  names: { select: 'Select', start: 'Start', home: 'PlayStation button' },
} as const satisfies GamepadDefinition
export default dualshock3
