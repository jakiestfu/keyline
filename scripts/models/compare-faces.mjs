// Run after pnpm libs. The two packs must be rendered in this order because
// the optional mesh entry registers its loader for the rest of the process.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
import { pads, padSize } from 'keyline-ui'
import { gamepad } from '../../packages/core/dist/pads.js'
import { model } from '../../packages/core/dist/models.js'
import { projectedBounds } from '../../packages/core/dist/geometry/surfaces.js'
import { traceModel } from '../../packages/core/dist/hidden.js'
import { camera } from '../../packages/core/dist/projection.js'

const views = [
  ['Front', 180, 0],
  ['Oblique', 157, -32],
  ['Upper', 203, 43],
  ['South · 2.8×', 180, -90],
]
const rows = new Map()
for (const pack of ['light', 'detail']) {
  if (pack === 'detail') await import('keyline-ui/meshes')
  for (const [pad, name] of Object.entries(pads)) {
    const { width, height, keys } = gamepad(pad)
    const device = model(pad, width, height, keys)
    const mm = padSize[pad][1] / height
    const faces = device.parts.filter((p) => p.name === 'face')
    const south = keys.find((k) => k.id === 'south')
    const diameter = +(south.w * mm).toFixed(2)
    const rise = +(south.faceHeight * mm).toFixed(2)
    if (pack === 'light') rows.set(pad, [`<b>${name}<small>Ø ${diameter} · ↑ ${rise} mm</small></b>`])
    for (const [, yaw, pitch] of views) {
      const p = camera(yaw, pitch)
      const solo = pitch === -90
      const parts = solo ? faces.filter((q) => q.id === 'south') : faces
      const scene = solo ? { ...device, parts, lines: [] } : device
      const { controls, shell } = traceModel(
        scene,
        p,
        p,
        keys,
        p([0, 0, -1])[2],
        p([0, -1, 0])[2],
        () => 0,
      )
      const { left, right, top, bottom } = projectedBounds(parts.flatMap((part) => part.points.map(p)))
      const w = (solo ? 17 : 48) / mm,
        h = w * 0.8
      const bounds = [(left + right - w) / 2, (top + bottom - h) / 2, w, h].join(' ')
      const art = controls.map(({ shape }) => shape).join('')
      rows
        .get(pad)
        .push(
          `<svg viewBox="${bounds}">${shell}<g stroke-width="${solo ? 0.65 : 1.45}">${art}</g></svg>`,
        )
    }
  }
}
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 340 }, deviceScaleFactor: 2 })
  const headings = views
    .map(([view]) => `<span>${view}</span>`)
    .join('')
    .repeat(2)
  const body = Array.from(rows.values(), (row) => `<section>${row.join('')}</section>`).join('')
  await page.setContent(`<style>
    body{margin:0;font:14px system-ui;background:#faf9f5;color:#161616}
    section{display:flex;align-items:center;border-bottom:1px solid #dedede}
    b{padding-left:14px;width:144px;font-weight:550}
    small{display:block;color:#605f56;font-size:12px;margin-top:6px;font-weight:400}
    header{background:#171717;color:white;font-weight:600}
    svg,span{width:160px;text-align:center}
    svg{height:128px;stroke:#161616;fill:#faf9f5;stroke-linejoin:round;stroke-linecap:round;text-anchor:middle}
    span{padding:10px 0}
    section>*:nth-child(6){border-left:1px solid #ccc}
    strong{width:640px;padding:14px 0;text-align:center;font-size:16px}
  </style>
  <header>
    <section><b>Face buttons</b><strong>Lightweight</strong><strong>Detailed</strong></section>
    <section><b>Diameter · rise</b>${headings}</section>
  </header>${body}`)
  mkdirSync('artifacts', { recursive: true })
  await page.screenshot({ path: 'artifacts/face-buttons.png', fullPage: true })
} finally {
  await browser.close()
}
