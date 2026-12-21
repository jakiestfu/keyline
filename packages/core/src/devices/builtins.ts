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
import { xboxOne } from './gamepads/xbox-one.js'
import { xbox360 } from './gamepads/xbox-360.js'
import { dualsense } from './gamepads/dualsense.js'
import { dualshock } from './gamepads/dualshock.js'
import { dualshock3 } from './gamepads/dualshock-3.js'
import { switchPro } from './gamepads/switch.js'
import { switch2 } from './gamepads/switch-2.js'
import { switch2Handheld } from './gamepads/switch-2-handheld.js'
import { joycon2 } from './gamepads/joy-con-2.js'
import { joycon } from './gamepads/joy-con.js'
import { switchLite } from './gamepads/switch-lite.js'
import { switchOLED } from './gamepads/switch-oled.js'
import { deck } from './gamepads/deck.js'
import { sn30 } from './gamepads/sn-30.js'

function byId<T extends { readonly id: string }>(devices: T[]) {
  return Object.fromEntries(devices.map((d) => [d.id, d])) as { [D in T as D['id']]: D }
}

export const controllers = byId([
  standard,
  xbox,
  xboxOne,
  xbox360,
  dualsense,
  dualshock,
  dualshock3,
  switchPro,
  switch2,
  switch2Handheld,
  joycon2,
  joycon,
  switchLite,
  switchOLED,
  deck,
  sn30,
])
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
export const keyboards = byId([
  macbook,
  magic,
  magicWide,
  ansi,
  iso,
  tkl,
  isoTkl,
  board96,
  board75,
  board65,
  board60,
  ortho,
  split,
])
