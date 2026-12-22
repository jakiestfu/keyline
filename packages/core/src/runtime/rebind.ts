import { rebindMessages, type ControlsDescription } from '../accessibility.js'
import { propose } from '../bindings/rebind.js'
import type { Source } from '../bindings/controls.js'
import type { Options, RebindInput, RebindState } from '../bindings/options.js'
import { isButton } from '../devices/buttons.js'
import { gamepadSelection, watchGamepads } from './gamepad.js'

type Label = SVGElement | HTMLButtonElement
const selector = '[data-rebind]'
const owner = new WeakMap<Document, () => void>()

function label(node: EventTarget | null) {
  return (node as Element | null)?.closest?.<Label>(selector)
}

/** Only the armed viewer listens for a proposal. The host owns the binding. */
export function rebinding(root: HTMLElement) {
  const doc = root.ownerDocument
  const win = doc.defaultView!
  let options: Options
  let source: Source
  let description: ControlsDescription
  let target: RebindState | null = null
  let capture: AbortController
  let hint: HTMLElement | undefined

  function notify() {
    root.dispatchEvent(new win.CustomEvent('controls-rebind-change', { bubbles: true, detail: target }))
    options.onRebindChange?.(target)
  }
  function cancel() {
    if (!target) return
    target = null
    capture.abort()
    owner.delete(doc)
    hint?.remove()
    hint = undefined
    mark()
    notify()
  }
  function accept(input: RebindInput) {
    if (!target) return
    const request = propose(source, options, target, input)
    if (!('bindings' in request)) {
      target = Object.freeze(request)
      const m = rebindMessages(options)
      if (hint)
        hint.textContent =
          m.inUse + ' · ' + request.conflicts.map((a) => a.label).join(', ') + ' · ' + m.cancel
      position()
      notify()
      return
    }
    const callback = options.onRebind
    cancel()
    root.dispatchEvent(new win.CustomEvent('controls-rebind', { bubbles: true, detail: request }))
    callback?.(request)
  }
  function keydown(e: KeyboardEvent) {
    if (!target) return
    if (e.key === 'Tab') return cancel()
    if (options.input === 'manual' && e.key !== 'Escape') return
    e.stopImmediatePropagation()
    if (e.isComposing || e.repeat) return
    if (e.key === 'Escape') {
      e.preventDefault()
      cancel()
    } else if (e.code && e.code !== 'Unidentified') {
      e.preventDefault()
      accept({ device: 'keyboard', code: e.code })
    }
  }
  function press(code: string, value = 1, moving = false) {
    if (!target) return false
    if (value >= 0.35 && code) {
      if (moving) accept({ device: 'gamepad', gamepad: { stick: code === 'ls' ? 'left' : 'right' } })
      else if (isButton(code)) accept({ device: 'gamepad', gamepad: { button: code } })
      else accept({ device: 'keyboard', code })
    }
    return true
  }

  function position() {
    if (!target || !hint) return
    const anchor = root.querySelector('[aria-pressed="true"][data-rebind]') ?? root
    const b = anchor.getBoundingClientRect()
    const { width, height } = hint.getBoundingClientRect()
    hint.style.left =
      Math.max(6, Math.min(win.innerWidth - width - 6, b.left + (b.width - width) / 2)) + 'px'
    hint.style.top = (b.top >= height + 10 ? b.top - height - 8 : b.bottom + 8) + 'px'
  }
  function mark() {
    for (const el of root.querySelectorAll<Label>(selector)) {
      const active = target?.id === el.dataset.rebind
      if (el.hasAttribute('tabindex') || el.tagName === 'BUTTON')
        el.setAttribute('aria-pressed', String(active))
      el.style.textDecoration = active ? 'underline' : ''
    }
    position()
  }
  function begin(id: string) {
    const action = description.actions.find((a) => a.id === id)
    if (!action || !options.rebind || options.accessibility?.decorative || target?.id === id) return
    owner.get(doc)?.()
    owner.set(doc, cancel)
    target = Object.freeze({ id, label: action.label, conflicts: [] })
    capture = new AbortController()
    const { signal } = capture
    if (typeof options.rebind !== 'object' || options.rebind.hint !== false) {
      const m = rebindMessages(options)
      hint = doc.createElement('span')
      hint.dataset.rebinding = id
      hint.setAttribute('role', 'status')
      hint.style.cssText =
        'position:fixed;inset:auto;margin:0;box-sizing:border-box;max-width:calc(100vw - 12px);z-index:2147483647;border:0;padding:7px 11px;border-radius:8px;font:500 13px/1.4 system-ui;pointer-events:none'
      hint.style.backgroundColor = options.ink ?? '#17181a'
      hint.style.color = options.paper ?? '#fff'
      root.append(hint)
      if (hint.showPopover && root.isConnected) {
        hint.popover = 'manual'
        hint.showPopover()
      }
      hint.textContent = m.waiting + ' · ' + m.cancel
    }
    mark()
    const outside = (e: Event) => {
      if (!root.contains(e.target as Node) || !label(e.target)) cancel()
    }
    doc.addEventListener('pointerdown', outside, { signal, capture: true })
    doc.addEventListener('focusin', outside, { signal })
    win.addEventListener('keydown', keydown, { signal, capture: true })
    win.addEventListener('blur', cancel, { signal })
    win.addEventListener('resize', position, { signal })
    win.addEventListener('scroll', position, { signal, capture: true })
    if (options.input !== 'manual') {
      const picker = gamepadSelection()
      // Seed held buttons and deflected sticks without accepting them.
      let ready = false
      watchGamepads(doc, signal, (pads) => {
        picker.select(pads, false, ready ? press : undefined)
        ready = true
      })
    }
    notify()
  }
  function toggle(el: Label) {
    const id = el.dataset.rebind!
    if (target?.id === id) cancel()
    else begin(id)
  }
  function listen(signal: AbortSignal) {
    root.addEventListener(
      'click',
      (e) => {
        const el = label(e.target)
        if (el) toggle(el)
      },
      { signal },
    )
    root.addEventListener(
      'keydown',
      (e) => {
        const el = label(e.target)
        if (!el || e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        toggle(el)
      },
      { signal },
    )
  }
  function sync(bindings: Source, next: ControlsDescription, config: Options, focus?: Label | null) {
    source = bindings
    options = config
    description = next
    const selected = target
    if (
      selected &&
      (!config.rebind ||
        config.accessibility?.decorative ||
        !next.actions.some((a) => a.id === selected.id && a.label === selected.label))
    )
      cancel()
    if (!config.rebind) return
    if (target) mark()
    if (focus && !focus.isConnected) {
      const replacement = Array.from(root.querySelectorAll<Label>(selector)).find(
        (el) => el.dataset.rebind === focus.dataset.rebind && el.tabIndex === 0,
      )
      replacement?.focus({ preventScroll: true })
    }
  }
  return {
    begin,
    cancel,
    listen,
    press,
    sync,
    current: () => target,
    focus: () => (root.contains(doc.activeElement) ? label(doc.activeElement) : null),
  }
}
