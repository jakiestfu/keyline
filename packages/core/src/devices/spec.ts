import type { Button } from './buttons.js'

// A custom ID is obtained by defining a device. This keeps typo checking for built-ins.
declare const deviceKind: unique symbol
export type DeviceId<K extends string> = string & { readonly [deviceKind]: K }
export type Shoulder = readonly [width: number, reach: number, lip: number, sweep: number, taper: number]
export type KeySlot = string | readonly [code: string, width: number, height?: number]
type Position = readonly [x: number, y: number]
export type PadLayout = {
  /** A closed outline in a 600 by 400 front view. Segments use 1, 2 or 3 XY pairs. */
  readonly outline?: readonly (readonly number[])[]
  readonly leftStick?: Position
  readonly rightStick?: Position
  readonly dpad?: Position
  readonly face?: Position
}
type Identity = {
  readonly id: string
  readonly name: string
  readonly manufacturer?: string
  readonly names?: Readonly<Record<string, string>>
}
export type GamepadDefinition = Identity & {
  readonly kind: 'gamepad'
  readonly size: readonly [widthMM: number, heightMM: number]
  /** Nominal front-to-back envelope in millimeters, including stick tips where specified. */
  readonly depth?: number
  readonly shoulder: Shoulder
  readonly style: 'generic' | 'xbox' | 'sony' | 'nintendo' | 'retro'
  readonly layout: 'classic' | 'playstation' | 'pro' | 'handheld' | 'handheld-2' | 'deck' | 'retro'
  /** Pairs of four-digit hexadecimal vendor and product IDs, e.g. 045e:0b13. */
  readonly hardwareIds?: readonly string[]
  readonly match?: RegExp
  readonly detachable?: boolean
  readonly extras?: boolean
  readonly legends?: Readonly<Partial<Record<Button, string>>>
  readonly geometry?: PadLayout
}
export type KeyboardDefinition = Identity & {
  readonly kind: 'keyboard'
  readonly mac?: boolean
  readonly compact?: boolean
  readonly iso?: boolean
  readonly dense?: boolean
  readonly full?: boolean
  readonly small?: boolean
  readonly split?: boolean
  readonly legends?: Readonly<Record<string, string>>
  readonly rows?: readonly (readonly KeySlot[])[]
}
export type DeviceDefinition = GamepadDefinition | KeyboardDefinition
