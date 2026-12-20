import type { GamepadDefinition } from '../spec.js'
export const switch2Handheld = {
  kind: 'gamepad',
  id: 'switch2Handheld',
  name: 'Switch 2',
  manufacturer: 'Nintendo',
  match: /switch[ -]?2/i,
  style: 'nintendo',
  layout: 'handheld2',
  size: [272, 116],
  depth: 30.7,
  shoulder: [98, 63, 6, 0, 10],
  extras: true,
} as const satisfies GamepadDefinition
export default switch2Handheld
