import { isTrigger, isBumper } from './bindings/triggers.js'
import { companion } from './companion.js'
import { renderInlineFrame } from './svg.js'
import { pressure, type TriggerId } from './shoulders.js'
import type { Pad } from './devices/catalog.js'
import { identifyGamepad, type GamepadIdentity } from './devices/identify.js'
import { createInputState, type InputReading, type InputSource } from './runtime/input.js'
import { gamepadSelection, sampleGamepad, watchGamepads } from './runtime/gamepad.js'
import { rebinding } from './runtime/rebind.js'
import { drawing } from './runtime/drawing.js'
import { keyboardInput, reserved } from './runtime/keyboard.js'
import { pointerInput } from './runtime/pointer.js'
import type { Board, Legends } from './boards.js'
import type { Options, Source, Rotation } from './model.js'

export type InputProfile =
  | { device: 'keyboard'; layout?: Board }
  | { device: 'gamepad'; controller?: Pad }
export type TriggerTravel = { id: TriggerId; value: number; active: boolean }
export function platformLayout(platform: string): Board {
  return /Mac|iPhone|iPad/i.test(platform) ? 'macbook' : 'ansi'
}
// Headless menus use the same press thresholds and identity rules as mounted diagrams.
export function watchInputProfile(
  change: (profile: InputProfile) => void,
  device: 'auto' | 'gamepad' = 'auto',
) {
  const events = new AbortController()
  const { signal } = events
  const selection = gamepadSelection()
  let padActive = false
  const keyboard = () => {
    padActive = false
    change({ device: 'keyboard', layout: platformLayout(navigator.platform) })
  }
  if (device === 'auto') {
    keyboard()
    window.addEventListener(
      'keydown',
      (event) => {
        if (padActive && !reserved(event)) keyboard()
      },
      { signal },
    )
  }
  watchGamepads(document, signal, (pads) => {
    const { pad, used, changed } = selection.select(pads, device === 'gamepad')
    if (pad && (used || (changed && padActive)) && (!padActive || changed)) {
      padActive = true
      change({ device: 'gamepad', controller: identifyGamepad(pad).profile })
    } else if (!pad && padActive) {
      if (device === 'auto') keyboard()
      else {
        padActive = false
        change({ device: 'gamepad' })
      }
    }
  })
  return () => events.abort()
}
function tracksGamepads({ device = 'keyboard', interactive, controller, input }: Options) {
  if (input === 'manual') return false
  return (
    device === 'auto' || (device === 'gamepad' && (interactive || !controller || controller === 'auto'))
  )
}
export function mount(root: HTMLElement, source: Source, options: Options = {}) {
  const win = root.ownerDocument.defaultView!
  const nav = win.navigator
  const contrast = win.matchMedia?.('(prefers-contrast: more), (forced-colors: active)')
  let { interactive = false, device = 'keyboard' } = options
  let live = true,
    last: InputProfile = { device: 'keyboard' }
  let legends: Legends = {}
  let selectedPad: GamepadIdentity | null = null
  const input = createInputState(update)
  const held = input.held
  const gamepads = gamepadSelection()
  const keyboard = keyboardInput(input, () => {
    if (last.device !== 'keyboard') use({ device: 'keyboard' })
  })
  const surface = drawing(root)
  const capture = rebinding(root)
  let events = new AbortController()
  let rotation = options.rotation
  let frontView = false
  const pointer = pointerInput(
    root,
    input,
    () => rotation,
    (pose, dragging, reset) => {
      if (reset) frontView = true
      rotation = pose
      if (dragging) queueDraw()
      else draw()
    },
    commit,
    queueDraw,
  )
  let redraw = 0
  const previewing = new Map<string, { timer: number; move: boolean }>()
  const ui = companion(root, pointer.turn, (inputs) => {
    // Never replace a physical reading or its peak with a simulated press.
    if (inputs.some((input) => held.has(input.id))) return
    for (const { id, gesture } of inputs) {
      const move = gesture === 'move'
      const old = previewing.get(id)
      if (old) {
        win.clearTimeout(old.timer)
        if (old.move !== move) ui.feedback(id, 0, 'preview', 0, 0, old.move)
      }
      const timer = win.setTimeout(() => stopPreview(id), 550)
      previewing.set(id, { timer, move })
      surface.paint({ id, value: 1, x: move ? 1 : 0 })
      ui.feedback(id, 1, 'preview', move ? 1 : 0, 0, move)
      refreshPose(id)
    }
  })
  function stopPreview(id: string) {
    const preview = previewing.get(id)
    if (!preview) return
    win.clearTimeout(preview.timer)
    previewing.delete(id)
    if (!live) return
    surface.paint(held.get(id) ?? { id, value: 0 })
    ui.feedback(id, 0, 'preview', 0, 0, preview.move)
    refreshPose(id)
  }
  function cancelPreviews() {
    for (const id of previewing.keys()) stopPreview(id)
  }
  const orbiting = () => rotation || options.rotatable || options.joyCon
  function refreshPose(id: string) {
    if (isBumper(id) || orbiting()) queueDraw()
  }
  function queueDraw() {
    if (live && !redraw)
      redraw = win.requestAnimationFrame((time) => {
        const next = pointer.advance(time)
        redraw = 0
        if (live) draw()
        if (next) queueDraw()
      })
  }
  function rotate(pose?: Rotation) {
    if (!live) return
    pointer.cancel()
    frontView = false
    rotation = pose
    draw()
  }
  function commit() {
    if (rotation) ui.position(rotation)
    root.dispatchEvent(new win.CustomEvent('controls-rotate', { bubbles: true, detail: rotation }))
  }
  function pairKeys() {
    keyboard.bind(source, {
      ...options,
      legends: { ...legends, ...options.legends },
      layout: options.layout === 'auto' ? platformLayout(nav.platform) : options.layout,
    })
  }
  function travel(id: TriggerId) {
    return held.get(id)?.value ?? pressure(id, options.triggers, options.pressed?.includes(id))
  }
  const current = () => (device === 'auto' ? last.device : device)
  function draw() {
    const reading = (id: TriggerId) => (previewing.has(id) ? 1 : travel(id))
    const layout =
      options.layout && options.layout !== 'auto'
        ? options.layout
        : (last.device === 'keyboard' && last.layout) || platformLayout(nav.platform)
    const controller =
      options.controller && options.controller !== 'auto'
        ? options.controller
        : (last.device === 'gamepad' && last.controller) || selectedPad?.profile || 'standard'
    const bumpers = ['lb', 'rb'].filter((id) => held.has(id) || previewing.has(id))
    const pressed = [...(options.pressed ?? []), ...bumpers]
    const device = current()
    const frame: Options = {
      ...options,
      mode: frontView && (options.mode ?? 'fitted') === 'fitted' ? 'full' : options.mode,
      pressed,
      highContrast: options.highContrast ?? contrast?.matches,
      rotation,
      triggers:
        orbiting() && device === 'gamepad'
          ? {
              ...options.triggers,
              view: frontView ? 'front' : options.triggers?.view,
              travel: { lt: reading('lt'), rt: reading('rt') },
            }
          : options.triggers,
      layout,
      controller,
      device,
      legends: { ...legends, ...options.legends },
    }
    const { svg, description } = renderInlineFrame(source, frame, options)
    const focus = options.rebind ? capture.focus() : null
    surface.replace(svg, controller, options, pressed)
    ui.sync(description, options, held)
    capture.sync(source, description, frame, focus)
    for (const state of held.values()) surface.paint(state)
    for (const [id, { move }] of previewing) surface.paint({ id, value: 1, x: move ? 1 : 0 })
  }
  function update(state: InputReading, prev: InputReading | undefined, origin: InputSource) {
    if (!live) return
    const { id, value, x, y } = state
    stopPreview(id)
    surface.paint(state)
    if (value !== (prev?.value ?? 0)) ui.feedback(id, value, origin)
    if (x !== (prev?.x ?? 0) || y !== (prev?.y ?? 0))
      ui.feedback(id, Math.min(1, Math.hypot(x, y)), origin, x, y, true)
    if (isBumper(id)) queueDraw()
    if (isTrigger(id)) {
      if (orbiting()) queueDraw()
      root.dispatchEvent(
        new win.CustomEvent<TriggerTravel>('controls-travel', {
          bubbles: true,
          detail: { id, value: travel(id), active: value > 0 },
        }),
      )
    }
  }
  function clear() {
    capture.cancel()
    cancelPreviews()
    keyboard.clear()
    input.clear()
    pointer.clear()
  }
  function use(profile: InputProfile) {
    if (!live) return
    const switchDevice = current() !== profile.device
    last = profile
    if (
      (device === 'auto' && switchDevice) ||
      (current() === profile.device && ('layout' in profile || 'controller' in profile))
    ) {
      clear()
      draw()
    }
  }
  function poll(devices: readonly (Gamepad | null)[]) {
    if (capture.current()) return
    const { pad, changed, used } = gamepads.select(devices, device === 'gamepad')
    if (changed) {
      input.clear('gamepad')
      selectedPad = pad ? identifyGamepad(pad) : null
    }
    if (device === 'auto' && used && current() !== 'gamepad') use({ device: 'gamepad' })
    else if (changed && current() === 'gamepad') {
      if (!pad && device === 'auto') use({ device: 'keyboard' })
      else draw()
    }
    if (pad && interactive && current() === 'gamepad') sampleGamepad(input, pad)
  }
  function listen() {
    const signal = events.signal
    contrast?.addEventListener(
      'change',
      () => {
        if (options.highContrast == null) draw()
      },
      { signal },
    )
    if (options.language === 'auto') {
      const api = (nav as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } })
        .keyboard
      api
        ?.getLayoutMap()
        .then((map) => {
          if (!live || signal.aborted) return
          for (const [code, key] of map)
            if (key.trim() && key.length === 1) legends[code] = key.toUpperCase()
          pairKeys()
          draw()
        })
        .catch(() => {})
    }
    pointer.listen(options, signal)
    if (options.rebind) capture.listen(signal)
    if (options.input !== 'manual' && (interactive || options.rotatable || device === 'auto')) {
      win.addEventListener('keydown', keyboard.handle, { signal })
      win.addEventListener('keyup', keyboard.handle, { signal })
      win.addEventListener('blur', clear, { signal })
    } else if (options.rotatable) win.addEventListener('blur', pointer.cancel, { signal })
    if (tracksGamepads(options)) watchGamepads(root.ownerDocument, signal, poll)
  }
  root.replaceChildren()
  pairKeys()
  draw()
  listen()
  return {
    update(next: Source, config: Options = options) {
      if (!live) return
      if (!config.rebind || config.input !== options.input || config.accessibility?.decorative)
        capture.cancel()
      const deviceChanged = config.device !== options.device
      const resetPose =
        deviceChanged ||
        config.controller !== options.controller ||
        config.rotatable !== options.rotatable
      if (
        resetPose ||
        config.layout !== options.layout ||
        config.mode !== options.mode ||
        config.triggers?.view !== options.triggers?.view ||
        config.joyCon !== options.joyCon ||
        (options.rotation && !config.rotation)
      )
        frontView = false
      const reconnect =
        resetPose ||
        !!config.rebind !== !!options.rebind ||
        config.input !== options.input ||
        config.interactive !== options.interactive ||
        config.language !== options.language
      if (reconnect) {
        events.abort()
        events = new AbortController()
        if (config.language !== options.language) legends = {}
        if (!config.interactive || deviceChanged || config.input !== options.input) clear()
        if (deviceChanged || !tracksGamepads(config)) {
          gamepads.reset()
          selectedPad = null
          last = { device: 'keyboard' }
        }
      }
      if (
        resetPose ||
        config.rotation?.yaw !== options.rotation?.yaw ||
        config.rotation?.pitch !== options.rotation?.pitch
      ) {
        rotation = config.rotation
        pointer.clear()
      }
      if (next !== source || config !== options) cancelPreviews()
      source = next
      options = config
      interactive = config.interactive ?? false
      device = config.device ?? 'keyboard'
      pairKeys()
      draw()
      if (reconnect) listen()
    },
    use,
    rotate,
    beginRebind(id: string) {
      if (live) capture.begin(id)
    },
    cancelRebind: capture.cancel,
    getRebinding: capture.current,
    getDescription: ui.description,
    getGamepad: () => selectedPad,
    getTravel: travel,
    getRotation: () => ({ ...(rotation ?? { yaw: 0, pitch: 0 }) }),
    press: (id: string, value = 1) => {
      if (live && !capture.press(id, value)) input.press(id, value)
    },
    release: (id: string) => {
      if (live) input.release(id)
    },
    move: (id: 'ls' | 'rs', x: number, y: number) => {
      if (live && !capture.press(id, Math.hypot(x, y), true)) input.move(id, x, y)
    },
    clear,
    destroy() {
      if (!live) return
      live = false
      selectedPad = null
      events.abort()
      clear()
      ui.destroy()
      win.cancelAnimationFrame(redraw)
      root.replaceChildren()
      surface.clear()
    },
  }
}
