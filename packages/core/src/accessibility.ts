import { bindingView } from './bindings/resolve.js'
import type { Source } from './bindings/controls.js'
import type { Options } from './bindings/options.js'
import { pressure } from './bindings/triggers.js'
const defaults = {
  unavailable: 'unavailable on this device',
  empty: 'No bindings for this device',
  shoulders: 'Shoulder buttons',
  actions: 'actions',
  together: 'together',
  or: 'or',
  pressed: 'pressed',
  released: 'released',
  peak: 'peak',
  moving: 'moving',
  centered: 'centered',
  left: 'left',
  right: 'right',
  up: 'up',
  down: 'down',
  rotate: 'Rotate',
  reset: 'Reset view',
  camera: 'Camera',
  pitch: 'Pitch',
  yaw: 'Yaw',
  try: 'Try',
  simulated: 'Preview',
  ready: 'Waiting for input',
}
const rebindDefaults = {
  rebind: 'Rebind',
  inUse: 'In use',
  waiting: 'Press a key or button',
  cancel: 'Esc to cancel',
}
export function rebindMessages(options: Options) {
  return { ...rebindDefaults, ...options.accessibility?.messages }
}
export type AccessibilityOptions = {
  /** Hide redundant artwork and omit all interactive viewer UI. */
  decorative?: boolean
  /** Supply a short name when equivalent instructions are already available. */
  label?: string
  /** Localized names keyed by physical ID. Use ls.move and rs.move for stick motion. */
  names?: Record<string, string>
  messages?: Partial<typeof defaults & typeof rebindDefaults>
  deviceName?: string
  /** Show a navigable HTML action list in a mounted viewer. */
  text?: boolean
  /** Include action preview buttons and an input readout in the mounted viewer. */
  tester?: boolean
  announcements?: 'off' | 'actions'
  /** Disable only when providing equivalent camera controls in the host. */
  rotationControls?: boolean
}
export type InputDescription = {
  id: string
  name: string
  gesture: 'key' | 'button' | 'move' | 'trigger'
  legend: string
  available: boolean
  pressed?: boolean
  travel?: number
}
export type ActionDescription = {
  id: string
  label: string
  sublabel?: string
  group?: string
  kind: 'input' | 'chord' | 'group' | 'any-of'
  inputs: InputDescription[]
  instruction: string
  available: boolean
}
export type ControlsDescription = {
  device: string
  profile: string
  summary: string
  alt: string
  actions: ActionDescription[]
  unavailable: string
}
type View = ReturnType<typeof bindingView>
export function messages(options: Options) {
  return { ...defaults, ...options.accessibility?.messages }
}
const punctuation: Record<string, string> = {
  '-': 'Minus',
  '=': 'Equals',
  ',': 'Comma',
  '.': 'Period',
  '/': 'Slash',
  ';': 'Semicolon',
  "'": 'Apostrophe',
  '[': 'Left bracket',
  ']': 'Right bracket',
  '\\': 'Backslash',
  '`': 'Backtick',
  '+': 'Plus',
  '&': 'Ampersand',
  '!': 'Exclamation mark',
  '"': 'Quotation mark',
  ':': 'Colon',
  '*': 'Asterisk',
  '^': 'Caret',
  '(': 'Left parenthesis',
  ')': 'Right parenthesis',
  '<': 'Less than',
  '>': 'Greater than',
  _: 'Underscore',
  $: 'Dollar sign',
}
function keyboardName(id: string, legend: string, mac: boolean) {
  const modifier = /^(Shift|Alt|Meta|Control)(Left|Right)$/.exec(id)
  if (modifier)
    return (
      modifier[2] +
      ' ' +
      (modifier[1] === 'Meta'
        ? mac
          ? 'Command'
          : 'Windows'
        : modifier[1] === 'Alt' && mac
          ? 'Option'
          : modifier[1])
    )
  if (id.startsWith('Arrow')) return id.slice(5) + ' arrow'
  if (id.startsWith('Numpad')) return 'Keypad ' + id.slice(6)
  const symbol = legend || id.replace(/^(Key|Digit)(?=.$)/, '')
  const name = Object.hasOwn(punctuation, symbol) ? punctuation[symbol] : symbol
  if (/^Digit\d$/.test(id)) return 'Number row ' + name
  if (
    legend.length === 1 &&
    !/^(Enter|Backspace|Delete|Escape|Tab|CapsLock|Home|End|PageUp|PageDown|Eject|Power)$/.test(id)
  )
    return name
  if (/^Key[A-Z]$/.test(id)) return name
  return id.replace(/([a-z])([A-Z])/g, '$1 $2')
}
function padName(id: string, legend: string, sony: boolean, moving: boolean) {
  const side = id[0] === 'l' ? 'left' : 'right'
  if (id === 'ls' || id === 'rs')
    return (
      (moving ? 'Tilt ' : 'Press ') +
      side +
      ' stick' +
      (!moving && sony ? ' (' + id[0].toUpperCase() + '3)' : '')
    )
  if (/^[lr][bt]$/.test(id)) {
    const trigger = id[1] === 't'
    return (
      (trigger ? 'Squeeze ' : 'Press ') +
      side +
      (trigger ? ' trigger' : ' shoulder button') +
      (legend ? ' (' + legend + ')' : '')
    )
  }
  if (['up', 'down', 'left', 'right'].includes(id)) return 'D-pad ' + id
  if (id === 'start' || id === 'select') {
    const start = id === 'start'
    if (legend === '+' || legend === '−') return start ? 'Plus' : 'Minus'
    return start ? 'Start' : 'Select'
  }
  if (id === 'home') return 'Home'
  if (id === 'capture') return 'Capture'
  if (id === 'c') return 'C button'
  const face: Record<string, string> = { '×': 'Cross', '○': 'Circle', '□': 'Square', '△': 'Triangle' }
  return (Object.hasOwn(face, legend) ? face[legend] : legend || id) + ' button'
}
export function actionName({ group, label, sublabel }: ActionDescription) {
  return (group ? group + ' · ' : '') + label + (sublabel ? ' (' + sublabel + ')' : '')
}

export function describeView(view: View, options: Options): ControlsDescription {
  const { pad, joyCon, definition } = view.device
  const a = options.accessibility,
    m = messages(options)
  const device =
    a?.deviceName || (joyCon ? definition.name.replace(' pair', '') + ' ' + m[joyCon] : definition.name)
  const actions = view.actions.map(({ id, label, kind, parts, stick, sublabel, group }) => {
    const inputs = parts.map((part): InputDescription => {
      const available = typeof part !== 'string'
      const code = available ? part.id : part
      const legend = available ? part.legend : ''
      const trigger = pad && (code === 'lt' || code === 'rt')
      const gesture = !pad ? 'key' : stick ? 'move' : trigger ? 'trigger' : 'button'
      const token = code + (stick ? '.move' : '')
      const override = a?.names?.[token] ?? definition.names?.[token]
      const name =
        typeof override === 'string' && override.trim()
          ? override
          : pad
            ? padName(code, legend, definition.kind === 'gamepad' && definition.style === 'sony', stick)
            : keyboardName(code, legend, definition.kind === 'keyboard' && !!definition.mac)
      const pressed = available && options.pressed?.includes(code)
      const travel = available && trigger ? pressure(code, options.triggers, pressed) : 0
      return {
        id: code,
        legend,
        name,
        gesture,
        available,
        ...(travel ? { travel } : {}),
        ...(pressed || travel ? { pressed: true } : {}),
      }
    })
    const instruction =
      inputs
        .map(
          (i) =>
            i.name +
            (!i.available
              ? ' (' + m.unavailable + ')'
              : i.travel
                ? ' (' + Math.round(i.travel * 100) + '%)'
                : i.pressed
                  ? ' (' + m.pressed + ')'
                  : ''),
        )
        .join(kind === 'any-of' ? ' ' + m.or + ' ' : ', ') + (kind === 'chord' ? ' ' + m.together : '')
    const available = inputs[kind === 'any-of' ? 'some' : 'every']((i) => i.available)
    return {
      id,
      label,
      kind,
      inputs,
      instruction,
      available,
      ...(sublabel && { sublabel }),
      ...(group && { group }),
    }
  })
  const list = actions.map((a) => actionName(a) + ' — ' + a.instruction).join('. ')
  const fallback = view.isolated ? m.shoulders : m.empty
  const summary =
    actions.length > 1 ? device + ', ' + actions.length + ' ' + m.actions : list || fallback
  const alt = actions.length > 1 ? device + '. ' + list : summary
  return { device, profile: definition.id, summary, alt, actions, unavailable: m.unavailable }
}
export function describeControls(controls: Source, options: Options = {}) {
  return describeView(bindingView(controls, options), options)
}
