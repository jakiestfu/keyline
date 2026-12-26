import { isTrigger, pressure } from '../bindings/triggers.js'
import type { KeyShape } from '../boards.js'
import type { Options } from '../model.js'
import type { Keycap } from '../bindings/options.js'
import { fmt } from '../projection.js'
import { extent } from '../layout/callouts.js'
import { esc } from './xml.js'

export const text = (x: number, y: number, s: string, size: number, bold = 500) =>
  `<text x="${fmt(x)}" y="${fmt(y)}" dy=".34em" font-size="${fmt(size)}" font-weight="${bold}" fill="currentColor" stroke="none">${esc(s)}</text>`

export function keyFace(k: KeyShape, bound: boolean, compact = false, cap?: Keycap, pressed = false) {
  if (k.art != null) return k.art
  const legend = compact ? (k.promptLegend ?? k.legend) : k.legend
  const { w, h, kind } = k,
    x = w / 2,
    y = h / 2,
    pad = !!kind
  const r = kind === 'pill' ? y : kind === 'pad' ? 5 : kind === 'trigger' ? 10 : Math.min(8, h / 4)
  const gap = pad ? 0 : 2.8
  const shape =
    k.shape === 'iso'
      ? '<path d="M11 3H67Q75 3 75 11V93Q75 101 67 101H24Q16 101 16 93V51H11Q3 51 3 43V11Q3 3 11 3Z"/>'
      : kind === 'circle'
        ? `<circle cx="${x}" cy="${y}" r="${x}"/>`
        : `<rect x="${gap}" y="${gap}" width="${fmt(w - gap * 2)}" height="${fmt(h - gap * 2)}" rx="${r}"/>`
  const font = Math.min(
    compact ? h * 0.55 : Math.min(h * 0.5, pad ? 17 : 19),
    (w - 2 * gap - 7) / extent(legend, 1),
  )
  const weight = bound ? 580 : 450
  let caption = cap?.caption?.trim()
  if (!caption) return shape + text(x, y, legend, font, weight)

  // The usable rectangle of ISO Enter starts to the right of its notch.
  const left = k.shape === 'iso' ? 16 : gap
  const center = (left + w - gap) / 2
  const width = w - left - gap - 6
  const height = Math.min(46, h - 2 * gap)
  const title = Math.min(18, height * 0.4, width / extent(legend, 1))
  const size = Math.max(9, Math.min(11, height * 0.3, width / extent(caption, 1)))
  if (extent(caption, size) > width) {
    let short = ''
    for (const ch of caption) {
      if (extent(short + ch + '…', size) > width) break
      short += ch
    }
    caption = short.trimEnd() + '…'
  }
  let line = text(center, y + height / 4, caption, size)
  if (cap?.captionColor) {
    const color = pressed ? '' : ` color="${cap.captionColor}"`
    line = `<g data-caption-color="${cap.captionColor}"${color}>${line}</g>`
  }
  return shape + text(center, y - height / 5, legend, title, weight) + line
}

function paint(s: string) {
  if (typeof s !== 'string' || !/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|^[a-z]+$/i.test(s))
    throw Error('Use a hex or named color.')
  return s
}

/** Resolve only keys present on this board, without writing to cached shapes. */
export function keycap(options: Options, id: string) {
  const { keycaps, keycapStyles } = options
  if (!keycaps || !Object.hasOwn(keycaps, id)) return
  const entry = keycaps[id]
  const { style, caption } = entry
  let cap = entry
  if (style !== undefined) {
    if (!keycapStyles || !Object.hasOwn(keycapStyles, style))
      throw Error('Unknown keycap style ' + style + ' for ' + id)
    cap = { ...keycapStyles[style], ...entry, caption }
  }
  if (caption !== undefined && typeof caption !== 'string') throw Error('Invalid caption for ' + id)
  for (const color of [cap.fill, cap.stroke, cap.legendColor, cap.captionColor])
    if (color !== undefined) paint(color)
  return cap
}

export type Paint = ReturnType<typeof createPaint>

// Construct the input's appearance once, when emitting its opening tag.
// Projected controls retain the published data attribute order.
export function createPaint(
  options: Options,
  label: (svg: string, id?: string) => string = (svg) => svg,
) {
  const ink = paint(options.ink ?? '#17181a')
  const paper = paint(options.paper ?? '#ffffff')
  const weight =
    options.highContrast || options.strokeWidth
      ? Math.min(5, Math.max(0.5, Number(options.strokeWidth) || 2))
      : 0
  const down = options.pressed
  function travel(id: string) {
    if (!isTrigger(id)) return Number(!!down?.includes(id))
    return pressure(id, options.triggers, down?.includes(id))
  }
  function group(
    id: string,
    bound: boolean,
    kind: string | undefined,
    stroke: number,
    art: string,
    transform = '',
    opacity = 1,
    projected = false,
    scale = 1,
  ) {
    const value = options.device === 'gamepad' && isTrigger(id) ? travel(id) : undefined
    const active = value || down?.includes(id)
    const width = fmt((weight ? weight + (bound ? 0.6 : 0) : stroke) / scale)
    const tag = bound ? ' data-bound=""' : ''
    const type = kind ? ' data-kind="' + kind + '"' : ''
    const state = active
      ? ' opacity="1" data-pressed="" fill="' + ink + '" color="' + paper + '"'
      : ' opacity="' + opacity + '"'
    const pressureTag = value === undefined ? '' : ` data-travel="${value}"`
    const attrs = type + transform + ` data-opacity="${opacity}"` + state
    return `<g data-input="${esc(id)}"${pressureTag}${projected ? attrs + tag : tag + attrs} stroke-width="${width}">${art}</g>`
  }
  function key(k: KeyShape, bound: boolean, opacity = 1) {
    const transform = ' transform="translate(' + fmt(k.x) + ' ' + fmt(k.y) + ')"'
    return group(k.id, bound, k.kind, bound ? 1.65 : 1.05, keyFace(k, bound), transform, opacity)
  }
  function projected(id: string, bound: boolean, kind: string, stroke: number, art: string) {
    return group(id, bound, kind, stroke, art, '', 1, true)
  }
  return { ink, paper, travel, key, group, projected, label }
}
