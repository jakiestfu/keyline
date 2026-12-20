import type { GamepadDefinition } from '../spec.js'
export const switchOLED = {
  kind: 'gamepad',
  id: 'switchOLED',
  name: 'Switch OLED',
  manufacturer: 'Nintendo',
  match: /switch oled/i,
  style: 'nintendo',
  layout: 'handheld',
  size: [242, 102],
  depth: 28.4,
  shoulder: [86, 56, 7, 0, 13],
} as const satisfies GamepadDefinition
export default switchOLED
