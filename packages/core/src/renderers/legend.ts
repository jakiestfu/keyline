import type { LegendLayer } from '../layout/legend.js'
import { extent } from '../layout/callouts.js'
import { fmt } from '../projection.js'
import { keyFace, text, type Paint } from './input.js'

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
      paint.label(text(x, y, layer.value, size, layer.secondary ? 440 : 550), layer.action) +
      '</g>'
    )
  }
  const { input, key, width, value } = layer.token
  if (!input) return text(x, y, value, size * 0.8)
  const h = size * 1.42
  if (key) {
    const { id, kind, legend } = key
    // A bumper's front silhouette is just a sliver. Give both hidden controls
    // a readable outline, mirrored by side, with the device's own legend.
    const shoulder = /^[lr][bt]$/.test(id)
    const w = shoulder ? 52 : key.w
    const height = shoulder ? 40 : key.h
    const scale = Math.min(width / w, h / height)
    const transform = ` transform="translate(${fmt(x)} ${fmt(y)}) scale(${+scale.toFixed(5)}) translate(${-w / 2} ${-height / 2})"`
    let face
    if (shoulder) {
      const d =
        kind === 'trigger'
          ? 'M0 32Q1 0 22 0H40Q46 0 47 7L52 33Q53 40 45 40H7Q0 40 0 32Z'
          : 'M0 21Q0 6 18 6H46Q52 6 52 12V28Q52 34 46 34H6Q0 34 0 28Z'
      face =
        `<path d="${d}"${id[0] === 'r' ? ' transform="translate(52) scale(-1 1)"' : ''}/>` +
        text(26, kind === 'trigger' ? 22 : 20, legend, Math.min(20, 39 / extent(legend, 1)), 610)
    } else {
      face = key.prompt ?? keyFace(key, true, true)
      if (kind === 'stick')
        face += text(
          w / 2,
          height / 2,
          id[0].toUpperCase() + (input.gesture === 'move' ? 'S' : '3'),
          w * 0.34,
          610,
        )
    }
    return paint.group(id, true, 'badge', size * 0.067, face, transform, 1, false, scale)
  }
  const face =
    `<rect x="${fmt(x - width / 2)}" y="${fmt(y - h / 2)}" width="${fmt(width)}" height="${fmt(h)}" rx="${fmt(h * 0.24)}"${input.available ? '' : ' stroke-dasharray="3 3"'}/>` +
    text(x, y, value, size * 0.8, 610)
  if (!input.available) return '<g opacity=".65">' + face + '</g>'
  return paint.group(input.id, true, 'badge', fmt(size * 0.067), face)
}
