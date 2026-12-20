import type { KeyShape } from '../boards.js'
import type { Group } from '../model.js'

const cx = (k: KeyShape) => k.x + k.w / 2
export const extent = (s: string, size: number) =>
  Math.max(
    1,
    [...s].reduce((n, c) => n + (/[MW@]|[^\x00-\xff]/.test(c) ? 1 : 0.61), 0),
  ) * size

export type Bounds = { left: number; right: number; top: number; bottom: number }
export function bounds(keys: KeyShape[]) {
  return {
    left: Math.min(...keys.map((k) => k.x)),
    right: Math.max(...keys.map((k) => k.x + k.w)),
    top: Math.min(...keys.map((k) => k.y)),
    bottom: Math.max(...keys.map((k) => k.y + k.h)),
  }
}
export type Callout = {
  x: number
  y: number
  lane: number
  end: number
  top: boolean
  label: string
  width: number
}
export function leaders(groups: Group[], middle: number, size: number, keys: KeyShape[]) {
  const lines: Callout[] = []
  for (const group of groups) {
    if (!group.keys.length) continue
    const { left, right, top, bottom } = bounds(group.keys)
    const up = group.keys[0].kind
      ? ['lt', 'rt', 'lb', 'rb', 'start', 'select', 'home', 'north', 'up'].includes(group.keys[0].id)
      : (top + bottom) / 2 < middle && bottom - top <= 52
    const lineY = up ? top : bottom,
      center = (left + right) / 2
    const edge = group.keys.filter((k) => (up ? k.y === top : k.y + k.h === bottom))
    const target = edge.sort((a, b) => Math.abs(cx(a) - center) - Math.abs(cx(b) - center))[0]
    let x = cx(target)
    if (target.kind === 'pill' && ['lb', 'rb'].includes(target.id))
      x += target.w * (target.id === 'lb' ? -0.38 : 0.38)
    if (!target.kind) {
      // Prefer clear gaps between neighboring keys for long leader lines.
      const occupied = lines.some((l) => l.top === up && Math.abs(l.x - x) < 5 && l.y !== lineY)
      if (occupied) x += target.w * 0.3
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
      duplicate.label += ' / ' + group.label
      duplicate.width = extent(duplicate.label, size)
    } else
      lines.push({
        top: up,
        label: group.label,
        x,
        y: lineY,
        lane,
        end: lane,
        width: extent(group.label, size),
      })
  }
  // Preserve the physical order and push adjacent labels apart on each rail.
  for (const top of [true, false]) {
    const row = lines.filter((l) => l.top === top).sort((a, b) => a.lane - b.lane)
    for (let i = 1; i < row.length; i++) {
      const last = row[i - 1],
        now = row[i]
      now.end = Math.max(now.lane, last.end + (last.width + now.width) / 2 + size * 1.2)
    }
    if (row.length) {
      const shift = row.reduce((sum, l) => sum + l.end - l.lane, 0) / row.length
      row.forEach((l) => (l.end -= shift))
    }
  }
  return lines
}
