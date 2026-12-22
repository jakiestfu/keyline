import { Controls, type Binding, type Source } from './controls.js'
import { resolveBindings } from './resolve.js'
import type { Options, RebindInput, RebindState, RebindRequest, RebindTarget } from './options.js'

function assign(binding: Binding, input: RebindInput): Binding {
  if (input.device === 'gamepad') return { ...binding, gamepad: input.gamepad }
  const { key, keys, codes, chord, anyOf, ...rest } = binding
  return { ...rest, code: input.code }
}

// Keep the other device and every independent alternative, including their order.
function release(binding: Binding, input: RebindInput, indices: number[]): Binding | undefined {
  if (input.device === 'gamepad') {
    const { gamepad, ...rest } = binding
    return rest.key || rest.code || rest.keys || rest.codes || rest.anyOf || rest.chord
      ? (rest as Binding)
      : undefined
  }
  const keep = (_: unknown, i: number) => !indices.includes(i)
  if (binding.anyOf && binding.anyOf.length > indices.length)
    return { ...binding, anyOf: binding.anyOf.filter(keep) }
  if (binding.keys && binding.keys.length > indices.length)
    return { ...binding, keys: binding.keys.filter(keep) }
  if (binding.codes && binding.codes.length > indices.length)
    return { ...binding, codes: binding.codes.filter(keep) }
  const { key, code, keys, codes, chord, anyOf, ...rest } = binding
  return rest.gamepad ? { ...rest, gamepad: rest.gamepad } : undefined
}

/** Resolve conflicts against the entire map, including actions outside the current crop. */
export function propose(
  source: Source,
  options: Options,
  target: RebindTarget,
  input: RebindInput,
): RebindRequest | RebindState {
  const controls = source instanceof Controls ? source : new Controls(source)
  const { bindings } = controls
  const policy = typeof options.rebind === 'object' ? options.rebind.conflict : 'allow'
  const conflicts: RebindTarget[] = []
  const hits = new Map<string, number[]>()
  const groups = resolveBindings(controls, {
    ...options,
    device: input.device,
    mode: 'full',
    action: undefined,
    joyCon: undefined,
  }).groups
  const stick = input.device === 'gamepad' && input.gamepad.stick
  const code =
    input.device === 'keyboard' ? input.code : (input.gamepad.button ?? (stick === 'left' ? 'ls' : 'rs'))
  for (const group of groups) {
    if (
      group.id === target.id ||
      group.stick !== !!stick ||
      (group.kind === 'chord' && group.parts.length > 1)
    )
      continue
    const matches = group.parts.flatMap((part, i) =>
      (typeof part === 'string' ? part : part.id) === code ? [i] : [],
    )
    if (!matches.length) continue
    hits.set(group.id, matches)
    conflicts.push({ id: group.id, label: group.label })
  }
  const state = { id: target.id, label: target.label, conflicts }
  if (conflicts.length && policy === 'block') return state

  const next: Binding[] = []
  for (const [i, binding] of bindings.entries()) {
    const id = binding.id ?? String(i)
    const match = hits.get(id)
    const result =
      id === target.id
        ? assign(binding, input)
        : match && policy === 'replace'
          ? release(binding, input, match)
          : binding
    // Preserve implicit IDs after removing an action's last remaining input.
    if (result) next.push(next.length === i || result.id ? result : { ...result, id })
  }
  return { ...state, ...input, bindings: new Controls(next).bindings }
}
