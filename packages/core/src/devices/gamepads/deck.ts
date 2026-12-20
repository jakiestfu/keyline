import type { GamepadDefinition } from '../spec.js'
export const deck = {
  kind: 'gamepad',
  id: 'deck',
  name: 'Steam Deck',
  manufacturer: 'Valve',
  hardwareIds: ['28de:1205'],
  match: /steam deck/i,
  style: 'xbox',
  layout: 'deck',
  size: [298, 117],
  depth: 49,
  shoulder: [78, 79, 16, 15, 8],
  names: { select: 'View', start: 'Menu', home: 'Home' },
} as const satisfies GamepadDefinition
export default deck
