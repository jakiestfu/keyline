import {
  boards,
  keyboard,
  keyName,
  languages,
  type Board,
  type Legends,
  type KeyShape,
} from './boards.js'
import { buttons, extraButtons, gamepad, pads, type Pad, type Button } from './pads.js'
import type { TriggerOptions } from './shoulders.js'
export type Binding = {
  id?: string
  label: string
  gamepad?: { button: Button } | { stick: 'left' | 'right' }
} & (
  | { key: string }
  | { keys: string[] }
  | { code: string }
  | { codes: string[] }
  | { chord: string[] }
  | { anyOf: ({ key: string } | { code: string })[] }
  | { gamepad: { button: Button } | { stick: 'left' | 'right' } }
)
export type Rotation = { yaw: number; pitch: number }
export type Options = {
  /** Drag the whole device in 3D. Double-click to restore the initial pose. */
  rotatable?: boolean
  /** Camera offsets in degrees. Also works for static SVGs rendered in Node. */
  rotation?: Rotation
  /** Fitted by default. Show the full device or a single action explicitly. */
  mode?: 'full' | 'fitted' | 'single'
  action?: string
  device?: 'keyboard' | 'gamepad' | 'auto'
  layout?: Board | 'auto'
  triggers?: TriggerOptions
  controller?: Pad | 'auto'
  /** Render one Joy-Con or Joy-Con 2 about its own center. Omit for the pair. */
  joyCon?: 'left' | 'right'
  language?: keyof typeof languages | 'auto'
  legends?: Legends
  labels?: boolean
  interactive?: boolean
  opaque?: boolean
  pressed?: readonly string[]
  ink?: string
  paper?: string
}
const props = ['key', 'keys', 'code', 'codes', 'chord', 'anyOf']
const valid = (s: unknown): s is string => typeof s === 'string' && !!s.trim()
function fields(binding: Binding) {
  const list = props.filter((k) => Object.hasOwnProperty.call(binding, k))
  if (list.length > 1) throw Error('Use one keyboard binding per action.')
  return list[0]
}
export class Controls {
  readonly bindings: readonly Binding[]
  constructor(input: readonly Binding[]) {
    if (!Array.isArray(input) || !input.length) throw Error('Add at least one binding.')
    const ids = new Set<string>()
    for (const [i, b] of input.entries()) {
      if (!b || typeof b !== 'object' || Array.isArray(b) || !valid(b.label))
        throw Error('Binding ' + (i + 1) + ' needs a label.')
      const field = fields(b)
      if (!field && !b.gamepad) throw Error(b.label + ' needs keys or a gamepad input.')
      if (b.id !== undefined && !valid(b.id)) throw Error('Invalid action ID.')
      const id = b.id ?? String(i)
      if (ids.has(id)) throw Error('Duplicate ID ' + id)
      ids.add(id)
      if (field) {
        const v = b[field]
        if (
          !(field === 'key' || field === 'code'
            ? valid(v)
            : Array.isArray(v) &&
              v.length &&
              v.every((k: any) =>
                field === 'anyOf'
                  ? k &&
                    ((valid(k.key) && k.code === undefined) || (valid(k.code) && k.key === undefined))
                  : valid(k),
              ))
        )
          throw Error('Invalid ' + field + ' for ' + b.label)
      }
      const g = b.gamepad
      if (
        g !== undefined &&
        (!g ||
          typeof g !== 'object' ||
          !(
            ((buttons.includes(g.button) || extraButtons.includes(g.button)) && g.stick === undefined) ||
            (['left', 'right'].includes(g.stick) && g.button === undefined)
          ))
      )
        throw Error('Unknown gamepad input for ' + b.label)
    }
    this.bindings = input
  }
}
export type Source = Controls | readonly Binding[]
export type Group = {
  label: string
  keys: KeyShape[]
  missing: string[]
  join: string
  parts: (KeyShape | string)[]
}
export function resolve(input: Source, options: Options) {
  const items = input instanceof Controls ? input.bindings : new Controls(input).bindings
  const pad = options.device === 'gamepad'
  const board = options.layout && options.layout !== 'auto' ? options.layout : 'ansi'
  const profile = options.controller && options.controller !== 'auto' ? options.controller : 'standard'
  if (
    !Object.prototype.hasOwnProperty.call(boards, board) ||
    !Object.prototype.hasOwnProperty.call(pads, profile)
  )
    throw Error('Unknown device profile.')
  const geo = pad ? gamepad(profile) : keyboard(board)
  const joyCon = pad && (profile === 'joycon2' || profile === 'joycon') ? options.joyCon : undefined
  const legends: Legends = {
    ...languages[options.language === 'auto' ? 'us' : (options.language ?? 'us')],
    ...options.legends,
  }
  const keys = geo.keys.map((k) =>
    !pad && typeof legends[k.id] === 'string' ? { ...k, legend: legends[k.id] } : k,
  )
  const byCode = new Map(keys.map((k) => [k.id, k]))
  const groups: Group[] = []
  const single = options.mode === 'single'
  if (single && items.length > 1 && options.action == null)
    throw Error('Choose an action for single mode.')
  items.forEach((b, i) => {
    if (options.action != null && (b.id ?? String(i)) !== options.action) return
    const g = b.gamepad
    const field = fields(b)
    const values = field ? (b as any)[field] : null
    const parts: (KeyShape | string)[] = []
    const add = (raw: string, character: boolean) => {
      const id = (
        {
          shift: 'ShiftLeft',
          alt: 'AltLeft',
          option: 'AltLeft',
          ctrl: 'ControlLeft',
          control: 'ControlLeft',
          cmd: 'MetaLeft',
          meta: 'MetaLeft',
          esc: 'Escape',
          space: 'Space',
        } as Legends
      )[raw.toLowerCase()]
      const key =
        character && raw.length === 1
          ? keys.find((k) => !k.id.startsWith('Numpad') && k.legend.toLowerCase() === raw.toLowerCase())
          : (byCode.get(raw) ??
            byCode.get(id) ??
            keys.find((k) => k.id.toLowerCase() === raw.toLowerCase()))
      parts.push(key ?? raw)
    }
    if (pad && g) add('button' in g ? g.button : g.stick === 'left' ? 'ls' : 'rs', false)
    else if (!pad && field) {
      for (const v of Array.isArray(values) ? values : [values]) {
        if (typeof v === 'string') add(v, field === 'key' || field === 'keys')
        else add(v.key ?? v.code, !!v.key)
      }
    } else return
    if (
      joyCon &&
      !parts.some((k) => typeof k !== 'string' && k.x + k.w / 2 < geo.width / 2 === (joyCon === 'left'))
    )
      return
    groups.push({
      label: b.label,
      keys: parts.filter((p): p is KeyShape => typeof p !== 'string'),
      missing: parts.filter((p): p is string => typeof p === 'string'),
      parts,
      join: field === 'chord' ? ' + ' : field === 'anyOf' ? ' or ' : ' ',
    })
  })
  if (options.action != null && !items.some((b, i) => (b.id ?? String(i)) === options.action))
    throw Error('Unknown action ' + options.action)
  return { ...geo, keys, groups, pad, profile, joyCon }
}
