import type { GamepadDefinition } from '../spec.js'
export const switchLite = {
  kind: 'gamepad',
  id: 'switch-lite',
  name: 'Switch Lite',
  manufacturer: 'Nintendo',
  match: /switch lite/i,
  style: 'nintendo',
  layout: 'handheld',
  size: [208, 91.1],
  depth: 28.4,
  shoulder: [94, 52, 6, 0, 12],
} as const satisfies GamepadDefinition
export default switchLite
