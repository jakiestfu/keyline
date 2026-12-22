import { buttons } from '../devices/buttons.js'
import type { InputState } from './input.js'

type PadSample = Pick<Gamepad, 'buttons' | 'axes' | 'index' | 'id' | 'connected' | 'mapping'>

/** Prefer the last deliberate movement. A held button must not steal focus back from the keyboard. */
export function gamepadSelection() {
  const profiles = new Map<number, { id: string; pressed: boolean[] }>()
  let active = -1

  function select(
    devices: readonly (PadSample | null)[],
    fixed: boolean,
    onInput?: (id: string, value: number, moving: boolean) => void,
  ) {
    let choice: PadSample | undefined
    const previous = profiles.get(active)
    for (const [i, profile] of profiles) {
      const pad = devices[i]
      if (!pad?.connected || pad.mapping !== 'standard' || profile.id !== pad.id) profiles.delete(i)
    }
    if (!profiles.has(active)) active = -1
    for (const pad of devices) {
      if (!pad?.connected || pad.mapping !== 'standard') continue
      const profile = profiles.get(pad.index) ?? { id: pad.id, pressed: [] as boolean[] }
      const prior = profile.pressed
      for (let i = 0; i < buttons.length + 4; i++) {
        const v =
          i < buttons.length ? (pad.buttons[i]?.value ?? 0) : Math.abs(pad.axes[i - buttons.length] ?? 0)
        if (v > 0.35 && !prior[i]) {
          choice = pad
          prior[i] = true
          const axis = i - buttons.length
          onInput?.(buttons[i] ?? (axis < 2 ? 'ls' : 'rs'), v, axis >= 0)
        } else if (v < 0.23) prior[i] = false
      }
      profiles.set(pad.index, profile)
      if (fixed && active === -1 && !choice) choice = pad
    }
    if (choice) active = choice.index
    return { pad: devices[active], changed: previous !== profiles.get(active), used: !!choice }
  }

  function reset() {
    profiles.clear()
    active = -1
  }
  return { select, reset }
}

export function sampleGamepad(input: InputState, pad: Pick<PadSample, 'buttons' | 'axes'>) {
  for (let i = 0; i < buttons.length; i++) {
    const id = buttons[i]
    input.press(id, pad.buttons[i]?.value ?? 0, 'gamepad')
    if (id === 'ls' || id === 'rs') {
      const axis = id === 'ls' ? 0 : 2
      const x = pad.axes[axis] || 0,
        y = pad.axes[axis + 1] || 0
      if (Math.hypot(x, y) > 0.16) input.move(id, x, y, 'gamepad')
      else input.move(id, 0, 0, 'gamepad')
    }
  }
}

export type GamepadAccess = 'ready' | 'unsupported' | 'blocked'
export function readGamepads(nav?: Navigator): {
  status: GamepadAccess
  devices: readonly (Gamepad | null)[]
} {
  if (!nav?.getGamepads) return { status: 'unsupported', devices: [] }
  try {
    return { status: 'ready', devices: nav.getGamepads() }
  } catch {
    // Permissions Policy can deny access to embedded documents.
    return { status: 'blocked', devices: [] }
  }
}

export function watchGamepads(
  doc: Document,
  signal: AbortSignal,
  read: (devices: readonly (Gamepad | null)[], status: GamepadAccess) => void,
) {
  const win = doc.defaultView!
  let frame = 0
  function poll() {
    if (signal.aborted) return
    if (!doc.hidden) {
      const { devices, status } = readGamepads(win.navigator)
      read(devices, status)
      if (status !== 'ready' || signal.aborted) return
    }
    frame = win.requestAnimationFrame(poll)
  }
  signal.addEventListener('abort', () => win.cancelAnimationFrame(frame), { once: true })
  poll()
}
