import type { KeyboardDefinition } from '../spec.js'
export const magic = {
  kind: 'keyboard',
  id: 'magic',
  name: 'Magic Keyboard',
  mac: true,
  compact: true,
} as const satisfies KeyboardDefinition
export default magic
