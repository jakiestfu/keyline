import type { LegendLayer } from '../layout/legend.js'
import { fmt } from '../projection.js'
import { text, type Paint } from './input.js'

export function legendSvg(layer: LegendLayer, paint: Paint) {
  const { x, y } = layer
  if (layer.type === 'rule') {
    const { end, to, lane = y, span } = layer
    if (layer.divider) return `<path d="M0 ${fmt(y)}H${fmt(end)}" stroke-opacity=".18"/>`
    const d = end < x ? -1 : 1
    const bend = Math.min(Math.abs(to - lane), Math.abs(end - x) * 0.65)
    const path =
      `M${fmt(x)} ${fmt(y)}V${fmt(lane)}H${fmt(end - d * (bend + 6))}L${fmt(end - d * 6)} ${fmt(to)}H${fmt(end)}` +
      (span ? `M${fmt(end)} ${fmt(to - span / 2)}v${fmt(span)}` : '')
    return `<g fill="none" pointer-events="none"><path d="${path}" stroke="${paint.paper}" stroke-width="4"/><path d="${path}" stroke-width="1.35"/><circle cx="${fmt(x)}" cy="${fmt(y)}" r="3" fill="${paint.ink}" stroke="none"/></g>`
  }
  const { size } = layer
  if (layer.type === 'caption') {
    const anchor = layer.end && !layer.rtl ? 'end' : 'start'
    return (
      `<g text-anchor="${anchor}"${layer.rtl ? ' direction="rtl"' : ''}${layer.secondary ? ' opacity=".74"' : ''}>` +
      text(x, y, layer.value, size, layer.secondary ? 440 : 550) +
      '</g>'
    )
  }
  const { input, width, value } = layer.token
  if (!input) return text(x, y, value, size * 0.8)
  const h = size * 1.42
  const radius = ['north', 'south', 'west', 'east', 'ls', 'rs'].includes(input.id) ? h / 2 : h * 0.24
  const face =
    `<rect x="${fmt(x - width / 2)}" y="${fmt(y - h / 2)}" width="${fmt(width)}" height="${fmt(h)}" rx="${fmt(radius)}"${input.available ? '' : ' stroke-dasharray="3 3"'}/>` +
    text(x, y, value, size * 0.8, 610)
  if (!input.available) return '<g opacity=".65">' + face + '</g>'
  return paint.group(input.id, true, 'badge', fmt(size * 0.067), face)
}
