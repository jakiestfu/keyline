import { families, identifyGamepad, type GamepadIdentity } from './devices/identify.js'
import { gamepadSelection, readGamepads, watchGamepads, type GamepadAccess } from './runtime/gamepad.js'
import { detected, type Pad } from './devices/catalog.js'

export { identifyGamepad, type GamepadInfo, type GamepadIdentity } from './devices/identify.js'
export type { GamepadAccess } from './runtime/gamepad.js'

export type DetectionOptions = {
  /** An explicit profile takes precedence over inference. */
  controller?: Pad
  /** Limit detection to one browser gamepad slot. */
  index?: number
}
export type DeviceSnapshot = Readonly<{
  status: GamepadAccess
  devices: readonly GamepadIdentity[]
}>
export type DeviceListener = (device: GamepadIdentity | null, snapshot: DeviceSnapshot) => void

function matches(pad: Gamepad | null, options: DetectionOptions): pad is Gamepad {
  return !!pad?.connected && (options.index === undefined || options.index === pad.index)
}

/** Includes exposed controllers with nonstandard mappings, even if they can't drive a viewer. */
export function detectAll(options: DetectionOptions = {}): readonly GamepadIdentity[] {
  return inventory(readGamepads(globalThis.navigator).devices, options)
}

function inventory(pads: readonly (Gamepad | null)[], options: DetectionOptions) {
  return pads
    .filter((pad) => matches(pad, options))
    .map((pad) => identifyGamepad(pad, options.controller))
}

/** A one-time read, preferring the first controller with a standard mapping. */
export function detect(options: DetectionOptions = {}): GamepadIdentity | null {
  const devices = detectAll(options)
  return devices.find((p) => p.mapping === 'standard') ?? devices[0] ?? null
}

/** Listens for changes to the visible device set and the last active standard controller.
 * The first notification is the current state. Call the returned function to unsubscribe. */
export function on(
  event: 'devicechange',
  listener: DeviceListener,
  options: DetectionOptions & { signal?: AbortSignal } = {},
) {
  if (event !== 'devicechange') throw Error('Unknown device event')
  const abort = new AbortController()
  const stop = () => {
    abort.abort()
    options.signal?.removeEventListener('abort', stop)
  }
  if (options.signal?.aborted) return stop
  if (!globalThis.document?.defaultView) {
    listener(null, { status: 'unsupported', devices: [] })
    return stop
  }
  options.signal?.addEventListener('abort', stop, { once: true })
  const picker = gamepadSelection()
  let previous: DeviceSnapshot | undefined
  let active: GamepadIdentity | null = null
  watchGamepads(document, abort.signal, (pads, status) => {
    // Browsers can replace every Gamepad on every frame. Compare primitive
    // fields, and only parse IDs when the inventory actually changes.
    let count = 0,
      changed = previous?.status !== status
    for (const pad of pads) {
      if (!matches(pad, options)) continue
      const old = previous?.devices[count]
      count++
      if (!old || old.index !== pad.index || old.id !== pad.id || old.mapping !== pad.mapping)
        changed = true
    }
    const slot = options.index ?? picker.select(pads, true).pad?.index
    if (!previous || changed || count !== previous.devices.length) {
      previous = Object.freeze({ status, devices: Object.freeze(inventory(pads, options)) })
      changed = true
    }
    const next = previous.devices.find((d) => d.index === slot) ?? previous.devices[0] ?? null
    if (!changed && next === active) return
    active = next
    listener(active, previous)
  })
  return stop
}

export const Keyline = { identifyGamepad, detect, detectAll, on } as const

// Preserve detection priority for native hosts. Only ship data for the selected profiles.
export function detectionRules(profiles: readonly string[]) {
  const rules = detected
    .filter((d) => profiles.includes(d.id))
    .map((d) => ({
      profile: d.id as string,
      vendor: '',
      hardware: [...(d.hardwareIds ?? [])],
      pattern: d.match?.source ?? '',
    }))
  for (const { profile, vendor, match } of families) {
    if (profiles.includes(profile)) rules.push({ profile, vendor, hardware: [], pattern: match.source })
  }
  return rules
}
