import type { KeyboardDefinition } from '../spec.js'
export const macbook = {
  kind: 'keyboard',
  id: 'macbook',
  name: 'MacBook',
  mac: true,
  compact: true,
} as const satisfies KeyboardDefinition
export default macbook
