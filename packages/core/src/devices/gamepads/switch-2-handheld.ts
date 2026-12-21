import type { GamepadDefinition } from '../spec.js'
export const switch2Handheld = {
  kind: 'gamepad',
  id: 'switch-2-handheld',
  name: 'Switch 2',
  manufacturer: 'Nintendo',
  match: /switch[ -]?2/i,
  style: 'nintendo',
  layout: 'handheld-2',
  size: [272, 116],
  depth: 30.7,
  shoulder: [98, 63, 6, 0, 10],
  extras: true,
} as const satisfies GamepadDefinition
export default switch2Handheld
