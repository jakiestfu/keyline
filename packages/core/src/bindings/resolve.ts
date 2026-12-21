import { Controls, type Source, type Binding } from './controls.js'
import type { Options } from './options.js'
import { gamepads, layouts, controllerProfile, boardProfile } from '../devices/catalog.js'
import { gamepadInputs, leftSide } from '../devices/gamepads/inputs.js'
import { keyboardInputs, languages } from '../devices/keyboards/keys.js'

type Input = { readonly id: string; readonly legend: string }
export type ResolvedGroup<T extends Input = Input> = {
  id: string
  label: string
  sublabel?: string
  group?: string
  kind: 'input' | 'chord' | 'group' | 'anyOf'
  stick: boolean
  keys: T[]
  missing: string[]
  join: string
  parts: (T | string)[]
}
const aliases: Record<string, string> = {
  shift: 'ShiftLeft',
  alt: 'AltLeft',
  option: 'AltLeft',
  ctrl: 'ControlLeft',
  control: 'ControlLeft',
  cmd: 'MetaLeft',
  meta: 'MetaLeft',
  esc: 'Escape',
  space: 'Space',
}
export function selectDevice(options: Options) {
  const pad = options.device === 'gamepad'
  const board = boardProfile(options.layout && options.layout !== 'auto' ? options.layout : 'ansi')
  const profile = controllerProfile(
    options.controller && options.controller !== 'auto' ? options.controller : 'standard',
  )
  const definition = pad ? gamepads[profile] : layouts[board]
  const joyCon = pad && gamepads[profile].detachable ? options.joyCon : undefined
  return { pad, board, profile, definition, joyCon }
}
type Device = ReturnType<typeof selectDevice>
function keyboardParts(b: Binding, add: (code: string, character?: boolean) => void) {
  if (b.key) add(b.key, true)
  else if (b.code) add(b.code)
  else if (b.anyOf) {
    for (const k of b.anyOf) k.key !== undefined ? add(k.key, true) : add(k.code)
  } else if (b.keys) for (const key of b.keys) add(key, true)
  else if (b.codes) for (const code of b.codes) add(code)
  else if (b.chord) for (const code of b.chord) add(code)
}

// Resolve against plain input records. A renderer can supply richer records
// without introducing a geometry dependency or building a second lookup.
export function resolveAgainst<T extends Input>(
  input: Source,
  options: Options,
  device: Device,
  records: T[],
) {
  const items = input instanceof Controls ? input.bindings : new Controls(input).bindings
  const { pad, joyCon } = device
  const remap =
    !pad &&
    (options.legends || (options.language && options.language !== 'auto' && options.language !== 'us'))
  let keys = records
  if (remap) {
    const legends: Record<string, string> = {
      ...languages[options.language === 'auto' ? 'us' : (options.language ?? 'us')],
      ...options.legends,
    }
    keys = records.map((k) => (typeof legends[k.id] === 'string' ? { ...k, legend: legends[k.id] } : k))
  }
  const byCode = new Map(keys.map((k) => [k.id, k]))
  const groups: ResolvedGroup<T>[] = []
  if (options.mode === 'single' && items.length > 1 && options.action == null)
    throw Error('Choose an action for single mode.')
  let found = false
  items.forEach((b, i) => {
    const id = b.id ?? String(i)
    if (options.action != null && id !== options.action) return
    found = true
    const g = b.gamepad
    const parts: (T | string)[] = []
    function add(raw: string, character = false) {
      const lower = raw.toLowerCase()
      const key =
        character && raw.length === 1
          ? keys.find((k) => !k.id.startsWith('Numpad') && k.legend.toLowerCase() === lower)
          : (byCode.get(raw) ??
            byCode.get(aliases[lower]) ??
            keys.find((k) => k.id.toLowerCase() === lower))
      parts.push(key ?? raw)
    }
    if (pad && g) add(g.button ?? (g.stick === 'left' ? 'ls' : 'rs'))
    else if (!pad) keyboardParts(b, add)
    if (!parts.length) return
    const present = parts.filter((k): k is T => typeof k !== 'string')
    if (joyCon && !present.some((k) => leftSide.has(k.id) === (joyCon === 'left'))) return
    const kind = pad
      ? 'input'
      : 'chord' in b
        ? 'chord'
        : 'anyOf' in b
          ? 'anyOf'
          : parts.length > 1
            ? 'group'
            : 'input'
    groups.push({
      id,
      label: b.label,
      ...(b.sublabel && { sublabel: b.sublabel }),
      ...(b.group && { group: b.group }),
      kind,
      stick: !!(pad && g && 'stick' in g),
      keys: present,
      missing: parts.filter((k): k is string => typeof k === 'string'),
      parts,
      join: kind === 'chord' ? ' + ' : kind === 'anyOf' ? ' or ' : ' ',
    })
  })
  if (!found && options.action != null) throw Error('Unknown action ' + options.action)
  return { ...device, keys, groups }
}
const inventory = new WeakMap<object, Input[]>()
function resolveInputs(input: Source, options: Options) {
  const device = selectDevice(options)
  const d = device.definition
  let keys = inventory.get(d)
  if (!keys) {
    keys = d.kind === 'gamepad' ? gamepadInputs(d) : keyboardInputs(d)
    for (const key of keys) Object.freeze(key)
    Object.freeze(keys)
    inventory.set(d, keys)
  }
  return resolveAgainst(input, options, device, keys)
}

/** Resolve a device's complete input inventory and bindings without loading geometry. */
export function resolveBindings(input: Source, options: Options = {}) {
  const { definition, keys, groups, joyCon } = resolveInputs(input, options)
  return {
    device: definition.kind,
    profile: definition.id,
    definition,
    keys: keys as readonly Input[],
    groups,
    joyCon,
  }
}

export function selectView<T extends Input, D extends Device & { groups: ResolvedGroup<T>[] }>(
  device: D,
  options: Options,
) {
  const groups: ResolvedGroup<T>[] = device.groups
  const pad = device.pad
  const mode = options.mode ?? 'fitted'
  const single = mode === 'single'
  const rotating =
    mode !== 'list' && !!(options.rotatable || options.rotation || (!single && device.joyCon))
  const selected = groups.flatMap((g) => g.keys)
  const settings = options.triggers ?? {}
  const isShoulder = (k: T) => /^[lr][bt]$/.test(k.id)
  const shoulders = (['lt', 'rt'] as const).filter((id) => {
    const used = selected.some((k) => k.id === id || k.id === id[0] + 'b')
    if (mode === 'list' || rotating || !pad || settings.view === 'front') return false
    if (single) return used && !!(settings.view || settings.display)
    if (settings.display === 'bound') return used
    if (settings.display === 'both') return true
    if (settings.focus) return settings.focus === 'both' || settings.focus === id
    if (settings.display === 'only') return used || !selected.some(isShoulder)
    return used && mode === 'fitted' && selected.every(isShoulder)
  })
  const detailIds = new Set<string>(shoulders.flatMap((id) => [id, id[0] + 'b']))
  const isolated =
    shoulders.length > 0 &&
    (single ||
      settings.display === 'only' ||
      (mode === 'fitted' && selected.length > 0 && selected.every((k) => detailIds.has(k.id))))

  const actions = isolated ? groups.filter((g) => g.keys.some((k) => detailIds.has(k.id))) : groups
  return { device, rotating, mode, single, selected, settings, shoulders, detailIds, isolated, actions }
}

export function bindingView(input: Source, options: Options) {
  return selectView(resolveInputs(input, options), options)
}
