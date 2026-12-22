import type { Options, resolveView } from '../model.js'
import type { Scene, Front, Layer } from '../layout/scene.js'
import type { Bounds } from '../layout/callouts.js'
import { fmt } from '../projection.js'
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

function frontSvg({ clip, fade, background, foreground }: Front) {
  const content = (fade ? fadeContext(background, fade) : background) + foreground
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
    paint.label(text(line.end, rail, line.label, size, 540), line.action) +
    (line.rows
      ?.map((row, i) =>
        paint.label(
          text(line.end, rail + size * 1.24 * (i + 1), row.label, size * 0.87, 440),
          row.action,
        ),
      )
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
      return frontSvg(layer)
    case 'projection':
      return layer.art
    case 'prompt':
      return paint.key(layer.key, true)
    case 'text':
      return paint.label(text(layer.x, layer.y, layer.value, layer.size), layer.action)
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
  const buttons = options.rebind && !hideImage && !a?.decorative
  const role = a?.decorative
    ? ' aria-hidden="true"'
    : (buttons ? ' role="group"' : ' role="img"') +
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
      (options.rotatable ? ' style="touch-action:pan-y pinch-zoom;user-select:none;cursor:grab"' : '')
    : ''
  let content = options.opaque
    ? `<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" stroke="none" fill="${paper}"/>`
    : ''
  for (const layer of scene.layers) content += serialize(layer, model, options, paint)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg"${role}${sizing}${pose} viewBox="${box.join(' ')}"` +
    ' font-family="Inter Variable, system-ui, sans-serif" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round"' +
    ` stroke="${ink}" fill="${paper}" color="${ink}"><g${buttons ? '' : ' aria-hidden="true"'}>${content}</g></svg>`
  )
}
