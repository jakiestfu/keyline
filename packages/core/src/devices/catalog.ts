import { controllers, keyboards, detectionOrder } from './builtins.js'
import type { GamepadDefinition, KeyboardDefinition, DeviceId } from './spec.js'

export type Board = (typeof keyboards)[keyof typeof keyboards]['id'] | DeviceId<'keyboard'>
export type Pad = keyof typeof controllers | DeviceId<'gamepad'>
export const gamepads: Record<Pad, GamepadDefinition> = { ...controllers }
export const layouts: Record<Board, KeyboardDefinition> = { ...keyboards }

function names<K extends string>(devices: Record<K, { name: string }>) {
  const result = {} as Record<K, string>
  for (const id in devices) {
    const device = devices[id]
    for (const value of Object.values(device))
      if (value && typeof value === 'object') Object.freeze(value)
    Object.freeze(device)
    result[id] = device.name
  }
  return result
}
export const boards = names(layouts)
export const pads = names(gamepads)
export const padSize = Object.fromEntries(
  Object.entries(gamepads).map(([id, d]) => [id, d.size]),
) as Record<Pad, GamepadDefinition['size']>
export const detected = [...detectionOrder] as GamepadDefinition[]
export function controllerProfile(id: string): Pad {
  if (!Object.hasOwn(gamepads, id)) throw Error('Unknown device profile.')
  return id as Pad
}
export function boardProfile(id: string): Board {
  if (!Object.hasOwn(layouts, id)) throw Error('Unknown device profile.')
  return id as Board
}
