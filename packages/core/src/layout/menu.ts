import { describeView, type ActionDescription } from '../accessibility.js'
import { groupActions, type ControlSection } from '../bindings/sections.js'
import { leftSide } from '../devices/gamepads/inputs.js'
import { resolveView, type Options, type Source, type Group } from '../model.js'
import { bounds } from './callouts.js'

export function cluster(id: string) {
  if (['north', 'east', 'south', 'west'].includes(id)) return 'face'
  if (['up', 'right', 'down', 'left'].includes(id)) return 'pad'
  return /^[lr][bt]$/.test(id) ? id[0] + 'b' : id
}

// Use physical order for the columns. Keep related buttons together even when
// their bindings are interleaved in the source. Keyboard splits follow the bound area.
export function columns(groups: Group[], actions: ActionDescription[], pad: boolean) {
  const byId = new Map(groups.map((g) => [g.id, g]))
  const { left, right } = bounds(groups.flatMap((g) => g.keys))
  const result: { left: ControlSection[]; right: ControlSection[] } = { left: [], right: [] }
  const blocks = new Map<string, { side: keyof typeof result; y: number; items: ActionDescription[] }>()
  for (const action of actions) {
    const { keys } = byId.get(action.id)!
    const b = bounds(keys)
    const id = keys[0]?.id ?? ''
    const side = (pad ? leftSide.has(id) : b.left + b.right <= left + right) ? 'left' : 'right'
    const y = keys.length ? (b.top + b.bottom) / 2 : Infinity
    const name = side + ':' + (action.group ? 'group:' + action.group : pad ? cluster(id) : y)
    const block = blocks.get(name) ?? { side, y, items: [] }
    block.y = Math.min(block.y, y)
    block.items.push(action)
    blocks.set(name, block)
  }
  for (const { side, items } of [...blocks.values()].sort((a, b) => a.y - b.y))
    result[side].push(...groupActions(items))
  return result
}

/** Pure, headless counterpart to the SVG views. No DOM, listeners or markup. */
export function controlMenu(controls: Source, options: Options = {}) {
  const view = resolveView(controls, options)
  const description = describeView(view, options)
  return {
    description,
    sections: groupActions(description.actions),
    columns: columns(view.device.groups, description.actions, view.device.pad),
  }
}
