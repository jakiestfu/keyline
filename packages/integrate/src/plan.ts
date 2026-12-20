import {
  boards,
  pads,
  resolveBindings,
  type Binding,
  type Board,
  type Pad,
  type Options,
} from '@keyline/core'
import { flow, isEngine, resolve, settings, type Answers } from './questions.js'

export type Setup = {
  bindings: readonly Binding[]
  options: Options
  profiles?: string[]
  actions?: string[]
  source?: (typeof settings.source.choices)[number]['value']
  device?: (typeof settings.device.choices)[number]['value']
}
export type Job = { name: string; options: Options }

export const profiles: Record<string, string> = { ...boards, ...pads }

export function profileOptions(id: string): Options {
  if (Object.hasOwn(boards, id)) return { device: 'keyboard', layout: id as Board }
  if (Object.hasOwn(pads, id)) return { device: 'gamepad', controller: id as Pad }
  throw new Error('Unknown device')
}

export function actionIds(bindings: readonly Binding[]) {
  return bindings.map((b, i) => b.id ?? String(i))
}

export function initialProfile({ bindings, options }: Setup) {
  if (options.device === 'gamepad')
    return options.controller && options.controller !== 'auto' ? options.controller : 'standard'
  if (options.device === 'auto' && !resolveBindings(bindings, { device: 'keyboard' }).groups.length)
    return 'standard'
  return options.layout && options.layout !== 'auto' ? options.layout : 'ansi'
}

export function jobsFor(setup: Setup, prompt: boolean) {
  const { bindings, options } = setup
  const ids = actionIds(bindings)
  const selected = setup.actions ?? (options.action != null ? [options.action] : ids)
  const jobs: Job[] = []
  for (const profile of new Set(setup.profiles ?? [initialProfile(setup)])) {
    const opts: Options = {
      ...options,
      action: undefined,
      controller: undefined,
      layout: undefined,
      rotatable: false,
      interactive: false,
      mode: options.mode === 'single' ? 'fitted' : options.mode,
      ...profileOptions(profile),
    }
    if (profile !== options.controller) delete opts.joyCon
    const groups = resolveBindings(bindings, opts).groups
    const usable = groups.filter((g) => g.keys.length && (!g.missing.length || g.kind === 'anyOf'))
    if (!usable.length) continue
    if (!prompt) {
      if (usable.length === groups.length) jobs.push({ name: profile, options: opts })
      continue
    }
    for (const group of usable) {
      if (!selected.includes(group.id)) continue
      const index = ids.indexOf(group.id)
      jobs.push({
        name: profile + '-' + (index + 1),
        options: { ...opts, mode: 'single', action: group.id },
      })
    }
  }
  return jobs
}

export function nativeProfiles(setup: Setup) {
  return [
    ...new Set([
      initialProfile(setup),
      ...(setup.bindings.some((b) => b.gamepad) ? ['xbox', 'dualsense', 'switch2', 'standard'] : []),
      ...(setup.options.device === 'gamepad' &&
      setup.bindings.some((b) => Object.keys(b).some((k) => !['gamepad', 'id', 'label'].includes(k)))
        ? ['ansi']
        : []),
    ]),
  ]
}

export function plan(answers: Answers, setup: Setup) {
  const { answers: a, when, recipe } = resolve(answers)
  const native = isEngine(recipe)
  if (native && !setup.profiles) setup = { ...setup, profiles: nativeProfiles(setup) }
  const { bindings, options } = setup
  const prompt = a.goal === 'prompt' || (native && a.goal === 'live')
  const detection = a.goal === 'detect'
  if (setup.source && !settings.source.choices.some((c) => c.value === setup.source))
    throw Error('Unknown binding source')
  if (setup.device && !settings.device.choices.some((c) => c.value === setup.device))
    throw Error('Unknown device policy')
  const source = when === 'now' || detection ? 'editor' : (setup.source ?? 'editor')
  if (source === 'player' && when !== 'runtime')
    throw new Error('Player settings require runtime rendering.')
  const live = when === 'runtime' && !detection && !native
  const device = live
    ? (setup.device ?? (a.input === 'manual' ? 'game' : options.device === 'auto' ? 'auto' : 'fixed'))
    : 'fixed'
  const profile = initialProfile(setup)
  const view: Options = { ...options }
  if (live) {
    if (device === 'auto' && a.input !== 'manual') {
      Object.assign(view, { device: 'auto', controller: 'auto', layout: 'auto', language: 'auto' })
      delete view.joyCon
    } else if (device === 'game' || device === 'fixed') Object.assign(view, profileOptions(profile))
    else throw new Error('Last input needs browser input.')
    if (prompt) {
      view.mode = 'single'
      view.action = options.action ?? actionIds(bindings)[0]
    } else if (a.goal === 'diagram' && options.mode === 'single') {
      view.mode = 'fitted'
      delete view.action
    }
    view.input = a.input === 'manual' ? 'manual' : 'automatic'
    if (a.goal === 'live') view.interactive = true
  }
  const batch = !detection && (native || when !== 'runtime')
  const jobs = batch ? jobsFor(setup, prompt) : []
  const requested =
    (setup.profiles?.length ?? 1) *
    (prompt ? (setup.actions?.length ?? (options.action ? 1 : bindings.length)) : 1)
  const skipped = !batch ? 0 : requested - jobs.length
  const summary = flow(a).map(
    (q) => q.choices.find((c) => c.value === a[q.name as keyof Answers])!.label,
  )
  if (live) summary.push(settings.device.choices.find((c) => c.value === device)!.label)
  if (!native && !detection && when !== 'now')
    summary.push(settings.source.choices.find((c) => c.value === source)!.label)
  return {
    native,
    batch,
    prompt,
    detection,
    answers: a,
    summary,
    recipe,
    when,
    source,
    device,
    bindings,
    view,
    jobs,
    skipped,
  } as const
}
export type Plan = ReturnType<typeof plan>
