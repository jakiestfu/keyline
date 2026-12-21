import type { GamepadDefinition } from '../spec.js'
export const switchPro = {
  kind: 'gamepad',
  id: 'switch',
  name: 'Switch Pro',
  manufacturer: 'Nintendo',
  hardwareIds: ['057e:2009'],
  match: /switch[ -]?pro|nintendo pro controller/i,
  style: 'nintendo',
  layout: 'pro',
  size: [152, 106],
  depth: 60,
  shoulder: [114, 58, 9, 0, 14],
} as const satisfies GamepadDefinition
export default switchPro
