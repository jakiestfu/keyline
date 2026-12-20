import {
  Controls,
  describeControls,
  renderSvg,
  resolveBindings,
  type Binding,
  type Options,
  type Button,
} from '@keyline/core'
import { detectionRules } from '@keyline/core/detection'
import { jobsFor, nativeActionId, profileOptions } from '@keyline/integrate'
import { layout, rasterize, type Sheet } from './atlas.js'

export type PackConfig = {
  controls: readonly Binding[]
  profiles: string[]
  options?: Options
  mode?: 'prompt' | 'diagram' | 'both'
  actions?: string[]
  scale?: 1 | 2 | 3
  /** Additional physical controls for remapping without a rebuild. */
  include?: string[]
}
type Entry = {
  id: string
  label: string
  inputs: string[]
  kind: string
  alt: string
  idle: number
  pressed: number
}
type Profile = {
  id: string
  keyboard: boolean
  diagram: number
  alt: string
  bindings: Omit<Entry, 'idle' | 'pressed'>[]
  actions: Entry[]
  glyphs: Entry[]
}
export type Engine = 'godot' | 'unity'
export const destinations = {
  godot: 'addons/keyline/',
  unity: 'Packages/com.keyline.controls/Runtime/Resources/Keyline/',
} as const

export function preparePack(config: PackConfig) {
  const { options = {}, mode = 'both', actions, scale = 2, include = [] } = config
  if (
    !Array.isArray(config.profiles) ||
    !config.profiles.length ||
    ![1, 2, 3].includes(scale) ||
    !['both', 'diagram', 'prompt'].includes(mode)
  )
    throw Error('Invalid profiles, scale or mode')
  const controls = new Controls(config.controls).bindings.map((b) => ({
    ...b,
    id: b.id ?? nativeActionId(b.label),
  }))
  const byId = new Map(controls.map((b) => [b.id, b]))
  if (byId.size !== controls.length) throw Error('Give duplicate actions unique IDs')
  if (actions && (!Array.isArray(actions) || actions.some((id) => !byId.has(id))))
    throw Error('Unknown action in pack')
  if (!Array.isArray(include) || include.some((id) => typeof id !== 'string'))
    throw Error('Expected a list of spare input IDs')
  const profiles: Profile[] = []
  const sources: string[] = []
  function frame(svg: string) {
    return sources.push(svg) - 1
  }
  for (const id of new Set(config.profiles)) {
    const opts: Options = {
      ...options,
      ...profileOptions(id),
      pressed: [],
      action: undefined,
      interactive: false,
      rotatable: false,
    }
    if (id !== options.controller) delete opts.joyCon
    if (opts.triggers) opts.triggers = { ...opts.triggers, travel: undefined }
    const setup = { bindings: controls, options: opts, profiles: [id], actions }
    const keyboard = opts.device === 'keyboard'
    const profile: Profile = {
      id,
      keyboard,
      diagram: -1,
      alt: '',
      bindings: [],
      actions: [],
      glyphs: [],
    }
    if (mode !== 'prompt') {
      const job = jobsFor(setup, false)[0]
      if (job) {
        profile.diagram = frame(renderSvg(controls, job.options))
        const description = describeControls(controls, job.options)
        profile.alt = description.alt
        profile.bindings = description.actions.map((d) => ({
          id: d.id,
          inputs: d.inputs.filter((i) => i.available).map((i) => i.id),
          kind: d.kind,
          label: d.label,
          alt: d.instruction,
        }))
      }
    }
    if (mode !== 'diagram') {
      const cache = new Map<string, Pick<Entry, 'idle' | 'pressed'>>()
      const wanted = new Set(include)
      function add(binding: Binding, key: string, glyph: boolean) {
        const view: Options = {
          ...opts,
          mode: 'single',
          labels: false,
          accessibility: { ...opts.accessibility, label: undefined },
        }
        const desc = describeControls([binding], view).actions[0]
        if (!desc) return
        const inputs = desc.inputs.filter((input) => input.available).map((input) => input.id)
        if (!inputs.length) return
        const signature = JSON.stringify([desc.kind, inputs, desc.inputs[0].gesture])
        let pair = cache.get(signature)
        if (!pair) {
          pair = {
            idle: frame(renderSvg([binding], view)),
            pressed: frame(renderSvg([binding], { ...view, pressed: inputs })),
          }
          cache.set(signature, pair)
        }
        const entry = {
          id: key,
          label: binding.label,
          inputs,
          kind: desc.kind,
          alt: glyph ? desc.inputs[0].name : desc.instruction,
          ...pair,
        }
        if (glyph) profile.glyphs.push(entry)
        else {
          profile.actions.push(entry)
          for (const input of inputs) wanted.add(input)
        }
      }
      for (const job of jobsFor(setup, true)) {
        const binding = byId.get(job.options.action!)!
        add(binding, binding.id, false)
      }
      if (profile.actions.length) {
        const inventory = resolveBindings(controls, { ...opts, mode: 'full' }).keys
        for (const { id: input } of inventory) {
          if (!wanted.has(input)) continue
          add(
            keyboard
              ? { label: input, code: input }
              : { label: input, gamepad: { button: input as Button } },
            input,
            true,
          )
        }
      }
    }
    if (profile.diagram >= 0 || profile.actions.length) profiles.push(profile)
  }
  if (!profiles.length) throw Error('No compatible actions for these devices')
  const { frames, sheets } = layout(sources, scale)
  const rules = detectionRules(profiles.map((p) => p.id))
  const manifest = {
    version: 1,
    scale,
    profiles,
    rules,
    frames,
    sizes: sheets.map(({ width, height }) => ({ width, height })),
    pages: sheets.map((_, i) => 'keyline-' + i),
  }
  return { manifest, sheets }
}
export type Manifest = ReturnType<typeof preparePack>['manifest']
export type PackFiles = Record<string, Uint8Array>
export async function compilePack(config: PackConfig, render: (sheet: Sheet) => Promise<string>) {
  const { manifest, sheets } = preparePack(config)
  const files: PackFiles = {
    'keyline.json': new TextEncoder().encode(JSON.stringify(manifest, null, 2) + '\n'),
  }
  for (const [i, sheet] of sheets.entries()) {
    const bytes = await render(sheet)
    files[manifest.pages[i] + '.png'] = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))
  }
  return files
}
export function browserPack(config: PackConfig, font: string) {
  return compilePack(config, (sheet) => rasterize({ sheet, font }))
}
