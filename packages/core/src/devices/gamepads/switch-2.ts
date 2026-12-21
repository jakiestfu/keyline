import type { GamepadDefinition } from '../spec.js'
export const switch2 = {
  kind: 'gamepad',
  id: 'switch-2',
  name: 'Switch 2 Pro',
  manufacturer: 'Nintendo',
  hardwareIds: ['057e:2069'],
  match: /switch[ -]?2.*pro|pro controller[ -]?2/i,
  style: 'nintendo',
  layout: 'pro',
  size: [148, 105],
  depth: 60.2,
  shoulder: [117, 63, 8, 0, 7],
  extras: true,
} as const satisfies GamepadDefinition
export default switch2
