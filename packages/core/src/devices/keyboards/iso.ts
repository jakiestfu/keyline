import type { KeyboardDefinition } from '../spec.js'
export const iso = {
  kind: 'keyboard',
  id: 'iso',
  name: 'ISO · full size',
  iso: true,
  full: true,
} as const satisfies KeyboardDefinition
export default iso
