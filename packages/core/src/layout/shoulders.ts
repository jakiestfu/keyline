import type { resolveView } from '../model.js'
import { shoulder, type TriggerId } from '../shoulders.js'
import { extent, type Bounds, type Caption } from './callouts.js'

export type Closeup = {
  type: 'closeup'
  focus: TriggerId
  view: ReturnType<typeof shoulder>
  x: number
  y: number
  zoom: number
  caption: Caption[]
  captionSize: number
}

// Fit the shoulder row to the device or render at native size in isolation.
export function closeups(
  viewModel: ReturnType<typeof resolveView>,
  box: Bounds,
  scale: number,
  labels: boolean,
  pressed?: readonly string[],
): Closeup[] {
  const {
    device: { profile, groups },
    shoulders,
    isolated,
    settings,
  } = viewModel
  const { left, right, top, bottom } = box
  const captions = shoulders.map((id) => {
    if (!labels) return []
    const rows: Caption[] = []
    for (const g of groups) {
      const key = g.keys.find((k) => k.id === id || k.id === id[0] + 'b')
      if (!key) continue
      if (g.group && !rows.some((r) => r.label === g.group)) rows.push({ label: g.group })
      rows.push({ action: g.id, label: key.legend + ' · ' + g.label })
      if (g.sublabel) rows.push({ label: g.sublabel })
    }
    return rows
  })
  const views = shoulders.map((id) => shoulder(profile, id, settings, pressed))
  const { width: w, height: h } = views[0]
  const zoom = isolated
    ? 1
    : Math.min(
        (right - left) / (w * (shoulders.length === 1 ? 1.7 : 2.1)),
        (shoulders.length === 1 ? 264 : 245) / h,
      )
  const captionSize =
    scale * (isolated ? Math.max(15, w / 24) : Math.max(15, Math.min(23, (right - left) / 36)) / zoom)
  const cell = Math.max(w, ...captions.flat().map((c) => extent(c.label, captionSize) + 22)) * zoom
  const center = (left + right) / 2
  const gap = shoulders.length === 2 ? Math.max(cell, (right - left) * 0.51) : 0
  const lines = Math.max(...captions.map((rows) => rows.length))
  const rowHeight = (h + (lines ? captionSize * (1.75 + 1.24 * (lines - 1)) : 0)) * zoom
  const below = settings.placement === 'below' && !isolated
  const rowStart = below ? bottom : top - rowHeight

  const row = shoulders.map((focus, i): Closeup => {
    // Keep both cameras in the same coordinate scale even for an asymmetric crop.
    const view = { ...views[i], width: w, height: h }
    const position = center + (i - (shoulders.length - 1) / 2) * gap
    box.left = Math.min(box.left, position - cell / 2)
    box.right = Math.max(box.right, position + cell / 2)
    return {
      type: 'closeup',
      focus,
      view,
      zoom,
      caption: captions[i],
      captionSize,
      x: position - (view.left + w / 2) * zoom,
      y: rowStart - view.top * zoom,
    }
  })
  if (below) box.bottom += rowHeight
  else box.top = rowStart
  return row
}
