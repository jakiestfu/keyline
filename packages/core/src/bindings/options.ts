import type { GamepadInput, Binding } from './controls.js'
import type { Board, Legends, languages } from '../devices/keyboards/keys.js'
import type { Pad } from '../devices/catalog.js'
import type { AccessibilityOptions } from '../accessibility.js'
import type { TriggerOptions } from './triggers.js'
export type Rotation = { yaw: number; pitch: number }
export type RebindTarget = Readonly<{ id: string; label: string }>
export type RebindOptions = {
  /** Set false when the host supplies its own waiting message. */
  hint?: boolean
  /** Allow shared inputs by default, wait for a free input, or propose removing the conflict. */
  conflict?: 'allow' | 'block' | 'replace'
}
export type RebindState = RebindTarget & { readonly conflicts: readonly RebindTarget[] }
export type RebindRequest = RebindState & { readonly bindings: readonly Binding[] } & RebindInput
export type RebindInput =
  | { device: 'keyboard'; code: string }
  | { device: 'gamepad'; gamepad: GamepadInput }
export type KeycapStyle = {
  fill?: string
  stroke?: string
  legendColor?: string
  captionColor?: string
}
export type Keycap = KeycapStyle & {
  /** Name in keycapStyles. Inline colors take precedence. */
  style?: string
  /** Short text beneath the legend, independent of action callouts. */
  caption?: string
}
export type Options = {
  /** Let the player select an action label and propose a new input. */
  rebind?: boolean | RebindOptions
  /** The host decides whether to supply an updated keymap. */
  onRebind?: (request: RebindRequest) => void
  /** Active action, or null when capture ends. */
  onRebindChange?: (target: RebindState | null) => void
  /** Drag the whole device in 3D. Double-click for the full front view. Isolated keys stay isolated. */
  rotatable?: boolean
  /** Camera offsets in degrees. Also works for static SVGs rendered in Node. */
  rotation?: Rotation
  /** Fitted by default. Show the full device or a single action explicitly. */
  mode?: 'full' | 'fitted' | 'single' | 'list'
  /** Reading direction of the list. Physical key order is preserved. */
  direction?: 'ltr' | 'rtl'
  action?: string
  device?: 'keyboard' | 'gamepad' | 'auto'
  layout?: Board | 'auto'
  triggers?: TriggerOptions
  controller?: Pad | 'auto'
  /** Render one Joy-Con or Joy-Con 2 about its own center. Omit for the pair. */
  joyCon?: 'left' | 'right'
  language?: keyof typeof languages | 'auto'
  legends?: Legends
  /** Shared colors for keyboard diagrams. */
  keycapStyles?: Readonly<Record<string, KeycapStyle>>
  /** Key faces by physical code in full and fitted keyboard diagrams. */
  keycaps?: Readonly<Record<string, Keycap>>
  labels?: boolean
  /** Placement of action labels in full and fitted front views. */
  labelLayout?: 'auto' | 'spatial' | 'columns'
  /** Let the host supply input without listening to hardware or pointer presses. */
  input?: 'automatic' | 'manual'
  interactive?: boolean
  accessibility?: AccessibilityOptions
  highContrast?: boolean
  fade?: boolean
  labelScale?: number
  strokeWidth?: number
  opaque?: boolean
  pressed?: readonly string[]
  ink?: string
  paper?: string
}
