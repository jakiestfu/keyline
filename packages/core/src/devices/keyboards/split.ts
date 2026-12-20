import type { KeyboardDefinition } from '../spec.js'
export const split = {
  kind: 'keyboard',
  id: 'split',
  name: 'Split · 60%',
  small: true,
  split: true,
} as const satisfies KeyboardDefinition
export default split
