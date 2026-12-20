import type { GamepadDefinition } from '../spec.js'
export const standard = {
  kind: 'gamepad',
  id: 'standard',
  name: 'Generic gamepad',
  style: 'generic',
  layout: 'classic',
  size: [150, 98],
  shoulder: [82, 80, 16, 15, 9],
} as const satisfies GamepadDefinition
export default standard
