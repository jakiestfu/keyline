import { split } from './keyboards/split.js'
import { ortho } from './keyboards/ortho.js'
import { board60 } from './keyboards/60.js'
import { board65 } from './keyboards/65.js'
import { board75 } from './keyboards/75.js'
import { board96 } from './keyboards/96.js'
import { isoTkl } from './keyboards/iso-tkl.js'
import { tkl } from './keyboards/tkl.js'
import { iso } from './keyboards/iso.js'
import { ansi } from './keyboards/ansi.js'
import { magicWide } from './keyboards/magic-wide.js'
import { magic } from './keyboards/magic.js'
import { macbook } from './keyboards/macbook.js'
import { standard } from './gamepads/standard.js'
import { xbox } from './gamepads/xbox.js'
import { xboxOne } from './gamepads/xboxOne.js'
import { xbox360 } from './gamepads/xbox360.js'
import { dualsense } from './gamepads/dualsense.js'
import { dualshock } from './gamepads/dualshock.js'
import { dualshock3 } from './gamepads/dualshock3.js'
import { switchPro } from './gamepads/switch.js'
import { switch2 } from './gamepads/switch2.js'
import { switch2Handheld } from './gamepads/switch2Handheld.js'
import { joycon2 } from './gamepads/joycon2.js'
import { joycon } from './gamepads/joycon.js'
import { switchLite } from './gamepads/switchLite.js'
import { switchOLED } from './gamepads/switchOLED.js'
import { deck } from './gamepads/deck.js'
import { sn30 } from './gamepads/sn30.js'
export const controllers = {
  standard,
  xbox,
  xboxOne,
  xbox360,
  dualsense,
  dualshock,
  dualshock3,
  switch: switchPro,
  switch2,
  switch2Handheld,
  joycon2,
  joycon,
  switchLite,
  switchOLED,
  deck,
  sn30,
} as const
export const detectionOrder = [
  sn30,
  deck,
  dualsense,
  dualshock3,
  dualshock,
  switch2,
  joycon2,
  switch2Handheld,
  switchLite,
  switchOLED,
  joycon,
  switchPro,
  xbox360,
  xboxOne,
  xbox,
] as const
export const keyboards = {
  macbook: macbook,
  magic: magic,
  'magic-wide': magicWide,
  ansi: ansi,
  iso: iso,
  tkl: tkl,
  'iso-tkl': isoTkl,
  '96': board96,
  '75': board75,
  '65': board65,
  '60': board60,
  ortho: ortho,
  split: split,
} as const
