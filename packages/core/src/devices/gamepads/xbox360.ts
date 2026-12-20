import type { GamepadDefinition } from '../spec.js'
export const xbox360 = {
  kind: 'gamepad',
  id: 'xbox360',
  name: 'Xbox 360',
  manufacturer: 'Microsoft',
  hardwareIds: ['045e:028e', '045e:0719'],
  match: /xbox[ -]?360/i,
  style: 'xbox',
  layout: 'classic',
  size: [154, 105],
  depth: 61.3,
  shoulder: [60, 90, 25, 17, 14],
  names: { select: 'Back', start: 'Start', home: 'Xbox button' },
} as const satisfies GamepadDefinition
export default xbox360
