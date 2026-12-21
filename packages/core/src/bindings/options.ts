import type { Board, Legends, languages } from '../devices/keyboards/keys.js'
import type { Pad } from '../devices/catalog.js'
import type { AccessibilityOptions } from '../accessibility.js'
import type { TriggerOptions } from './triggers.js'
export type Rotation = { yaw: number; pitch: number }
export type Options = {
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
