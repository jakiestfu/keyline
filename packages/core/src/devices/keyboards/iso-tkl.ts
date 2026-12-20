import type { KeyboardDefinition } from '../spec.js'
export const isoTkl = {
  kind: 'keyboard',
  id: 'iso-tkl',
  name: 'ISO · tenkeyless',
  iso: true,
} as const satisfies KeyboardDefinition
export default isoTkl
