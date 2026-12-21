import type { GamepadDefinition } from '../spec.js'
export const joycon2 = {
  kind: 'gamepad',
  id: 'joy-con-2',
  name: 'Joy-Con 2 pair',
  manufacturer: 'Nintendo',
  hardwareIds: ['057e:2066', '057e:2067', '057e:2068'],
  match: /joy[ -]?con[ -]?2|switch[ -]?2.*joy[ -]?con/i,
  style: 'nintendo',
  layout: 'handheld-2',
  size: [41.4, 116],
  depth: 30.7,
  shoulder: [98, 63, 6, 0, 10],
  detachable: true,
  extras: true,
} as const satisfies GamepadDefinition
export default joycon2
