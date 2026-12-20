import { controllerProfile, detected, gamepads, type Pad } from './catalog.js'

/** Browser Gamepad objects satisfy this shape. Native adapters may supply extra metadata. */
export type GamepadInfo = {
  readonly id: string
  readonly index?: number
  readonly mapping?: string
  readonly vendorId?: number | string
  readonly productId?: number | string
  readonly connection?: 'usb' | 'bluetooth' | 'wireless' | 'unknown'
}

export type GamepadIdentity = Readonly<{
  type: 'gamepad'
  /** Original identifier as reported by the browser or host. */
  id: string
  /** Display name extracted from the identifier, without the browser's ID wrapper. */
  name: string
  index: number | null
  mapping: string | null
  vendorId: string | null
  productId: string | null
  connection: NonNullable<GamepadInfo['connection']>
  profile: Pad
  /** Maker associated with the matched profile. This is an inference, not a serial identity. */
  manufacturer: string | null
  match: 'hardware' | 'name' | 'family' | 'fallback' | 'override'
  confidence: 'high' | 'medium' | 'low' | 'none'
}>

function hex(value: GamepadInfo['vendorId']) {
  if (value == null) return null
  const digits = typeof value === 'number' ? value.toString(16) : value.replace(/^0x/i, '')
  return /^[\da-f]{1,4}$/i.test(digits) ? digits.padStart(4, '0').toLowerCase() : null
}

// Firefox can omit leading zeros. Chromium usually adds a parenthesized suffix.
// Treat the pair as a unit so a product number from another vendor cannot match.
function parse(info: GamepadInfo) {
  const raw = info.id.trim()
  const prefix = /^([\da-f]{1,4})[-:]([\da-f]{1,4})(?:-|\s+|$)/i.exec(raw)
  const suffix =
    /\s*\(?(?:standard gamepad\s+)?vendor:\s*(?:0x)?([\da-f]{1,4})\s+product:\s*(?:0x)?([\da-f]{1,4})\)?$/i.exec(
      raw,
    )
  const pair = prefix ?? suffix ?? /\bvid_([\da-f]{4})&pid_([\da-f]{4})\b/i.exec(raw)
  const explicit = info.vendorId != null || info.productId != null
  const vendorId = hex(explicit ? info.vendorId : pair?.[1])
  const productId = hex(explicit ? info.productId : pair?.[2])
  const label = prefix ? raw.slice(prefix[0].length) : suffix ? raw.slice(0, suffix.index) : raw
  const name = label.replace(/\s*\((?:xinput )?standard gamepad\)$/i, '').trim()
  return { name, vendorId, productId }
}

export const families = [
  { match: /xbox|xinput/i, vendor: '045e', profile: 'xbox' },
  { match: /playstation/i, vendor: '054c', profile: 'dualshock' },
  { match: /nintendo|switch/i, vendor: '057e', profile: 'switch' },
] as const

type Selection = Pick<GamepadIdentity, 'profile' | 'match' | 'confidence'>
function select(
  id: string,
  { name, vendorId, productId }: ReturnType<typeof parse>,
  override?: Pad,
): Selection {
  if (override !== undefined)
    return { profile: controllerProfile(override), match: 'override', confidence: 'none' }
  if (vendorId && productId) {
    const pair = vendorId + ':' + productId
    const device = detected.find((d) => d.hardwareIds?.includes(pair))
    if (device) return { profile: device.id as Pad, match: 'hardware', confidence: 'high' }
  }
  const known = detected.find((d) => d.match?.test(id))
  if (known) return { profile: known.id as Pad, match: 'name', confidence: 'medium' }
  // XInput and generic brand strings indicate a layout, not a model.
  const profile = families.find((f) => f.match.test(name) || f.vendor === vendorId)?.profile
  return profile
    ? { profile, match: 'family', confidence: 'low' }
    : { profile: 'standard', match: 'fallback', confidence: 'none' }
}

/** Pure and synchronous. Never requests Bluetooth or HID access. */
export function identifyGamepad(input: string | GamepadInfo, override?: Pad): GamepadIdentity {
  const info = typeof input === 'string' ? { id: input } : input
  const fields = parse(info)
  const selection = select(info.id, fields, override)
  return Object.freeze({
    type: 'gamepad',
    id: info.id,
    ...fields,
    index: info.index ?? null,
    mapping: info.mapping ?? null,
    connection: info.connection ?? 'unknown',
    ...selection,
    manufacturer: gamepads[selection.profile].manufacturer ?? null,
  })
}

export function family(id: string): Pad {
  return identifyGamepad(id).profile
}
