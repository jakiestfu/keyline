// A stick's click (value) is independent of its displacement (x, y).
export type InputReading = Readonly<{ id: string; value: number; x: number; y: number }>
export type InputSource = 'keyboard' | 'pointer' | 'manual' | 'gamepad'
export type InputState = ReturnType<typeof createInputState>

function clamp(value: number, min: number) {
  return Number.isFinite(value) ? Math.max(min, Math.min(1, value)) : 0
}

/** Combine input sources without losing the physical reading beneath an override. */
export function createInputState(
  onChange?: (reading: InputReading, previous: InputReading | undefined, source: InputSource) => void,
) {
  const held = new Map<string, InputReading>()
  const sources = {
    keyboard: new Map<string, InputReading>(),
    pointer: new Map<string, InputReading>(),
    manual: new Map<string, InputReading>(),
    gamepad: new Map<string, InputReading>(),
  }
  const priority = Object.values(sources)

  function publish(id: string, source: InputSource) {
    let value = 0,
      x = 0,
      y = 0
    for (const inputs of priority) {
      const state = inputs.get(id)
      if (!state) continue
      if (!value) value = state.value
      if (!x && !y) {
        x = state.x
        y = state.y
      }
    }
    const previous = held.get(id)
    if (previous && previous.value === value && previous.x === x && previous.y === y) return
    const next = Object.freeze({ id, value, x, y })
    if (value || x || y) held.set(id, next)
    else held.delete(id)
    onChange?.(next, previous, source)
  }

  function set(id: string, source: InputSource, value: number, x: number, y: number) {
    const inputs = sources[source]
    const before = inputs.get(id)
    // Idle or unchanged hardware samples take no allocations and emit no events.
    if (value || x || y) {
      if (before && before.value === value && before.x === x && before.y === y) return
      inputs.set(id, { id, value, x, y })
    } else if (!inputs.delete(id)) return
    publish(id, source)
  }

  function press(id: string, value = 1, source: InputSource = 'manual') {
    const axes = sources[source].get(id)
    set(id, source, clamp(value, 0), axes?.x ?? 0, axes?.y ?? 0)
  }
  function release(id: string, source: InputSource = 'manual') {
    press(id, 0, source)
  }
  function move(id: 'ls' | 'rs', x: number, y: number, source: InputSource = 'manual') {
    set(id, source, sources[source].get(id)?.value ?? 0, clamp(x, -1), clamp(y, -1))
  }
  function clear(source?: InputSource) {
    if (source) {
      const inputs = sources[source]
      for (const id of [...inputs.keys()]) {
        inputs.delete(id)
        publish(id, source)
      }
    } else {
      // Release each control once, even if several sources were holding it.
      const origins = Object.keys(sources) as InputSource[]
      for (const id of [...held.keys()]) {
        const source = origins.find((name) => sources[name].has(id))
        if (!source) continue
        for (const inputs of priority) inputs.delete(id)
        publish(id, source)
      }
    }
  }
  return {
    held: held as ReadonlyMap<string, InputReading>,
    get: (id: string) => held.get(id),
    press,
    release,
    move,
    clear,
  }
}
