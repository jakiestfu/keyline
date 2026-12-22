import { resolveBindings } from '../bindings/resolve.js'
import { Controls, type Source } from '../bindings/controls.js'
import type { Options } from '../bindings/options.js'
import type { InputState } from './input.js'

export function reserved(e: KeyboardEvent) {
  const target = e.target as Element | null
  if (
    e.repeat ||
    e.isComposing ||
    target?.closest?.(
      'textarea,input,select,[contenteditable=true],[role=textbox],[role=dialog],[data-camera]',
    )
  )
    return true
  return (
    target?.closest?.('[data-instructions],[data-rebind]') &&
    /^(Tab|Enter| |ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|PageUp|PageDown|Escape)$/.test(e.key)
  )
}

type Pair = { ids: string[]; chord: boolean }

/** Keyboard events target either physical keys or the matching buttons on a fixed gamepad. */
export function keyboardInput(input: InputState, useKeyboard: () => void) {
  const held = new Set<string>()
  const pairs = new Map<string, Pair[]>()
  let fixedPad = false
  let interactive = false

  function sync() {
    for (const [id, bindings] of pairs) {
      const active = bindings.some(({ ids, chord }) =>
        chord ? ids.every((key) => held.has(key)) : ids.some((key) => held.has(key)),
      )
      input.press(id, active ? 1 : 0, 'keyboard')
    }
  }
  function bind(source: Source, options: Options) {
    fixedPad = options.device === 'gamepad'
    interactive = !!options.interactive
    if (!fixedPad || !interactive) {
      pairs.clear()
      return
    }
    const previous = new Set(pairs.keys())
    pairs.clear()
    const controls = source instanceof Controls ? source : new Controls(source)
    const items = controls.bindings
    const bindings = new Map(items.map((binding, i) => [binding.id ?? String(i), binding.gamepad]))
    const { groups } = resolveBindings(controls, {
      ...options,
      device: 'keyboard',
      action: undefined,
      mode: 'full',
    })
    for (const group of groups) {
      const pad = bindings.get(group.id)
      if (!pad?.button || !group.keys.length) continue
      const chord = group.kind === 'chord'
      if (chord && group.missing.length) continue
      const entries = pairs.get(pad.button) ?? []
      entries.push({ ids: group.keys.map((k) => k.id), chord })
      pairs.set(pad.button, entries)
    }
    if (!pairs.size) held.clear()
    for (const id of previous) if (!pairs.has(id)) input.release(id, 'keyboard')
    if (held.size) sync()
  }
  function handle(e: KeyboardEvent) {
    const down = e.type === 'keydown'
    // Always process keyup, even if focus moved into a text field or the tester.
    if (down && reserved(e)) return
    if (fixedPad) {
      if (!pairs.size) return
      if (down) held.add(e.code)
      else held.delete(e.code)
      sync()
    } else if (down) {
      useKeyboard()
      if (interactive) input.press(e.code, 1, 'keyboard')
    } else input.release(e.code, 'keyboard')
    if (!down && e.key === 'Meta') {
      held.clear()
      input.clear('keyboard')
    }
  }
  return { bind, handle, clear: () => held.clear() }
}
