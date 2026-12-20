import type { KeyboardDefinition } from '../spec.js'
export const ansi = {
  kind: 'keyboard',
  id: 'ansi',
  name: 'ANSI · full size',
  full: true,
} as const satisfies KeyboardDefinition
export default ansi
