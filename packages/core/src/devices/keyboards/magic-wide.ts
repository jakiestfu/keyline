import type { KeyboardDefinition } from '../spec.js'
export const magicWide = {
  kind: 'keyboard',
  id: 'magic-wide',
  name: 'Magic Keyboard · extended',
  mac: true,
  full: true,
} as const satisfies KeyboardDefinition
export default magicWide
