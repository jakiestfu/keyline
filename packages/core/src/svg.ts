import { joySticks } from './thumbstick.js'
import {
  shoulder,
  recess,
  pressure,
  angles,
  onTable,
  magnification,
  fadeStrength,
  type TriggerId,
} from './shoulders.js'
import { resolve, type Source, type Options, type Group } from './model.js'
import { orbit } from './orbit.js'
import { fmt } from './projection.js'
import type { KeyShape } from './boards.js'

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}
const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, (c) => entities[c])
const fixed = (n: number) => +n.toFixed(2)
const cx = (k: KeyShape) => k.x + k.w / 2,
  cy = (k: KeyShape) => k.y + k.h / 2
const text = (x: number, y: number, s: string, size: number, bold = 500) =>
  '<text x="' +
  fixed(x) +
  '" y="' +
  fixed(y) +
  '" dy=".34em" font-size="' +
  fixed(size) +
  '" font-weight="' +
  bold +
  '" fill="currentColor" stroke="none">' +
  esc(s) +
  '</text>'
const extent = (s: string, size: number) =>
  Math.max(
    1,
    [...s].reduce((n, c) => n + (/[MW@]|[^\x00-\xff]/.test(c) ? 1 : 0.61), 0),
  ) * size
function key(k: KeyShape, bound: boolean, opacity: number) {
  const { w, h, kind, id } = k,
    x = w / 2,
    y = h / 2,
    pad = !!kind
  const r = kind === 'pill' ? y : kind === 'pad' ? 5 : kind === 'trigger' ? 10 : Math.min(8, h / 4)
  const gap = pad ? 0 : 2.8
  const shape =
    k.shape === 'iso'
      ? '<path d="M11 3H67Q75 3 75 11V93Q75 101 67 101H24Q16 101 16 93V51H11Q3 51 3 43V11Q3 3 11 3Z"/>'
      : kind === 'circle' || kind === 'stick'
        ? '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="' +
          x +
          '"/>' +
          (kind === 'stick'
            ? '<circle cx="' + x + '" cy="' + y + '" r="' + (x - 5) + '" stroke-width="1"/>'
            : '')
        : '<rect x="' +
          gap +
          '" y="' +
          gap +
          '" width="' +
          fixed(w - gap * 2) +
          '" height="' +
          fixed(h - gap * 2) +
          '" rx="' +
          r +
          '"/>'
  const font = Math.min(h * 0.5, pad ? 17 : 19, (w - 2 * gap - 7) / extent(k.legend, 1))
  const name = kind === 'stick' ? (id === 'ls' ? 'L' : 'R') : k.legend
  return (
    '<g data-input="' +
    id +
    '"' +
    (bound ? ' data-bound=""' : '') +
    (kind ? ' data-kind="' + kind + '"' : '') +
    ' transform="translate(' +
    fixed(k.x) +
    ' ' +
    fixed(k.y) +
    ')" data-opacity="' +
    fixed(opacity) +
    '" opacity="' +
    fixed(opacity) +
    '" stroke-width="' +
    (bound ? 1.65 : 1.05) +
    '">' +
    (k.art ?? shape + text(x, y, name, font, bound ? 580 : 450)) +
    '</g>'
  )
}
function bounds(keys: KeyShape[]) {
  return {
    left: Math.min(...keys.map((k) => k.x)),
    right: Math.max(...keys.map((k) => k.x + k.w)),
    top: Math.min(...keys.map((k) => k.y)),
    bottom: Math.max(...keys.map((k) => k.y + k.h)),
  }
}
type Callout = {
  x: number
  y: number
  lane: number
  end: number
  top: boolean
  label: string
  width: number
}
function leaders(groups: Group[], middle: number, size: number, keys: KeyShape[]) {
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
// Use an ellipse around the uncropped selection. Clamping the viewport at a
// device edge must not pull the center of the fade away from the binding.
function fadeContext(art: string, span: ReturnType<typeof bounds>, margin: number) {
  const box = [
    span.left - margin,
    span.top - margin,
    span.right - span.left + 2 * margin,
    span.bottom - span.top + 2 * margin,
  ].map(fixed)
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

function paint(s: string) {
  if (!/^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$|^[a-z]+$/i.test(s))
    throw Error('Use a hex or named color.')
  return s
}
export function renderSvg(controls: Source, options: Options = {}): string {
  const device = resolve(controls, options)
  const { keys, width, height, body, groups, pad, profile } = device
  const rotating = !!(options.rotatable || options.rotation || device.joyCon)
  const ink = paint(options.ink ?? '#17181a'),
    paper = paint(options.paper ?? '#ffffff')
  const selected = groups.flatMap((g) => g.keys),
    bound = new Set(selected)
  let content = '',
    left = 0,
    top = 0,
    right = width,
    bottom = height
  const labels = options.labels !== false
  const mode = options.mode ?? 'fitted'
  const single = mode === 'single'
  const settings = options.triggers ?? {}
  const shoulders = (['lt', 'rt'] as const).filter((id) => {
    const used = selected.some((k) => k.id === id || k.id === id[0] + 'b')
    if (rotating || !pad || settings.view === 'front') return false
    if (single || settings.display === 'bound') return used
    if (settings.display === 'both') return true
    if (settings.focus) return settings.focus === 'both' || settings.focus === id
    if (settings.display === 'only')
      return used || !selected.some((k) => ['lt', 'rt', 'lb', 'rb'].includes(k.id))
    return used
  })
  const detailIds = new Set<string>(shoulders.flatMap((id) => [id, id[0] + 'b']))
  const isolated =
    shoulders.length > 0 &&
    (single ||
      settings.display === 'only' ||
      (mode === 'fitted' && selected.length > 0 && selected.every((k) => detailIds.has(k.id))))
  const label =
    (isolated ? groups.filter((g) => g.keys.some((k) => detailIds.has(k.id))) : groups)
      .map(
        (g) =>
          g.label +
          ' — ' +
          g.parts.map((k) => (typeof k === 'string' ? k : k.legend || k.id)).join(g.join),
      )
      .join(', ') || (isolated ? 'Shoulder buttons' : 'No bindings for this device')
  const notes = groups
    .filter((g) => g.missing.length)
    .map((g) => g.label + ' · ' + g.missing.join(g.join))
  if (!groups.length && !isolated) notes.push(label)
  let pose = ''
  if (rotating && (!single || pad || bound.size)) {
    const caps = single && !pad
    // Preserve the layout's key sizes and spacing around the selection's own pivot.
    const selection = caps ? bounds(selected) : undefined
    const scene = orbit(device, options, key, paper, selection)
    pose =
      ` data-yaw="${scene.yaw}" data-pitch="${scene.pitch}"` +
      (options.rotatable ? ' style="touch-action:none;user-select:none;cursor:grab"' : '')
    content = scene.art
    // Reserve the frontal footprint, expanding only for foreshortened corners.
    const w = selection ? selection.right - selection.left : (scene.width ?? width)
    const h = selection ? selection.bottom - selection.top : height
    const margin = caps ? 0 : 9
    const half = Math.max(w / 2 + margin * 2, -scene.box.x + margin, scene.box.x + scene.box.w + margin)
    const vertical = Math.max(
      h / 2 + (caps ? 0 : 20),
      -scene.box.y + margin,
      scene.box.y + scene.box.h + margin,
    )
    left = -half
    right = half
    top = -vertical
    bottom = vertical
    const projectGroups = groups.map((g) => ({
      ...g,
      keys: g.keys.flatMap((k) => scene.visible.get(k.id) ?? []),
    }))
    const size = Math.max(15, Math.min(24, w / 39))
    const lines = labels ? leaders(projectGroups, 0, size, [...scene.visible.values()]) : []
    for (const l of lines) {
      const sign = l.top ? -1 : 1
      const y = sign * (vertical + size * 1.5),
        end = y - sign * size * 0.9
      const d = caps
        ? 'M' + [l.x, l.y].map(fmt).join(' ') + 'V' + fmt(end)
        : 'M' +
          [l.x, l.y].map(fmt).join(' ') +
          'L' +
          [l.lane, l.y + sign * 12].map(fmt).join(' ') +
          'V' +
          fmt(end - sign * 10) +
          'L' +
          [l.end, end].map(fmt).join(' ')
      content +=
        `<g fill="none"><path d="${d}" stroke="${paper}" stroke-width="4"/><path d="${d}" stroke-width="1.2"/><circle cx="${fmt(l.x)}" cy="${fmt(l.y)}" r="2.5" fill="${ink}" stroke="none"/></g>` +
        text(l.end, y, l.label, size, 540)
      left = Math.min(left, l.end - l.width / 2)
      right = Math.max(right, l.end + l.width / 2)
    }
    if (labels) {
      top -= size * 2.5
      bottom += size * 2.5
    }
  } else if (isolated) {
    bottom = top = 0
    right = 0
  } else if (single && groups.length) {
    const g = groups[0]
    const spatial = g.join === ' ' && g.keys.length > 1 && !g.missing.length
    notes.length = 0
    right = 0
    bottom = 52
    if (spatial) {
      const b = bounds(g.keys)
      content = g.keys.map((k) => key({ ...k, x: k.x - b.left, y: k.y - b.top }, true, 1)).join('')
      right = b.right - b.left
      bottom = b.bottom - b.top
    } else
      for (const [i, k] of g.parts.entries()) {
        if (i) {
          content += text(right + 17, 26, g.join, 15)
          right += 34
        }
        if (typeof k === 'string') {
          const w = extent(k, 16) + 10
          content += text(right + w / 2, 26, k, 16)
          right += w
        } else {
          if (pad && detailIds.size === 0 && ['lt', 'lb', 'rt', 'rb'].includes(k.id)) {
            content += text(right + 18, 26, k.legend, 18, 600)
            right += 36
            continue
          }
          const w = k.kind ? k.w : Math.min(120, k.w)
          content += key(
            {
              ...k,
              art:
                k.kind === 'stick' && pad && joySticks(profile)
                  ? k.art! + text(k.w / 2, k.h / 2, k.id === 'ls' ? 'L' : 'R', 17, 580)
                  : k.kind === 'stick' || k.kind === 'pad'
                    ? undefined
                    : k.art,
              x: right,
              y: (52 - k.h) / 2,
              w,
            },
            true,
            1,
          )
          top = Math.min(top, (52 - k.h) / 2)
          bottom = Math.max(bottom, (52 + k.h) / 2)
          right += w
        }
      }
    if (labels) {
      const length = extent(g.label, 18)
      content += text(right + 10 + length / 2, (bottom + top) / 2, g.label, 18)
      right += length + 18
    }
  } else {
    const front = selected.filter((k) => k.kind !== 'trigger' && !detailIds.has(k.id))
    const fit = mode === 'fitted' && front.length > 0
    const b = fit ? bounds(front) : { left, top, right, bottom }
    const margin = pad ? 97 : 65
    if (fit) {
      left = Math.max(0, b.left - margin)
      right = Math.min(width, b.right + margin)
      top = Math.max(0, b.top - margin)
      bottom = Math.min(height, b.bottom + margin)
    }
    const size = Math.max(14, Math.min(25, (right - left) / 39))
    const mainGroups = groups.filter(
      (g) => !g.keys.some((k) => detailIds.has(k.id) || k.kind === 'trigger'),
    )
    const lines = labels
      ? leaders(mainGroups, fit ? (b.top + b.bottom) / 2 : height / 2, size, keys)
      : []
    let background = body
      ? '<g stroke-opacity=".76" fill="none" stroke-width="2">' +
        body.replaceAll('data-socket=""', 'fill="' + paper + '"') +
        '</g>'
      : ''
    for (const k of keys) {
      if (k.x > right || k.y > bottom || k.x + k.w < left || k.y + k.h < top) continue
      if (k.kind === 'trigger') continue
      if (k.id === 'lb' || k.id === 'rb') {
        background = key(k, bound.has(k), bound.has(k) ? 1 : 0.72) + background
        continue
      }
      if (bound.has(k)) {
        content += key(k, true, 1)
        continue
      }
      const opacity = pad ? 0.62 : 0.38
      background += key(
        cx(k) > right - 12 || cy(k) > bottom - 7 || cy(k) < top + 7 ? { ...k, legend: '' } : k,
        false,
        opacity,
      )
    }
    // Keep bound keys and their callouts at full contrast, including corners
    // of widely separated clusters that lie outside the context ellipse.
    if (fit) background = fadeContext(background, b, margin)
    const clip = [left, top, right - left, bottom - top].map(fixed)
    content =
      '<svg x="' +
      clip[0] +
      '" y="' +
      clip[1] +
      '" width="' +
      clip[2] +
      '" height="' +
      clip[3] +
      '" viewBox="' +
      clip.join(' ') +
      '" overflow="hidden">' +
      background +
      content +
      '</svg>'
    const railTop = top - size * 2,
      railBottom = bottom + size * 2
    for (const l of lines) {
      const sign = l.top ? -1 : 1,
        rail = l.top ? railTop : railBottom
      const start = l.y + sign * (pad ? 0 : -2.5),
        end = rail - sign * size * 0.88
      const bend =
        l.lane === l.x
          ? ''
          : 'L' + fixed(l.lane) + ' ' + fixed(start + sign * Math.min(16, Math.abs(end - start) / 2))
      const path =
        'M' +
        fixed(l.x) +
        ' ' +
        fixed(start) +
        bend +
        'V' +
        fixed(end - sign * size * 0.75) +
        'L' +
        fixed(l.end) +
        ' ' +
        fixed(end)
      content +=
        '<g fill="none"><path d="' +
        path +
        '" stroke="' +
        paper +
        '" stroke-width="3.4"/><path d="' +
        path +
        '" stroke-width="1.1"/><circle cx="' +
        fixed(l.x) +
        '" cy="' +
        fixed(start) +
        '" r="2.5" fill="' +
        ink +
        '" stroke="none"/></g>' +
        text(l.end, rail, l.label, size, 540)
      left = Math.min(left, l.end - l.width / 2)
      right = Math.max(right, l.end + l.width / 2)
      top = Math.min(top, rail - size * 0.8)
      bottom = Math.max(bottom, rail + size * 0.8)
    }
  }
  if (shoulders.length) {
    const captions = shoulders.map((id) =>
      labels
        ? groups
            .filter((g) => g.keys.some((k) => k.id === id || k.id === id[0] + 'b'))
            .map((g) => g.keys[0].legend + ' · ' + g.label)
            .join(' / ')
        : '',
    )
    const views = shoulders.map((id) => shoulder(profile, id, settings))
    const { width: w, height: h } = views[0]
    const zoom = isolated
      ? 1
      : Math.min(
          (right - left) / (w * (shoulders.length === 1 ? 1.7 : 2.1)),
          (shoulders.length === 1 ? 264 : 245) / h,
        )
    const captionSize = isolated
      ? Math.max(15, w / 24)
      : Math.max(15, Math.min(23, (right - left) / 36)) / zoom
    const cell = Math.max(w, ...captions.map((c) => extent(c, captionSize) + 22)) * zoom
    const center = (left + right) / 2
    const gap = shoulders.length === 2 ? Math.max(cell, (right - left) * 0.51) : 0
    const rowHeight = (h + (captions.some(Boolean) ? captionSize * 1.75 : 0)) * zoom
    const below = settings.placement === 'below' && !isolated
    const rowStart = below ? bottom : top - rowHeight
    shoulders.forEach((focus, i) => {
      const { left: x, top: y, shell, pair } = views[i]
      const position = center + (i - (shoulders.length - 1) / 2) * gap
      const [fx, fy] = pair[0].center
      const fade = fadeStrength(settings)
      const mag = magnification(settings)
      const uid = ['pad', profile, focus, ...angles(settings), mag, fade, fmt(w), fmt(h), fmt(x), fmt(y)]
        .join('-')
        .replaceAll('.', '_')
      const mask = fade
        ? '<defs><radialGradient id="' +
          uid +
          '-r" gradientUnits="userSpaceOnUse" cx="' +
          fmt(fx) +
          '" cy="' +
          fmt(fy) +
          '" r="' +
          fmt(mag > 1 ? Math.max(w, h) * 0.53 : Math.max(w, h) * 0.72) +
          '"><stop offset="' +
          (onTable(settings) ? '.41' : '.15') +
          '" stop-color="white"/><stop offset="' +
          (onTable(settings) ? '.72' : '.52') +
          '" stop-color="white" stop-opacity="' +
          fmt(1 - fade * (onTable(settings) ? 0.65 : 0.77)) +
          '"/><stop offset="1" stop-color="white" stop-opacity="' +
          fmt(mag > 1 ? Math.max(0, 1 - fade * 1.1) : 1 - fade) +
          '"/></radialGradient><mask id="' +
          uid +
          '" maskUnits="userSpaceOnUse" x="' +
          fmt(x) +
          '" y="' +
          fmt(y) +
          '" width="' +
          fmt(w) +
          '" height="' +
          fmt(h) +
          '"><rect stroke="none" x="' +
          fmt(x) +
          '" y="' +
          fmt(y) +
          '" width="' +
          fmt(w) +
          '" height="' +
          fmt(h) +
          '" fill="url(#' +
          uid +
          '-r)"/></mask></defs>'
        : ''
      const stroke = onTable(settings) ? Math.max(1.45, w / 245) : Math.max(2.1, w / 238)
      const part = (id: string, shape: string, kind: string) => {
        const active = selected.some((k) => k.id === id)
        return (
          '<g data-input="' +
          id +
          '"' +
          (active ? ' data-bound=""' : '') +
          ' data-kind="' +
          kind +
          '" data-opacity="1" opacity="1" stroke-width="' +
          fmt(stroke * (active ? 1.4 : 1)) +
          '">' +
          shape +
          '</g>'
        )
      }
      let art = shell
      for (const { id, bar, opening, lever, idle } of [...pair].reverse()) {
        const initial = pressure(id, settings, options.pressed?.includes(id))
        const clip = uid + '-' + id
        art +=
          recess(clip, opening, part(id, initial ? lever(initial) : idle, 'lever')) +
          part(id[0] + 'b', bar, 'bumper')
      }
      // Use identical rounded dimensions on both sides of the viewport.
      // Raw trigonometric results can differ in the last digit across engines.
      const crop = [x, y, w, h].map((value) => +value.toFixed(7))
      const viewport =
        mag === 1
          ? ''
          : `<svg overflow="hidden" x="${crop[0]}" y="${crop[1]}" width="${crop[2]}" height="${crop[3]}" viewBox="${crop.join(' ')}">`
      content +=
        '<g data-shoulder="' +
        focus +
        '" transform="translate(' +
        fixed(position - (x + w / 2) * zoom) +
        ' ' +
        fixed(rowStart - y * zoom) +
        ') scale(' +
        +zoom.toFixed(9) +
        ')">' +
        viewport +
        mask +
        '<g stroke-width="' +
        fmt(stroke) +
        '"' +
        (fade ? ' mask="url(#' + uid + ')"' : '') +
        '>' +
        art +
        '</g>' +
        (viewport ? '</svg>' : '') +
        (captions[i] ? text(x + w / 2, y + h + captionSize * 0.65, captions[i], captionSize, 540) : '') +
        '</g>'
      left = Math.min(left, position - cell / 2)
      right = Math.max(right, position + cell / 2)
    })
    if (below) bottom += rowHeight
    else top = rowStart
  }
  for (const note of notes) {
    const w = extent(note, 16),
      center = (right + left) / 2
    content += text(center, bottom + 18, note, 16)
    left = Math.min(left, center - w / 2)
    right = Math.max(right, center + w / 2)
    bottom += 36
  }
  const box = [left - 5, top - 5, right - left + 10, bottom - top + 10].map(fixed)
  const view = box.join(' ')
  if (pad)
    content = content.replace(
      /data-input="([lr]t)"/g,
      (match, id: TriggerId) =>
        match + ' data-travel="' + pressure(id, settings, options.pressed?.includes(id)) + '"',
    )
  const pressed = new Set(options.pressed)
  if (pad) for (const id of ['lt', 'rt'] as TriggerId[]) if (pressure(id, settings) > 0) pressed.add(id)
  if (pressed.size) {
    content = content.replace(/<g data-input="([^"]+)"([^>]*?) opacity="[^"]+"/g, (all, id, attrs) =>
      pressed.has(id)
        ? '<g data-input="' +
          id +
          '"' +
          attrs +
          ' opacity="1" data-pressed="" fill="' +
          ink +
          '" color="' +
          paper +
          '"'
        : all,
    )
  }
  if (options.opaque)
    content =
      '<rect x="' +
      box[0] +
      '" y="' +
      box[1] +
      '" width="' +
      box[2] +
      '" height="' +
      box[3] +
      '" stroke="none" fill="' +
      paper +
      '"/>' +
      content
  const sizing =
    single && !rotating ? ' width="' + Math.min(340, box[2]) + '" style="max-width:100%"' : ''
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" role="img"' +
    sizing +
    pose +
    ' aria-label="' +
    esc(label) +
    '" viewBox="' +
    view +
    '" font-family="Inter Variable, system-ui, sans-serif" text-anchor="middle" stroke-linejoin="round" stroke-linecap="round" stroke="' +
    ink +
    '" fill="' +
    paper +
    '" color="' +
    ink +
    '"><title>' +
    esc(label) +
    '</title>' +
    content +
    '</svg>'
  )
}
