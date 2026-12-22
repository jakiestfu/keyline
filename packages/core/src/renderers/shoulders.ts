import type { Closeup } from '../layout/shoulders.js'
import type { Options, resolveView } from '../model.js'
import { fmt } from '../projection.js'
import { angles, fadeStrength, magnification, onTable } from '../shoulders.js'
import { text, type Paint } from './input.js'

function radialMask(uid: string, view: Closeup['view'], mag: number, fade: number, flat: boolean) {
  if (!fade) return ''
  const { width: w, height: h, left: x, top: y, pair } = view
  const [fx, fy] = pair[0].center
  const region = `x="${fmt(x)}" y="${fmt(y)}" width="${fmt(w)}" height="${fmt(h)}"`
  const radius = fmt(Math.max(w, h) * (mag > 1 ? 0.53 : 0.72))
  const middle = fmt(1 - fade * (flat ? 0.65 : 0.77))
  const outer = fmt(mag > 1 ? Math.max(0, 1 - fade * 1.1) : 1 - fade)
  return (
    `<defs><radialGradient id="${uid}-r" gradientUnits="userSpaceOnUse" cx="${fmt(fx)}" cy="${fmt(fy)}" r="${radius}">` +
    `<stop offset="${flat ? '.41' : '.15'}" stop-color="white"/><stop offset="${flat ? '.72' : '.52'}" stop-color="white" stop-opacity="${middle}"/>` +
    `<stop offset="1" stop-color="white" stop-opacity="${outer}"/></radialGradient><mask id="${uid}" maskUnits="userSpaceOnUse" ${region}>` +
    `<rect stroke="none" ${region} fill="url(#${uid}-r)"/></mask></defs>`
  )
}

export function closeupSvg(
  layer: Closeup,
  model: ReturnType<typeof resolveView>,
  options: Options,
  paint: Paint,
) {
  const { focus, view, caption, captionSize, zoom } = layer
  const { width: w, height: h, left: x, top: y, pair, shell } = view
  const {
    settings,
    device: { profile },
    selected,
  } = model
  const flat = onTable(settings)
  const fade = options.highContrast || options.fade === false ? 0 : fadeStrength(settings)
  const mag = magnification(settings)
  const uid = ['pad', profile, focus, ...angles(settings), mag, fade, fmt(w), fmt(h), fmt(x), fmt(y)]
    .join('-')
    .replaceAll('.', '_')
  const mask = radialMask(uid, view, mag, fade, flat)
  const stroke = flat ? Math.max(1.45, w / 245) : Math.max(2.1, w / 238)
  const part = (id: string, shape: string, kind: string) => {
    const active = selected.some((k) => k.id === id)
    return paint.group(id, active, kind, fmt(stroke * (active ? 1.4 : 1)), shape)
  }
  let art = shell
  for (const { id, bar, lever, idle } of [...pair].reverse()) {
    const initial = paint.travel(id)
    if (bar) art += part(id[0] + 'b', bar, 'bumper')
    art += part(id, initial ? lever(initial) : idle, 'lever')
  }
  // Use identical rounded dimensions on both sides of the viewport.
  // Raw trigonometric results can differ in the last digit across engines.
  const crop = [x, y, w, h].map((value) => +value.toFixed(7))
  const viewport =
    mag === 1
      ? ''
      : `<svg overflow="hidden" x="${crop[0]}" y="${crop[1]}" width="${crop[2]}" height="${crop[3]}" viewBox="${crop.join(' ')}">`

  const position = `translate(${fmt(layer.x)} ${fmt(layer.y)}) scale(${+zoom.toFixed(9)})`
  const masked = fade ? ' mask="url(#' + uid + ')"' : ''
  return (
    `<g data-shoulder="${focus}" transform="${position}">` +
    viewport +
    mask +
    `<g stroke-width="${fmt(stroke)}"${masked}>${art}</g>` +
    (viewport ? '</svg>' : '') +
    caption
      .map((row, i) =>
        paint.label(
          text(x + w / 2, y + h + captionSize * (0.65 + 1.24 * i), row.label, captionSize, 540),
          row.action,
        ),
      )
      .join('') +
    '</g>'
  )
}
