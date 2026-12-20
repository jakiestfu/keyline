export const buttons = [
  'south',
  'east',
  'west',
  'north',
  'lb',
  'rb',
  'lt',
  'rt',
  'select',
  'start',
  'ls',
  'rs',
  'up',
  'down',
  'left',
  'right',
  'home',
] as const
// These inputs have no standard browser button indices. A host can supply them via press().
export const extraButtons = ['c', 'capture'] as const
export type Button = (typeof buttons)[number] | (typeof extraButtons)[number]

export const inputs = [...buttons, ...extraButtons] as const
export function isButton(id: unknown): id is Button {
  return inputs.some((button) => button === id)
}
