import type { GamepadDefinition } from '../spec.js'
export const joycon = {
  kind: 'gamepad',
  id: 'joy-con',
  name: 'Joy-Con pair',
  manufacturer: 'Nintendo',
  hardwareIds: ['057e:2006', '057e:2007'],
  match: /joy[ -]?con/i,
  style: 'nintendo',
  layout: 'handheld',
  size: [35.9, 102],
  depth: 28.4,
  shoulder: [88, 53, 8, 0, 10],
  detachable: true,
} as const satisfies GamepadDefinition
export default joycon
