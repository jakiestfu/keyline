import type { ActionDescription, ControlsDescription, InputDescription } from '../accessibility.js'
import type { KeyShape } from '../boards.js'
import { groupActions } from '../bindings/sections.js'
import { columns, cluster } from './menu.js'
import type { Group } from '../model.js'
import type { Scene } from './scene.js'
import { extent, spread, type Bounds } from './callouts.js'

type Token = { input?: InputDescription; value: string; width: number }
export type LegendLayer =
  | {
      type: 'caption'
      x: number
      y: number
      value: string
      size: number
      end: boolean
      secondary?: boolean
      rtl?: boolean
    }
  | { type: 'token'; x: number; y: number; size: number; token: Token }
  | {
      type: 'rule'
      x: number
      y: number
      end: number
      to: number
      divider?: boolean
      lane?: number
      span?: number
    }

function legend(input: InputDescription) {
  const { id, gesture, legend } = input
  if (gesture === 'key') return id.startsWith('Numpad') ? 'Num ' + legend : legend || id
  if (id === 'ls' || id === 'rs') return id[0].toUpperCase() + (gesture === 'move' ? 'S' : '3')
  return legend || id
}

function row(action: ActionDescription, size: number, or: string) {
  const tokens: Token[] = []
  const gap = size * 0.3
  for (const [i, input] of action.inputs.entries()) {
    if (i && (action.kind === 'chord' || action.kind === 'anyOf')) {
      const value = action.kind === 'chord' ? '+' : or
      tokens.push({ value, width: extent(value, size * 0.8) })
    }
    const value = legend(input)
    tokens.push({ input, value, width: Math.max(size * 1.52, extent(value, size * 0.8) + size * 0.68) })
  }
  const width = tokens.reduce((sum, t) => sum + t.width + gap, -gap)
  const label = Math.max(extent(action.label, size), extent(action.sublabel ?? '', size * 0.84))
  const height = size * (action.sublabel ? 2.65 : 2.04)
  return {
    action,
    width,
    label,
    height,
    draw(
      layers: Scene['layers'],
      x: number,
      y: number,
      right: boolean,
      title?: number,
      rtl = false,
      end = rtl,
    ) {
      let at = right ? x - width : x
      for (const token of tokens) {
        layers.push({ type: 'token', x: at + token.width / 2, y, size, token })
        at += token.width + gap
      }
      if (title === undefined) return
      layers.push({
        type: 'caption',
        x: title,
        y: y - (action.sublabel ? size * 0.56 : 0),
        end,
        value: action.label,
        size,
        rtl,
      })
      if (action.sublabel)
        layers.push({
          type: 'caption',
          x: title,
          y: y + size * 0.62,
          end,
          value: action.sublabel,
          size: size * 0.84,
          secondary: true,
          rtl,
        })
    },
  }
}

export function listScene(
  description: ControlsDescription,
  size: number,
  labels: boolean,
  rtl: boolean,
  or: string,
): Scene {
  const layers: LegendLayer[] = []
  const sections = groupActions(description.actions).map(({ name, actions }) => ({
    name,
    rows: actions.map((a) => row(a, size, or)),
  }))
  let width = labels ? 22 * size : 0
  for (const { name, rows } of sections) {
    if (labels && name) width = Math.max(width, extent(name, size))
    for (const r of rows) width = Math.max(width, r.width + (labels ? r.label + size * 2 : 0))
  }
  let y = 0
  for (const { name, rows } of sections) {
    if (labels && name) {
      if (y) y += size * 0.75
      layers.push({
        type: 'caption',
        x: rtl ? width : 0,
        y: y + size * 0.8,
        size: size * 0.88,
        end: rtl,
        value: name,
        secondary: true,
        rtl,
      })
      y += size * 1.72
    }
    for (const [i, r] of rows.entries()) {
      if (i && labels) layers.push({ type: 'rule', x: 0, end: width, y, to: y, divider: true })
      const height = r.height + size * 0.55
      r.draw(layers, rtl ? 0 : width, y + height / 2, !rtl, labels ? (rtl ? width : 0) : undefined, rtl)
      y += height
    }
  }
  return { box: { left: 0, right: width, top: 0, bottom: y }, layers }
}

// A single connector per physical cluster keeps the face buttons and D-pad legible.
// The inner column repeats the exact input, including controls behind the shell.
export function sideLabels(
  scene: Scene,
  clip: Bounds,
  keys: KeyShape[],
  groups: Group[],
  actions: ActionDescription[],
  size: number,
  pad: boolean,
  or: string,
) {
  const { box, layers } = scene
  const sides = columns(groups, actions, pad)
  for (const left of [true, false]) {
    const sign = left ? -1 : 1
    const edge = left ? clip.left : clip.right
    const blocks = sides[left ? 'left' : 'right']
      .flatMap(({ actions, name: heading }) => {
        const targets = keys.filter((k) =>
          actions.some((a) => a.inputs.some((input) => input.id === k.id)),
        )
        if (!targets.length) return []
        const rows = actions.map((a) => row(a, size, or))
        const key = targets.reduce((a, b) => (sign * (a.x + a.w / 2) > sign * (b.x + b.w / 2) ? a : b))
        const id = cluster(key.id)
        const shoulder = /^[lr]b$/.test(id)
        const x = key.x + key.w * (shoulder ? 0.5 : left ? 0.05 : 0.95)
        const y = key.y + key.h / 2
        // Leave a clear horizontal channel past intervening legends (especially Start/Select).
        const obstacles = pad
          ? keys.filter((k) => sign * (k.x + k.w / 2 - x) > 0 && cluster(k.id) !== id)
          : []
        let lane = y
        for (let d = 0; d < 90; d += 3) {
          const clear = [y - d, y + d].find(
            (at) => !obstacles.some((k) => at >= k.y - 5 && at <= k.y + k.h + 5),
          )
          if (clear !== undefined) {
            lane = clear
            break
          }
        }

        const height = rows.reduce((sum, r) => sum + r.height, heading ? size * 1.35 : 0)
        return [{ rows, x, y, lane, height, heading }]
      })
      .sort((a, b) => a.lane - b.lane)
    if (!blocks.length) continue
    const column = edge + sign * size * (pad ? 2.45 : 1.2)
    const badge = Math.max(...blocks.flatMap((b) => b.rows.map((r) => r.width)))
    const title = column + sign * (badge + size * 0.55)
    const ends = spread(
      blocks.map((b) => ({ center: b.lane, width: b.height })),
      size * 0.66,
    )
    const shift = Math.max(
      0,
      Math.min(
        clip.top - ends[0] + blocks[0].height / 2,
        (clip.top +
          clip.bottom -
          ends[0] -
          ends.at(-1)! +
          (blocks[0].height - blocks.at(-1)!.height) / 2) /
          2,
      ),
    )
    for (const [i, block] of blocks.entries()) {
      const { rows, x, y, height, lane, heading } = block
      const to = ends[i] + shift
      let top = to - height / 2
      box.top = Math.min(box.top, top)
      if (pad)
        layers.push({
          type: 'rule',
          x,
          y,
          end: column - sign * size * 0.5,
          to,
          lane,
          span: rows.length > 1 ? height - size * 0.85 : 0,
        })
      if (heading) {
        layers.push({
          type: 'caption',
          value: heading,
          x: column,
          y: top + size * 0.53,
          size: size * 0.85,
          end: left,
          secondary: true,
        })
        const far = column + sign * extent(heading, size * 0.85)
        box.left = Math.min(box.left, far)
        box.right = Math.max(box.right, far)
        top += size * 1.35
      }
      for (const r of rows) {
        const far = title + sign * (r.label + size * 0.45)
        box.left = Math.min(box.left, far)
        box.right = Math.max(box.right, far)
        r.draw(
          layers,
          column + (sign * (badge - r.width)) / 2,
          top + r.height / 2,
          left,
          title,
          false,
          left,
        )
        top += r.height
      }
      box.bottom = Math.max(box.bottom, top)
    }
  }
}
