import type { GamepadDefinition } from '../spec.js'
export const xboxOne = {
  kind: 'gamepad',
  id: 'xbox-one',
  name: 'Xbox One',
  manufacturer: 'Microsoft',
  hardwareIds: ['045e:02d1', '045e:02dd', '045e:02e0', '045e:02ea', '045e:02fd', '045e:0b20'],
  match: /xbox[ -]?one/i,
  style: 'xbox',
  layout: 'classic',
  size: [152.9, 101.9],
  depth: 61,
  shoulder: [84, 80, 16, 17, 11],
  names: { select: 'View', start: 'Menu', home: 'Xbox button' },
} as const satisfies GamepadDefinition
export default xboxOne
