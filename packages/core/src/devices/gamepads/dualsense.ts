import type { GamepadDefinition } from '../spec.js'
export const dualsense = {
  kind: 'gamepad',
  id: 'dualsense',
  name: 'DualSense',
  manufacturer: 'Sony',
  hardwareIds: ['054c:0ce6', '054c:0df2'],
  match: /dual[ -]?sense|\bps5\b|playstation\s*5/i,
  style: 'sony',
  layout: 'playstation',
  size: [160, 106],
  depth: 66,
  shoulder: [80, 76, 13, 21, 12],
  names: { select: 'Create', start: 'Options', home: 'PlayStation button' },
} as const satisfies GamepadDefinition
export default dualsense
