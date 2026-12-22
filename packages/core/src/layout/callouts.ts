import { groupActions } from '../bindings/sections.js'
import type { KeyShape } from '../boards.js'
import type { Group } from '../model.js'

const cx = (k: KeyShape) => k.x + k.w / 2
export const extent = (s: string, size: number) =>
  Math.max(
    1,
    [...s].reduce((n, c) => n + (/[MW@]|[^\x00-\xff]/.test(c) ? 1 : 0.61), 0),
  ) * size

// Pool adjacent overlaps. Subtracting the required separation turns closest
// non-overlapping label centers into an isotonic regression in one dimension.
export function spread(items: { center: number; width: number }[], gap: number) {
  const pools: { start: number; count: number; mean: number }[] = []
  let offset = 0
  const centers = items.map(({ center, width }, start) => {
    const at = offset + width / 2
    offset += width + gap
    const pool = { start, count: 1, mean: center - at }
    while (pools.length && pools.at(-1)!.mean > pool.mean) {
      const prev = pools.pop()!
      pool.start = prev.start
      pool.mean += ((prev.mean - pool.mean) * prev.count) / (prev.count + pool.count)
      pool.count += prev.count
    }
    pools.push(pool)
    return at
  })
  for (const p of pools) for (let i = p.start; i < p.start + p.count; i++) centers[i] += p.mean
  return centers
}

export type Bounds = { left: number; right: number; top: number; bottom: number }
export function bounds(keys: KeyShape[]) {
  return {
    left: Math.min(...keys.map((k) => k.x)),
    right: Math.max(...keys.map((k) => k.x + k.w)),
    top: Math.min(...keys.map((k) => k.y)),
    bottom: Math.max(...keys.map((k) => k.y + k.h)),
  }
}
export type Caption = { label: string; action?: string }
export type Callout = Caption & {
  x: number
  y: number
  lane: number
  end: number
  top: boolean
  width: number
  rows?: Caption[]
}

// Group only the visible inputs. Each binding keeps its own ID and gesture.
function captions(groups: Group[]) {
  const result: (Caption & { keys: KeyShape[]; rows?: Caption[] })[] = []
  const legend = (g: Group) => g.keys.map((k) => k.legend || k.id.toUpperCase()).join(g.join)
  for (const { name, actions } of groupActions(groups.filter((g) => g.keys.length))) {
    if (name) {
      const rows = actions.map((g) => ({
        action: g.id,
        label: legend(g) + ' · ' + g.label + (g.sublabel ? ' (' + g.sublabel + ')' : ''),
      }))
      result.push({ label: name, keys: actions.flatMap((g) => g.keys), rows })
      continue
    }
    for (const g of actions) {
      const { label, keys, sublabel, join } = g
      const rows = join.trim() && keys.length > 1 ? [{ label: legend(g) }] : []
      if (sublabel) rows.push({ label: sublabel })
      const shoulder = keys[0].kind && /^[lr][bt]$/.test(keys[0].id)
      result.push({
        action: g.id,
        label: shoulder ? legend(g) + ' · ' + label : label,
        keys,
        rows: rows.length ? rows : undefined,
      })
    }
  }
  return result
}
export function leaders(
  groups: Group[],
  middle: number,
  size: number,
  keys: KeyShape[],
  separate = false,
) {
  const lines: Callout[] = []
  const visible = captions(groups)
  const centers = visible.map((c) => {
    const b = bounds(c.keys)
    return (b.top + b.bottom) / 2
  })
  const split = visible.length >= 4 ? (Math.min(...centers) + Math.max(...centers)) / 2 : middle
  for (const group of visible) {
    const { left, right, top, bottom } = bounds(group.keys)
    const up = group.keys[0].kind
      ? ['lt', 'rt', 'lb', 'rb', 'start', 'select', 'home', 'north', 'up'].includes(group.keys[0].id)
      : (top + bottom) / 2 <= split && bottom - top <= 52.01
    const lineY = up ? top : bottom,
      center = (left + right) / 2
    const edge = group.keys.filter((k) => (up ? k.y === top : k.y + k.h === bottom))
    const target = edge.sort((a, b) => Math.abs(cx(a) - center) - Math.abs(cx(b) - center))[0]
    let x = cx(target)
    if (!target.kind) {
      // Prefer clear lanes through inter-key gaps over crossing a key legend.
      const obstacles = keys.filter((k) => (up ? k.y + k.h <= top : k.y >= bottom))
      const free = (at: number) =>
        !lines.some((l) => l.top === up && l.y !== lineY && Math.abs(l.x - at) < 8) &&
        !obstacles.some((k) => Math.abs(cx(k) - at) < Math.min(k.w / 2 - 4, extent(k.legend, 10) + 3))
      for (const fraction of [0, -0.28, 0.28, -0.38, 0.38]) {
        const at = x + target.w * fraction
        if (free(at)) {
          x = at
          break
        }
      }
    }
    let lane = x
    if (target.kind) {
      // Route the callout alongside any intervening buttons, including thumbstick rings.
      const obstacles = keys.filter((k) => (up ? k.y + k.h < lineY : k.y > lineY))
      const blocks = (at: number) =>
        obstacles.some((k) => {
          const gap = k.kind === 'stick' ? 13 : 4
          return at > k.x - gap && at < k.x + k.w + gap
        }) || lines.some((l) => l.top === up && Math.abs(l.lane - at) < 9)
      const dir = target.id === 'west' || target.id === 'left' ? -1 : 1
      for (let d = 0; d <= 84; d += 3) {
        if (!blocks(x + d * dir)) {
          lane = x + d * dir
          break
        }
        if (!blocks(x - d * dir)) {
          lane = x - d * dir
          break
        }
      }
    }
    const duplicate = lines.find((l) => l.x === x && l.y === lineY)
    if (duplicate) {
      if (separate || duplicate.rows || group.rows || target.kind)
        (duplicate.rows ??= []).push({ label: group.label, action: group.action }, ...(group.rows ?? []))
      else duplicate.label += ' / ' + group.label
      duplicate.width = extent(duplicate.label, size)
    } else
      lines.push({
        top: up,
        label: group.label,
        action: group.action,
        rows: group.rows,
        x,
        y: lineY,
        lane,
        end: lane,
        width: extent(group.label, size),
      })
  }
  for (const line of lines)
    for (const row of line.rows ?? []) line.width = Math.max(line.width, extent(row.label, size * 0.87))
  // Preserve the physical order and push adjacent labels apart on each rail.
  for (const top of [true, false]) {
    const row = lines.filter((l) => l.top === top).sort((a, b) => a.lane - b.lane)
    const ends = spread(
      row.map((l) => ({ center: l.lane, width: l.width })),
      size,
    )
    row.forEach((line, i) => (line.end = ends[i]))
  }
  return lines
}

export function padded(b: Bounds, margin: number): Bounds {
  return {
    left: b.left - margin,
    top: b.top - margin,
    right: b.right + margin,
    bottom: b.bottom + margin,
  }
}
