import type { GamepadDefinition } from '../spec.js'
export const sn30 = {
  kind: 'gamepad',
  id: 'sn-30',
  name: '8BitDo SN30 Pro',
  manufacturer: '8BitDo',
  hardwareIds: ['2dc8:6001', '2dc8:6101', '2dc8:2100'],
  match: /sn30[ -]?pro(?!\s*(?:\+|plus))/i,
  style: 'retro',
  layout: 'retro',
  size: [144, 63.5],
  depth: 33,
  legends: { lb: 'L', rb: 'R', select: '', start: '' },
  names: { select: 'Select', start: 'Start' },
  shoulder: [130, 20, 4, 0, 2],
} as const satisfies GamepadDefinition
export default sn30
