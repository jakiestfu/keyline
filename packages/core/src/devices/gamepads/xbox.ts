import type { GamepadDefinition } from '../spec.js'
export const xbox = {
  kind: 'gamepad',
  id: 'xbox',
  name: 'Xbox Series',
  manufacturer: 'Microsoft',
  hardwareIds: ['045e:0b12', '045e:0b13'],
  match: /xbox[ -]?series/i,
  style: 'xbox',
  layout: 'classic',
  size: [153, 102],
  depth: 61,
  shoulder: [92, 74, 16, 17, 12],
  names: { select: 'View', start: 'Menu', home: 'Xbox button' },
} as const satisfies GamepadDefinition
export default xbox
