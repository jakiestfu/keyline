import type { GamepadDefinition } from '../spec.js'
export const switchOLED = {
  kind: 'gamepad',
  id: 'switch-oled',
  name: 'Switch OLED',
  manufacturer: 'Nintendo',
  match: /switch oled/i,
  style: 'nintendo',
  layout: 'handheld',
  size: [242, 102],
  depth: 28.4,
  shoulder: [92, 55, 8, 0, 10],
} as const satisfies GamepadDefinition
export default switchOLED
