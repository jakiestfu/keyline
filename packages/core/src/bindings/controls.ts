import { isButton, type Button } from '../devices/buttons.js'

type OneField<T> = {
  [K in keyof T]: Readonly<Pick<T, K> & Partial<Record<Exclude<keyof T, K>, never>>>
}[keyof T]

export type GamepadInput = OneField<{ button: Button; stick: 'left' | 'right' }>
type Key = OneField<{ key: string; code: string }>
type KeyboardFields = {
  key: string
  code: string
  keys: readonly string[]
  codes: readonly string[]
  chord: readonly string[]
  anyOf: readonly Key[]
}

export type Binding = {
  readonly id?: string
  readonly label: string
  /** Secondary instruction, such as "Hold to dash". */
  readonly sublabel?: string
  /** Actions with the same heading share a callout in a diagram. */
  readonly group?: string
} & (
  | (OneField<KeyboardFields> & { readonly gamepad?: GamepadInput })
  | ({ readonly gamepad: GamepadInput } & Partial<Record<keyof KeyboardFields, never>>)
)
export type Source = Controls | readonly Binding[]

const fields = ['key', 'code', 'keys', 'codes', 'chord', 'anyOf'] as const
const valid = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
function validKey(v: unknown): v is Key {
  if (!v || typeof v !== 'object') return false
  return (
    ('key' in v && valid(v.key) && !('code' in v)) || ('code' in v && valid(v.code) && !('key' in v))
  )
}

// Keep the caller's order for the editor and own every mutable binding field.
// Do not freeze anything owned by the caller.
function snapshot(b: Binding, index: number, ids: Set<string>): Binding {
  if (!b || typeof b !== 'object' || Array.isArray(b) || !valid(b.label))
    throw Error('Binding ' + (index + 1) + ' needs a label.')
  if (b.id !== undefined && !valid(b.id)) throw Error('Invalid action ID.')
  if (b.sublabel !== undefined && !valid(b.sublabel)) throw Error('Invalid sublabel for ' + b.label)
  if (b.group !== undefined && !valid(b.group)) throw Error('Invalid group for ' + b.label)
  const id = b.id ?? String(index)
  if (ids.has(id)) throw Error('Duplicate ID ' + id)
  ids.add(id)
  const copy: Record<string, unknown> = { ...b }
  const present = fields.filter((k) => Object.hasOwn(copy, k))
  if (present.length > 1) throw Error('Use one keyboard binding per action.')
  const field = present[0]
  if (!field && !b.gamepad) throw Error(b.label + ' needs keys or a gamepad input.')
  if (field) {
    const value = copy[field]
    const invalid = () => Error('Invalid ' + field + ' for ' + b.label)
    if (field === 'key' || field === 'code') {
      if (!valid(value)) throw invalid()
    } else {
      if (!Array.isArray(value) || !value.length) throw invalid()
      copy[field] = Object.freeze(
        Array.from(value, (item: unknown) => {
          if (field === 'anyOf' && validKey(item)) return Object.freeze({ ...item })
          if (field !== 'anyOf' && valid(item)) return item
          throw invalid()
        }),
      )
    }
  }
  const g = b.gamepad
  if (g !== undefined) {
    if (
      !g ||
      typeof g !== 'object' ||
      Array.isArray(g) ||
      !(
        ('button' in g && isButton(g.button) && !('stick' in g)) ||
        ('stick' in g && (g.stick === 'left' || g.stick === 'right') && !('button' in g))
      )
    )
      throw Error('Unknown gamepad input for ' + b.label)
    copy.gamepad = Object.freeze({ ...g })
  }
  return Object.freeze(copy) as Binding
}

export class Controls {
  readonly bindings: readonly Binding[]
  constructor(input: readonly Binding[]) {
    if (!Array.isArray(input) || !input.length) throw Error('Add at least one binding.')
    const ids = new Set<string>()
    this.bindings = Object.freeze(Array.from(input, (b, i) => snapshot(b, i, ids)))
    Object.freeze(this)
  }
}
