import { renderSvg } from './svg.js'
import { pressure, shoulder, type TriggerId } from './shoulders.js'
import { buttons, extraButtons, family, type Pad } from './pads.js'
import type { Board, Legends } from './boards.js'
import { resolve, Controls, type Options, type Source, type Rotation } from './model.js'

export type InputProfile =
  | { device: 'keyboard'; layout?: Board }
  | { device: 'gamepad'; controller?: Pad }
const pairedButtons = ['lt', 'rt', 'lb', 'rb', ...extraButtons] as const
type PairedButton = (typeof pairedButtons)[number]
function paired(id: string | null): id is PairedButton {
  return pairedButtons.some((button) => button === id)
}
export type TriggerTravel = { id: TriggerId; value: number; active: boolean }
type Press = { id: string; value: number; x?: number; y?: number }
export function platformLayout(platform: string): Board {
  return /Mac|iPhone|iPad/i.test(platform) ? 'macbook' : 'ansi'
}
function editable(target: EventTarget | null) {
  return !!(target as HTMLElement | null)?.closest?.(
    'textarea,input,select,[contenteditable=true],[role=textbox],[role=dialog]',
  )
}
export function mount(root: HTMLElement, source: Source, options: Options = {}) {
  const win = root.ownerDocument.defaultView!
  const nav = win.navigator
  let { interactive = false, device = 'keyboard' } = options
  let live = true,
    frame = 0,
    active = -1,
    last: InputProfile = { device: 'keyboard' }
  let legends: Legends = {}
  let guessed: Pad = 'standard'
  const held = new Map<string, Press>()
  const pointers = new Map<number, string>()
  let shown: Pad = 'standard'
  const nodes = new Map<string, SVGGElement[]>()
  const profiles = new Map<number, number[]>()
  let events = new AbortController()
  let rotation = options.rotation
  let drag:
    | { id: number; x: number; y: number; start: Rotation; moving: boolean; scale: number }
    | undefined
  let redraw = 0
  function queueDraw() {
    if (!redraw)
      redraw = win.requestAnimationFrame(() => {
        redraw = 0
        if (live) draw()
      })
  }
  function rotate(pose?: Rotation) {
    if (!live) return
    rotation = pose
    draw()
  }
  function commit() {
    root.dispatchEvent(new win.CustomEvent('controls-rotate', { bubbles: true, detail: rotation }))
  }
  function reset() {
    if (!options.rotatable) return
    rotate({ yaw: 0, pitch: 0 })
    commit()
  }
  const keyPresses = new Set<string>()
  const analog = { lt: 0, rt: 0, lb: 0, rb: 0, c: 0, capture: 0 }
  const manual = { ...analog }
  const digital = new Map<PairedButton, { ids: string[]; chord: boolean }[]>()
  function pairKeys() {
    digital.clear()
    if (!interactive || device !== 'gamepad') return
    for (const binding of source instanceof Controls ? source.bindings : source) {
      const id = binding.gamepad && 'button' in binding.gamepad ? binding.gamepad.button : null
      if (!paired(id)) continue
      const keyboard = resolve([binding], {
        ...options,
        device: 'keyboard',
        action: undefined,
        mode: 'full',
        legends: { ...legends, ...options.legends },
        layout: options.layout === 'auto' ? platformLayout(nav.platform) : options.layout,
      })
      const group = keyboard.groups[0]
      if (!group?.keys.length || group.missing.length) continue
      const entries = digital.get(id) ?? []
      entries.push({ ids: group.keys.map((k) => k.id), chord: 'chord' in binding })
      digital.set(id, entries)
    }
  }
  function syncButton(id: PairedButton) {
    const full =
      digital
        .get(id)
        ?.some(({ ids, chord }) =>
          chord ? ids.every((k) => keyPresses.has(k)) : ids.some((k) => keyPresses.has(k)),
        ) || Array.from(pointers.values()).includes(id)
    update(id, full ? 1 : manual[id] || analog[id])
  }
  function travel(id: TriggerId) {
    return held.get(id)?.value ?? pressure(id, options.triggers, options.pressed?.includes(id))
  }
  const current = () => (device === 'auto' ? last.device : device)
  function draw() {
    const layout =
      options.layout && options.layout !== 'auto'
        ? options.layout
        : (last.device === 'keyboard' && last.layout) || platformLayout(nav.platform)
    const controller =
      options.controller && options.controller !== 'auto'
        ? options.controller
        : (last.device === 'gamepad' && last.controller) || guessed
    shown = controller
    const html = renderSvg(source, {
      ...options,
      rotation,
      ...((rotation || options.rotatable || options.joyCon) && current() === 'gamepad'
        ? {
            triggers: {
              ...options.triggers,
              travel: {
                lt: held.get('lt')?.value ?? options.triggers?.travel?.lt,
                rt: held.get('rt')?.value ?? options.triggers?.travel?.rt,
              },
            },
          }
        : {}),
      layout,
      controller,
      device: current(),
      legends: { ...legends, ...options.legends },
    })
    root.innerHTML = html
    nodes.clear()
    root.querySelectorAll<SVGGElement>('[data-input]').forEach((n) => {
      const id = n.dataset.input!
      const entries = nodes.get(id)
      if (entries) entries.push(n)
      else nodes.set(id, [n])
    })
    for (const state of held.values()) paint(state)
  }
  function paint({ id, value, x = 0, y = 0 }: Press) {
    const targets = nodes.get(id)
    if (!targets) return
    if (id === 'lt' || id === 'rt')
      value = value || pressure(id, options.triggers, options.pressed?.includes(id))
    for (const el of targets) {
      if (id === 'lt' || id === 'rt') el.dataset.travel = String(value)
      if (value > 0 || options.pressed?.includes(id)) {
        el.setAttribute('fill', options.ink ?? '#17181a')
        el.setAttribute('color', options.paper ?? '#ffffff')
        el.setAttribute('opacity', '1')
        el.dataset.pressed = ''
      } else {
        el.removeAttribute('fill')
        el.removeAttribute('color')
        el.setAttribute('opacity', el.dataset.opacity ?? '1')
        delete el.dataset.pressed
      }
      if (el.dataset.kind === 'lever') {
        const focus = el.closest<SVGGElement>('[data-shoulder]')!.dataset.shoulder as TriggerId
        const part = shoulder(shown, focus, options.triggers ?? {}).pair.find((p) => p.id === id)!
        el.innerHTML = value ? part.lever(value) : part.idle
      }
      if (el.dataset.kind === 'stick') el.style.translate = x * 8 + 'px ' + y * 8 + 'px'
    }
  }
  function update(id: string, value: number, x = 0, y = 0) {
    const prev = held.get(id)
    if ((!prev && !value) || (prev && prev.value === value && prev.x === x && prev.y === y)) return
    const state = { id, value, x, y }
    if (value) held.set(id, state)
    else held.delete(id)
    paint(state)
    if (id === 'lt' || id === 'rt') {
      if (options.rotatable || rotation || options.joyCon) queueDraw()
      root.dispatchEvent(
        new win.CustomEvent<TriggerTravel>('controls-travel', {
          bubbles: true,
          detail: { id, value: travel(id), active: value > 0 },
        }),
      )
    }
  }
  function clear() {
    if (drag && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id)
    drag = undefined
    keyPresses.clear()
    for (const id of pairedButtons) manual[id] = analog[id] = 0
    for (const id of held.keys()) update(id, 0)
    pointers.clear()
  }
  function use(profile: InputProfile) {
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
  function keyboard(e: KeyboardEvent) {
    if (device === 'gamepad') {
      if (!digital.size || (e.type === 'keydown' && (e.repeat || e.isComposing || editable(e.target))))
        return
      if (e.type === 'keydown') keyPresses.add(e.code)
      else keyPresses.delete(e.code)
      for (const id of digital.keys()) syncButton(id)
      return
    }
    if (e.type === 'keyup') {
      update(e.code, 0)
      if (e.key === 'Meta') clear()
      return
    }
    if (e.repeat || e.isComposing || editable(e.target)) return
    if (last.device !== 'keyboard') use({ device: 'keyboard' })
    if (interactive) update(e.code, 1)
  }
  function down(e: PointerEvent) {
    if (options.rotatable && e.button === 0 && !drag) {
      const { width, height } = root.getBoundingClientRect()
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: rotation ?? { yaw: 0, pitch: 0 },
        moving: false,
        scale: 210 / Math.max(160, Math.min(width, height)),
      }
      root.setPointerCapture(e.pointerId)
    }
    if (!interactive) return
    const id = (e.target as Element).closest<SVGGElement>('[data-input]')?.dataset.input
    if (!id) return
    pointers.set(e.pointerId, id)
    update(id, 1)
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moving && Math.hypot(dx, dy) < 4) return
    if (!drag.moving) release(e)
    drag.moving = true
    const deg = (v: number) => (Math.round(v * 100) / 100) % 360
    rotation = {
      yaw: deg(drag.start.yaw + dx * drag.scale),
      pitch: deg(drag.start.pitch + dy * drag.scale),
    }
    queueDraw()
  }
  function up(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      const moving = drag.moving
      drag = undefined
      if (root.hasPointerCapture(e.pointerId)) root.releasePointerCapture(e.pointerId)
      if (moving) commit()
    }
    release(e)
  }
  function release(e: PointerEvent) {
    const id = pointers.get(e.pointerId)
    if (id) {
      pointers.delete(e.pointerId)
      if (paired(id)) syncButton(id)
      else if (![...pointers.values()].includes(id)) update(id, 0)
    }
  }
  function poll() {
    frame = win.requestAnimationFrame(poll)
    if (root.ownerDocument.hidden) return
    let devices
    try {
      devices = nav.getGamepads()
    } catch {
      win.cancelAnimationFrame(frame)
      return
    }
    let choice: Gamepad | undefined
    for (const pad of devices) {
      if (!pad || !pad.connected || pad.mapping !== 'standard') continue
      const prior = profiles.get(pad.index) ?? []
      let pressed = false
      for (let i = 0; i < buttons.length + 4; i++) {
        const v =
          i < buttons.length ? (pad.buttons[i]?.value ?? 0) : Math.abs(pad.axes[i - buttons.length] ?? 0)
        if (v > 0.35 && !prior[i]) {
          pressed = true
          prior[i] = 1
        } else if (v < 0.23) prior[i] = 0
      }
      profiles.set(pad.index, prior)
      if (pressed || (active === -1 && device === 'gamepad' && !choice)) choice = pad
    }
    for (const i of profiles.keys()) if (!devices[i]) profiles.delete(i)
    if (choice && (choice.index !== active || current() !== 'gamepad')) {
      const next = family(choice.id)
      const changed = next !== guessed
      guessed = next
      active = choice.index
      clear()
      if (device === 'auto' && current() !== 'gamepad') use({ device: 'gamepad' })
      else if (changed) draw()
    }
    const pad = devices[active]
    if (!pad && active !== -1) {
      active = -1
      guessed = 'standard'
      if (current() === 'gamepad') {
        clear()
        if (device === 'auto') use({ device: 'keyboard' })
        else draw()
      }
    }
    if (!pad || current() !== 'gamepad' || !interactive) return
    for (let i = 0; i < buttons.length; i++) {
      const id = buttons[i]
      const v = pad.buttons[i]?.value ?? 0
      if (paired(id)) {
        analog[id] = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0
        syncButton(id)
        continue
      }
      if (pointers.size && Array.from(pointers.values()).includes(id)) continue
      if (id === 'ls' || id === 'rs') {
        const axis = id === 'ls' ? 0 : 2,
          x = pad.axes[axis] || 0,
          y = pad.axes[axis + 1] || 0
        const moving = Math.hypot(x, y) > 0.16
        update(id, moving ? 1 : v, moving ? x : 0, moving ? y : 0)
      } else update(id, v > 0.04 ? v : 0)
    }
  }
  function listen() {
    const signal = events.signal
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
    if (options.rotatable) {
      root.addEventListener('pointermove', move, { signal })
      root.addEventListener('lostpointercapture', up, { signal })
      root.addEventListener('dblclick', reset, { signal })
    }
    if (interactive || options.rotatable || device === 'auto') {
      win.addEventListener('keydown', keyboard, { signal })
      win.addEventListener('keyup', keyboard, { signal })
      win.addEventListener('blur', clear, { signal })
      if (interactive || options.rotatable) {
        root.addEventListener('pointerdown', down, { signal })
        win.addEventListener('pointerup', up, { signal })
        win.addEventListener('pointercancel', up, { signal })
      }
    }
    if (
      device !== 'keyboard' &&
      typeof nav.getGamepads === 'function' &&
      (interactive || device === 'auto' || !options.controller || options.controller === 'auto')
    )
      poll()
  }
  pairKeys()
  draw()
  listen()
  return {
    update(next: Source, config: Options = options) {
      if (!live) return
      const rebind =
        config.device !== options.device ||
        config.interactive !== options.interactive ||
        config.rotatable !== options.rotatable ||
        config.language !== options.language ||
        config.controller !== options.controller
      if (rebind) {
        events.abort()
        events = new AbortController()
        win.cancelAnimationFrame(frame)
        if (config.language !== options.language) legends = {}
        if (!config.interactive || config.device !== options.device) clear()
        if (config.device !== options.device) {
          active = -1
          profiles.clear()
          last = { device: 'keyboard' }
        }
      }
      if (
        config.rotatable !== options.rotatable ||
        config.rotation?.yaw !== options.rotation?.yaw ||
        config.rotation?.pitch !== options.rotation?.pitch ||
        config.device !== options.device ||
        config.controller !== options.controller
      ) {
        rotation = config.rotation
        drag = undefined
      }
      source = next
      options = config
      interactive = config.interactive ?? false
      device = config.device ?? 'keyboard'
      pairKeys()
      if (keyPresses.size) {
        for (const id of pairedButtons) syncButton(id)
      }
      draw()
      if (rebind) listen()
    },
    use,
    rotate,
    getTravel: travel,
    getRotation: () => ({ ...(rotation ?? { yaw: 0, pitch: 0 }) }),
    press(id: string, value = 1) {
      const v = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
      if (paired(id)) {
        manual[id] = v
        syncButton(id)
      } else update(id, v)
    },
    clear,
    destroy() {
      live = false
      events.abort()
      win.cancelAnimationFrame(frame)
      win.cancelAnimationFrame(redraw)
      if (drag && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id)
      root.replaceChildren()
      nodes.clear()
      held.clear()
    },
  }
}
