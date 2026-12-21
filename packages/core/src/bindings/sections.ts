import type { ActionDescription } from '../accessibility.js'

export type ControlSection<T = ActionDescription> = { name?: string; actions: T[] }

/** Named sections appear at first use. Consecutive ungrouped actions stay together. */
export function groupActions<T extends { group?: string }>(actions: readonly T[]): ControlSection<T>[] {
  const sections: ControlSection<T>[] = []
  const named = new Map<string, ControlSection<T>>()
  for (const action of actions) {
    const name = action.group
    const previous = sections.at(-1)
    let section = name ? named.get(name) : previous?.name ? undefined : previous
    if (!section) {
      section = { name, actions: [] }
      if (name) named.set(name, section)
      sections.push(section)
    }
    section.actions.push(action)
  }
  return sections
}
