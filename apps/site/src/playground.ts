import { webExample } from 'keyline-ui/integrate'
import project from './project.ts'
import {
  boards,
  languages,
  pads,
  Controls,
  triggerPresets,
  type Binding,
  type Options,
  type TriggerOptions,
} from 'keyline-ui'

// Only choices that affect a shared example belong here. Selection, dialogs, invalid
// JSON drafts and live hardware readings are local to the editor.
export type Config = {
  bindings: readonly Binding[]
  /** JSON options without a dedicated playground control. Presence selects document editing. */
  extra?: Options
  darkKeycapStyles?: Options['keycapStyles']
  device: string
  mode: NonNullable<Options['mode']>
  action: string
  triggers: TriggerOptions
  labelLayout?: Options['labelLayout']
  direction?: Options['direction']
  rotation?: Options['rotation']
  joyCon?: Options['joyCon']
  rotatable: boolean
  dark: boolean
  labels: boolean
  interactive: boolean
  rebind?: Options['rebind']
  text: boolean
  tester: boolean
  speak: boolean
  contrast?: boolean
  bigger: boolean
  lang: 'js' | 'react'
}

export const initial: Config = {
  bindings: [
    { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
    { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
    { label: 'Reload', key: 'r', gamepad: { button: 'west' } },
    { label: 'Sprint', code: 'ShiftLeft', gamepad: { button: 'rt' } },
  ],
  device: 'macbook',
  mode: 'fitted',
  action: '0',
  triggers: {},
  rotatable: false,
  dark: false,
  labels: true,
  interactive: true,
  text: false,
  tester: false,
  speak: false,
  bigger: false,
  lang: 'js',
}

export function closeup(settings: TriggerOptions): TriggerOptions {
  return {
    ...settings,
    ...triggerPresets.quarter,
    tilt: undefined,
    display: 'only',
    zoom: settings.zoom ?? 2.5,
  }
}

export type Change = (patch: Partial<Config>) => void

// Apply dependent changes together so a single undo restores the previous view.
export function changeConfig(previous: Config, patch: Partial<Config>): Config {
  // A document supplies its own consistent device, mode and camera in one history entry.
  if (Object.hasOwn(patch, 'extra'))
    return { ...initial, ...patch, lang: previous.lang, dark: previous.dark }
  const next = { ...previous, ...patch }
  if (patch.device && patch.device !== previous.device) {
    next.joyCon = undefined
    next.rotation = undefined
  }
  if (patch.mode) {
    if (next.extra && patch.mode !== 'single') next.action = ''
    next.rotation = undefined
    next.rotatable = false
    if (!patch.triggers && next.triggers.display === 'only')
      next.triggers = { travel: next.triggers.travel }
  }
  if (patch.triggers) {
    if (
      (['angle', 'view', 'tilt', 'elevation'] as const).some(
        (k) => previous.triggers[k] !== next.triggers[k],
      )
    )
      next.rotation = undefined
    if (!next.rotatable && next.triggers.display === 'only' && next.mode === 'single')
      next.mode = 'fitted'
  }
  if (patch.rotatable !== undefined) {
    const cap = next.mode === 'single' && Object.hasOwn(boards, next.device)
    next.rotation = patch.rotatable && cap ? { yaw: -22, pitch: -30 } : undefined
  }
  if (patch.tester || patch.speak) next.interactive = true
  if (!next.interactive) next.speak = false
  if (!next.interactive || patch.text === false) next.tester = false
  return next
}

export function format(list: readonly Binding[]) {
  return (
    '[\n' +
    list
      .map(
        (item) =>
          '  {\n' +
          Object.entries(item)
            .map(
              ([key, v]) =>
                '    ' +
                JSON.stringify(key) +
                ': ' +
                JSON.stringify(v).replace(/("(?:[^"\\]|\\.)*")|([:,])/g, (_, str, p) => str ?? p + ' '),
            )
            .join(',\n') +
          '\n  }',
      )
      .join(',\n') +
    '\n]'
  )
}

export function cliExample(controls: readonly Binding[], options: Options) {
  return project.command + " -o controls.svg <<'KEYLINE'\n" + keymapJson(controls, options) + '\nKEYLINE'
}

export function keymapJson(controls: readonly Binding[], options: Options) {
  return JSON.stringify({ controls, options }, null, 2)
}

export function derive(config: Config) {
  const { bindings, device, rotatable, mode, triggers, action, dark, text, tester, speak } = config
  const pad = Object.hasOwn(pads, device)
  const detachable = rotatable && (device === 'joy-con' || device === 'joy-con-2')
  const single = mode === 'single' && (!rotatable || (!pad && device !== 'auto'))
  const shoulders =
    pad && !rotatable && mode !== 'single' && triggers.display === 'only' && triggers.view !== 'front'
  const ids = Object.fromEntries(bindings.map((b, i) => [b.id ?? String(i), b.label]))
  const active = Object.hasOwn(ids, action) ? action : Object.keys(ids)[0]
  const sides = new Set(
    bindings.flatMap(({ gamepad }) => {
      if (!gamepad || !('button' in gamepad)) return []
      switch (gamepad.button) {
        case 'lt':
        case 'lb':
          return ['lt']
        case 'rt':
        case 'rb':
          return ['rt']
        default:
          return []
      }
    }),
  )
  const side = triggers.focus ?? (sides.size === 1 ? [...sides][0] : 'both')
  const options: Options = {
    mode: rotatable && !single ? 'full' : mode,
    labels: config.labels,
    interactive: config.interactive,
    ink: dark ? '#faf9f5' : '#121212',
    paper: dark ? '#121212' : '#faf9f5',
    ...config.extra,
  }
  if (dark && config.darkKeycapStyles) options.keycapStyles = config.darkKeycapStyles
  if (config.rebind) options.rebind = config.rebind
  if (
    config.labelLayout &&
    config.labelLayout !== 'auto' &&
    (config.extra || (!single && mode !== 'list' && !rotatable))
  )
    options.labelLayout = config.labelLayout
  if ((mode === 'list' || config.extra) && config.direction) options.direction = config.direction
  if (single || (config.extra && action && Object.hasOwn(ids, action))) options.action = active
  if (device === 'auto') {
    options.device = 'auto'
    options.layout = 'auto'
    options.controller = 'auto'
    options.language ??= 'auto'
  } else if (pad) {
    options.device = 'gamepad'
    options.controller = device as keyof typeof pads
  } else {
    options.device = 'keyboard'
    options.layout = device as keyof typeof boards
  }
  if (
    (pad || device === 'auto' || config.extra) &&
    Object.values(triggers).some((value) => value !== undefined)
  )
    options.triggers = triggers
  if (rotatable) options.rotatable = true
  if (config.rotation) options.rotation = config.rotation
  if ((detachable || config.extra) && config.joyCon) options.joyCon = config.joyCon
  if (config.contrast !== undefined) options.highContrast = config.contrast
  if (config.bigger) options.labelScale = 1.5
  if (text || tester || speak) {
    options.accessibility = { ...options.accessibility }
    if (text) options.accessibility.text = true
    if (tester) options.accessibility.tester = true
    if (speak) options.accessibility.announcements = 'actions'
  }
  const json = format(bindings)
  const document = keymapJson(bindings, options)
  const { code, install } = webExample(config.lang, { bindings, options }, project)
  return {
    options,
    json,
    document,
    code,
    install,
    pad,
    detachable,
    single,
    shoulders,
    side,
    ids,
    active,
  }
}

export type View = ReturnType<typeof derive>

export function shareLink(config: Config, href: string) {
  const url = new URL(href)
  url.search = ''
  url.hash = 'play=' + encodeURIComponent(JSON.stringify(config))
  return url.href
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function strings(value: unknown) {
  return record(value) && Object.values(value).every((v) => typeof v === 'string')
}
function color(value: unknown) {
  return (
    typeof value === 'string' && /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|^[a-z]+$/i.test(value)
  )
}

// Validate every entry, including keys that will become visible after a device change.
function validateExtra(options: Options) {
  if (!record(options)) throw Error('Expected an options object.')
  for (const [name, value] of Object.entries(options)) {
    switch (name) {
      case 'keycaps':
      case 'keycapStyles':
        if (!record(value)) throw Error('Expected a map for ' + name)
        for (const [id, entry] of Object.entries(value)) {
          if (!record(entry)) throw Error('Expected an object for ' + id)
          for (const [field, v] of Object.entries(entry)) {
            if (name === 'keycaps' && field === 'caption' && typeof v === 'string') continue
            if (name === 'keycaps' && field === 'style' && typeof v === 'string') {
              if (!options.keycapStyles || !Object.hasOwn(options.keycapStyles, v))
                throw Error('Unknown keycap style ' + v + ' for ' + id)
              continue
            }
            if (!['fill', 'stroke', 'legendColor', 'captionColor'].includes(field) || !color(v))
              throw Error('Invalid ' + name + '.' + id + '.' + field)
          }
        }
        continue
      case 'ink':
      case 'paper':
        if (color(value)) continue
        break
      case 'language':
        if (value === 'auto' || (typeof value === 'string' && Object.hasOwn(languages, value))) continue
        break
      case 'legends':
        if (strings(value)) continue
        break
      case 'pressed':
        if (Array.isArray(value) && value.every((id) => typeof id === 'string')) continue
        break
      case 'input':
        if (value === 'automatic' || value === 'manual') continue
        break
      case 'opaque':
      case 'fade':
        if (typeof value === 'boolean') continue
        break
      case 'strokeWidth':
      case 'labelScale':
        if (Number.isFinite(value)) continue
        break
      case 'accessibility':
        if (
          record(value) &&
          Object.entries(value).every(([k, v]) => {
            if (['names', 'messages'].includes(k)) return strings(v)
            if (['label', 'deviceName'].includes(k)) return typeof v === 'string'
            return ['decorative', 'rotationControls'].includes(k) && typeof v === 'boolean'
          })
        )
          continue
    }
    throw Error('Invalid or unsupported option ' + name)
  }
}

/** Accept both CLI documents and the original editable binding array. */
export function readKeymap(source: string): Partial<Config> {
  const data = JSON.parse(source.replace(/^\uFEFF/, ''))
  if (Array.isArray(data)) return { bindings: new Controls(data).bindings }
  if (!record(data) || !Array.isArray(data.controls))
    throw Error('Expected a bindings array or a document with controls and options.')
  if (Object.keys(data).some((k) => !['$schema', 'controls', 'options'].includes(k)))
    throw Error('Only controls, options and $schema belong at the top level.')
  if (data.options !== undefined && !record(data.options)) throw Error('Expected an options object.')
  const {
    device,
    layout,
    controller,
    mode,
    action,
    triggers,
    rebind,
    labels,
    interactive,
    highContrast,
    labelLayout,
    direction,
    rotatable,
    rotation,
    joyCon,
    accessibility,
    ...extra
  }: Options = data.options ?? {}
  if (device !== undefined && !['keyboard', 'gamepad', 'auto'].includes(device))
    throw Error('Unknown device ' + device)
  const profile =
    device === 'auto' ? 'auto' : device === 'gamepad' ? (controller ?? 'standard') : (layout ?? 'ansi')
  if (profile !== 'auto' && !Object.hasOwn(device === 'gamepad' ? pads : boards, profile))
    throw Error('Unknown device profile ' + profile)
  if (accessibility !== undefined && !record(accessibility))
    throw Error('Invalid accessibility options.')
  const { text, tester, announcements, ...other } = accessibility ?? {}
  if (announcements !== undefined && !['off', 'actions'].includes(announcements))
    throw Error('Invalid announcements setting.')
  const bindings = new Controls(data.controls).bindings
  const extraOptions: Options = Object.keys(other).length ? { ...extra, accessibility: other } : extra
  const bigger = extraOptions.labelScale === 1.5
  if (bigger) delete extraOptions.labelScale
  const config: Config = {
    ...initial,
    bindings,
    extra: extraOptions,
    bigger,
    device: profile,
    mode: mode ?? initial.mode,
    action: action ?? '',
    triggers: triggers ?? {},
    labels: labels ?? true,
    interactive: interactive ?? initial.interactive,
    contrast: highContrast,
    rotatable: rotatable ?? false,
    rotation,
    joyCon,
    labelLayout,
    direction,
    rebind,
    text: text ?? false,
    tester: tester ?? false,
    speak: announcements === 'actions',
  }
  if (!checked(config)) throw Error('Invalid keymap options.')
  if (action !== undefined && !bindings.some((b, i) => (b.id ?? String(i)) === action))
    throw Error('Unknown action ' + action)
  return config
}

function validTriggers(t: TriggerOptions) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return false
  if (t.view !== undefined && !Object.values(triggerPresets).some((p) => p.view === t.view)) return false
  if (t.display !== undefined && !['both', 'bound', 'only'].includes(t.display)) return false
  if (t.placement !== undefined && !['above', 'below'].includes(t.placement)) return false
  if (t.focus !== undefined && !['lt', 'rt', 'both'].includes(t.focus)) return false
  if (t.travel !== undefined && (!t.travel || typeof t.travel !== 'object' || Array.isArray(t.travel)))
    return false
  return [t.angle, t.elevation, t.tilt, t.zoom, t.fade, t.travel?.lt, t.travel?.rt].every(
    (v) => v === undefined || Number.isFinite(v),
  )
}

export function fromLink(hash: string): Config | undefined {
  if (!hash.startsWith('#play=')) return
  try {
    const config: Config = JSON.parse(decodeURIComponent(hash.slice(6)))
    return checked(config)
  } catch {
    return
  }
}

function checked(config: Config) {
  if (
    !config ||
    typeof config.device !== 'string' ||
    !(
      config.device === 'auto' ||
      Object.hasOwn(boards, config.device) ||
      Object.hasOwn(pads, config.device)
    )
  )
    return
  if (
    !['full', 'single', 'fitted', 'list'].includes(config.mode) ||
    (config.labelLayout !== undefined && !['auto', 'spatial', 'columns'].includes(config.labelLayout)) ||
    (config.direction !== undefined && !['ltr', 'rtl'].includes(config.direction)) ||
    !['js', 'react'].includes(config.lang) ||
    typeof config.action !== 'string'
  )
    return
  for (const key of Object.keys(initial) as (keyof Config)[]) {
    if (typeof initial[key] === 'boolean' && typeof config[key] !== 'boolean') return
  }
  const { rebind } = config
  if (
    rebind !== undefined &&
    typeof rebind !== 'boolean' &&
    (!rebind ||
      typeof rebind !== 'object' ||
      Array.isArray(rebind) ||
      Object.keys(rebind).some((k) => k !== 'conflict' && k !== 'hint') ||
      (rebind.hint !== undefined && typeof rebind.hint !== 'boolean') ||
      (rebind.conflict !== undefined && !['allow', 'block', 'replace'].includes(rebind.conflict)))
  )
    return
  if (config.contrast !== undefined && typeof config.contrast !== 'boolean') return
  if (config.joyCon !== undefined && !['left', 'right'].includes(config.joyCon)) return
  if (
    config.rotation !== undefined &&
    (!Number.isFinite(config.rotation?.yaw) || !Number.isFinite(config.rotation?.pitch))
  )
    return
  if (!validTriggers(config.triggers)) return
  if (config.extra !== undefined) validateExtra(config.extra)
  if (config.darkKeycapStyles !== undefined)
    validateExtra({ ...config.extra, keycapStyles: config.darkKeycapStyles })
  new Controls(config.bindings)
  return config
}

export function history(current = initial) {
  return { past: [] as Config[], current, future: [] as Config[] }
}
export function step(state: ReturnType<typeof history>, edit: Partial<Config> | 'undo' | 'redo') {
  const { past, current, future } = state
  if (edit === 'undo')
    return past.length ? { past: past.slice(1), current: past[0], future: [current, ...future] } : state
  if (edit === 'redo')
    return future.length
      ? { past: [current, ...past], current: future[0], future: future.slice(1) }
      : state
  const next = changeConfig(current, edit)
  if ((Object.keys(next) as (keyof Config)[]).every((key) => current[key] === next[key])) return state
  return { past: [current, ...past.slice(0, 49)], current: next, future: [] }
}
