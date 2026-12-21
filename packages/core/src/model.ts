import { keyboard, type KeyShape } from './boards.js'
import { gamepad } from './pads.js'
import { resolveAgainst, selectDevice, selectView, type ResolvedGroup } from './bindings/resolve.js'
import type { Options } from './bindings/options.js'
import type { Source } from './bindings/controls.js'

export { Controls, type Binding, type GamepadInput, type Source } from './bindings/controls.js'
export type { Options, Rotation } from './bindings/options.js'
export type Group = ResolvedGroup<KeyShape>

export function resolve(source: Source, options: Options) {
  const device = selectDevice(options)
  const geometry = device.pad ? gamepad(device.profile) : keyboard(device.board)
  return { ...geometry, ...resolveAgainst(source, options, device, geometry.keys) }
}
export function resolveView(source: Source, options: Options) {
  const device = resolve(source, options)
  return selectView<KeyShape, typeof device>(device, options)
}
