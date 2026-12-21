import type { Options, resolveView } from '../model.js'
import type { Scene, Front, Layer } from '../layout/scene.js'
import type { Bounds } from '../layout/callouts.js'
import { fmt } from '../projection.js'
import { joySticks } from '../thumbstick.js'
import { closeupSvg } from './shoulders.js'
import { legendSvg } from './legend.js'
import { esc } from './xml.js'
import { text, type Paint } from './input.js'

type View = ReturnType<typeof resolveView>

function rectangle({ left, top, right, bottom }: Bounds, margin = 0) {
  return [left - margin, top - margin, right - left + 2 * margin, bottom - top + 2 * margin].map(fmt)
}

function fadeContext(art: string, span: Bounds) {
  const box = rectangle(span)
  const [x, y, width, height] = box
  // Equal bounds intentionally share the same paint server across inline SVGs.
  const id = 'fit-' + box.join('-').replaceAll('.', '_')
  const region = `x="${x}" y="${y}" width="${width}" height="${height}"`
  return (
    `<defs><radialGradient id="${id}-r"><stop offset=".42" stop-color="white"/>` +
    '<stop offset=".76" stop-color="white" stop-opacity=".55"/>' +
    '<stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>' +
    `<mask id="${id}" maskUnits="userSpaceOnUse" ${region}>` +
    `<rect ${region} stroke="none" fill="url(#${id}-r)"/></mask></defs>` +
    `<g mask="url(#${id})">${art}</g>`
  )
}

function frontSvg(layer: Front, model: View, paint: Paint, contrast: boolean) {
  const { device, selected } = model
  const { pad } = device
  const { clip, fade, background, foreground } = layer
  let context = ''
  if (device.kind === 'gamepad') {
    context = '<g stroke-opacity=".76" fill="none" stroke-width="2">'
    for (const d of device.body) context += `<path fill="${paint.paper}" d="${d}"/>`
    context += device.markings.join(paint.paper) + '</g>'
  }
  for (const k of background) {
    if (pad && (k.id === 'lb' || k.id === 'rb')) {
      const active = selected.includes(k)
      context = paint.key(k, active, active || contrast ? 1 : 0.72) + context
    } else {
      const y = k.y + k.h / 2
      const crop = k.x + k.w / 2 > clip.right - 12 || y > clip.bottom - 7 || y < clip.top + 7
      context += paint.key(crop ? { ...k, legend: '' } : k, false, contrast ? 1 : pad ? 0.62 : 0.38)
    }
  }
  // Only fade contextual artwork, keeping bound inputs and labels sharp.
  let content = fade ? fadeContext(context, fade) : context
  for (const k of foreground) content += paint.key(k, true)
  const box = rectangle(clip)
  return `<svg x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" viewBox="${box.join(' ')}" overflow="hidden">${content}</svg>`
}
function leaderSvg(
  { line, size, start, end, bend, rail, projected, short }: Extract<Layer, { type: 'leader' }>,
  paint: Paint,
) {
  const sign = line.top ? -1 : 1
  const x = fmt(line.x),
    y = fmt(start)
  const via = bend === undefined ? '' : `L${fmt(line.lane)} ${fmt(bend)}`
  const vertical = fmt(end - sign * (projected ? 10 : size * 0.75))
  const path =
    `M${x} ${y}` + (short ? `V${fmt(end)}` : `${via}V${vertical}L${fmt(line.end)} ${fmt(end)}`)
  return (
    `<g fill="none"><path d="${path}" stroke="${paint.paper}" stroke-width="${projected ? 4 : 3.4}"/>` +
    `<path d="${path}" stroke-width="${projected ? 1.2 : 1.1}"/><circle cx="${x}" cy="${y}" r="2.5" fill="${paint.ink}" stroke="none"/></g>` +
    text(line.end, rail, line.label, size, 540) +
    (line.rows
      ?.map((row, i) => text(line.end, rail + size * 1.24 * (i + 1), row, size * 0.87, 440))
      .join('') ?? '')
  )
}

function serialize(layer: Layer, model: View, options: Options, paint: Paint): string {
  switch (layer.type) {
    case 'rule':
    case 'caption':
    case 'token':
      return legendSvg(layer, paint)
    case 'front':
      return frontSvg(layer, model, paint, !!options.highContrast)
    case 'projection':
      return layer.art
    case 'prompt': {
      const k = layer.key
      if (k.kind === 'stick' && joySticks(model.device.profile)) {
        return paint.key(
          { ...k, art: k.art! + text(k.w / 2, k.h / 2, k.id === 'ls' ? 'L' : 'R', 17, 580) },
          true,
        )
      }
      return paint.key(k.kind === 'stick' || k.kind === 'pad' ? { ...k, art: undefined } : k, true)
    }
    case 'text':
      return text(layer.x, layer.y, layer.value, layer.size, layer.bold)
    case 'leader':
      return leaderSvg(layer, paint)
    case 'closeup':
      return closeupSvg(layer, model, options, paint)
  }
}

export function svgDocument(
  scene: Scene,
  model: View,
  options: Options,
  paint: Paint,
  alt: string,
  hideImage: boolean,
) {
  const box = rectangle(scene.box, 5)
  const { ink, paper } = paint
  const a = options.accessibility
  const role = a?.decorative
    ? ' aria-hidden="true"'
    : ' role="img"' +
      (hideImage ? ' aria-hidden="true"' : '') +
      ' aria-label="' +
      esc(a?.label?.trim() || alt) +
      '"'
  const sizing =
    model.mode === 'list' && options.labels === false && model.device.groups.length === 1
      ? ' height="1.8em" width="' + fmt((1.8 * box[2]) / box[3]) + 'em"'
      : model.single && !model.rotating
        ? ' width="' + Math.min(340, box[2]) + '" style="max-width:100%"'
        : ''
  const pose = scene.pose
    ? ` data-yaw="${scene.pose.yaw}" data-pitch="${scene.pose.pitch}"` +
      (options.rotatable ? ' style="touch-action:pinch-zoom;user-select:none;cursor:grab"' : '')
    : ''
  let content = options.opaque
    ? `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" stroke="none" fill="${paper}"/>`
    : ''
  for (const layer of scene.layers) content += serialize(layer, model, options, paint)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg"${role}${sizing}${pose} viewBox="${box.join(' ')}"` +
    ' font-family="Inter Variable, system-ui, sans-serif" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round"' +
    ` stroke="${ink}" fill="${paper}" color="${ink}"><g aria-hidden="true">${content}</g></svg>`
  )
}
