import { deck } from './devices/gamepads/layouts/deck.js'
import { handheld2 } from './devices/gamepads/layouts/handheld2.js'
import { handheld } from './devices/gamepads/layouts/handheld.js'
import { retro } from './devices/gamepads/layouts/retro.js'
import { playstation } from './devices/gamepads/layouts/playstation.js'
import { pro } from './devices/gamepads/layouts/pro.js'
import { classic } from './devices/gamepads/layouts/classic.js'
import { frontGrip, joySticks } from './thumbstick.js'
import { camera, silhouette, type Project } from './projection.js'
import { createSolid, projectSolid, type Contour, type Solid } from './solid.js'
import type { Geometry, KeyShape } from './boards.js'
import { gamepads, padSize, type Pad } from './devices/catalog.js'
import { gamepadInputs } from './devices/gamepads/inputs.js'
import type { Button } from './devices/buttons.js'
export { family } from './devices/identify.js'
export { pads, padSize, type Pad } from './devices/catalog.js'
export { buttons, extraButtons, type Button } from './devices/buttons.js'

type Controller = Geometry & { kind: 'gamepad'; solid: Solid; body: string[]; markings: string[] }
const layouts = { classic, playstation, pro, handheld, handheld2, deck, retro }
const cache = new WeakMap<object, Controller>()
const path = (d: string) => `<path d="${d}"/>`
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
const ring = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`
const symbols = [
  'M-6 -6L6 6M6 -6L-6 6',
  'M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0',
  'M-7 -7H7V7H-7Z',
  'M0 -8L8 6H-8Z',
]
const cross =
  'M-13 -44H13Q16 -44 16 -41V-16H41Q44 -16 44 -13V13Q44 16 41 16H16V41Q16 44 13 44H-13Q-16 44 -16 41V16H-41Q-44 16 -44 13V-13Q-44 -16 -41 -16H-16V-41Q-16 -44 -13 -44Z'
function createLayout(p: Pad) {
  const definition = gamepads[p]
  const keys: KeyShape[] = []
  const ps = definition.style === 'sony',
    joy = definition.detachable,
    handheld2 = definition.layout === 'handheld2',
    lite = p === 'switchLite',
    oled = p === 'switchOLED',
    deck = p === 'deck',
    sn = definition.layout === 'retro'
  const labels = new Map(gamepadInputs(definition).map((k) => [k.id, k.legend]))
  const [mm, hmm] = padSize[p]
  const width = handheld2 ? (joy ? 420 : 1088) : deck ? 1192 : oled ? 968 : lite ? 832 : joy ? 376 : 600
  const height = handheld2 ? 464 : joy ? 408 : (width * hmm) / mm

  const lift =
    definition.style === 'xbox' && definition.layout === 'classic'
      ? 17
      : ps
        ? 9
        : definition.layout === 'pro'
          ? 10
          : 0
  const yScale = handheld2 || deck || oled || joy || lite ? 1 : height / ((sn ? 265 : 400) - lift)
  const art = { body: '', fragments: [] as string[] }
  const contours: Contour[] = []
  const hull = (curve: Contour) => contours.push(curve)
  const cameraFront = camera(180, 0)
  const project: Project = (v) => {
    const [x, y, z] = cameraFront(v)
    return [x + width / 2, y, z]
  }
  // Keep circular parts circular when mapping authored outlines to their physical aspect ratio.
  const outline = (d: string) =>
    (art.body += `<g transform="scale(1 ${yScale}) translate(0 ${-lift})">${path(d)}</g>`)
  const add = (
    id: Button,
    x: number,
    y: number,
    w: number,
    h = w,
    kind: KeyShape['kind'] = 'circle',
    art?: string,
  ) => {
    const k: KeyShape = {
      id,
      legend: labels.get(id)!,
      x: x - w / 2,
      y: (y - lift) * yScale - h / 2,
      w,
      h,
      kind,
      art,
    }
    keys.push(k)
    return k
  }
  const circle = (x: number, y: number, r: number) => (art.body += ring(x, (y - lift) * yScale, r))
  // Keep the shape data cached, leaving a slot for the current paper color at each socket.
  const socket = (x: number, y: number, r: number) => {
    art.fragments.push(art.body + '<circle fill="')
    art.body = `" cx="${x}" cy="${(y - lift) * yScale}" r="${r}"/>`
  }
  const stick = (id: 'ls' | 'rs', x: number, y: number, r: number, bezel = 9) => {
    socket(x, y, r + bezel)
    add(
      id,
      x,
      y,
      2 * r,
      2 * r,
      'stick',
      ring(r, r, r) + (joySticks(p) ? frontGrip(r) : ring(r, r, r - 4)),
    )
  }
  const face = (x: number, y: number, d: number, r: number) => {
    const ids = ['south', 'east', 'west', 'north'] as const
    ids.forEach((id, i) => {
      const art =
        ps && definition.legends?.[id] === undefined
          ? ring(r, r, r) +
            `<g transform="translate(${r} ${r}) scale(${r / 17})" stroke="currentColor" fill="none">${path(symbols[i])}</g>`
          : undefined
      add(
        id,
        x + [0, d, -d, 0][i] * (sn ? 1.12 : 1),
        y + ([d, 0, 0, -d][i] * (sn ? 0.87 : 1)) / yScale,
        r * 2,
        r * 2,
        'circle',
        art,
      )
    })
  }
  const dpad = (
    x: number,
    y: number,
    r = 44,
    style: 'cross' | 'split' | 'dish' | 'buttons' = 'cross',
  ) => {
    const ids = ['up', 'right', 'down', 'left'] as const
    const factor = r / 44
    const transform = `translate(${x} ${(y - lift) * yScale}) scale(${factor})`
    if (style === 'cross' || style === 'dish') {
      const d =
        style === 'cross'
          ? cross
          : 'M-17 -42H17L42 -17V17L17 42H-17L-42 17V-17Z M-17 -42V-17H-42M42 -17H17V-42M17 42V17H42M-42 17H-17V42'
      art.body += `<g transform="${transform}">${path(d)}</g>`
    }
    ids.forEach((id, i) => {
      const d = (style === 'buttons' ? 31 : 28) * factor,
        t = style === 'buttons' ? 12.5 * factor : 16 * factor
      const cap =
        style === 'split'
          ? 'M-12 -15H12Q15 -15 15 -12V3L0 16L-15 3V-12Q-15 -15 -12 -15Z'
          : 'M-14 -13H14V10L0 21L-14 10Z'
      const stroke = style === 'split' ? '' : 'stroke="none"'
      const art =
        style === 'buttons'
          ? undefined
          : `<g transform="translate(${t} ${t}) rotate(${i * 90}) scale(${factor})">` +
            `<path d="${cap}" ${stroke}/><path d="M-4 -2L0 -6L4 -2" stroke="currentColor" fill="none"/></g>`
      add(
        id,
        x + [0, d, 0, -d][i],
        y + [-d, 0, d, 0][i] / yScale,
        t * 2,
        t * 2,
        style === 'buttons' ? 'circle' : 'pad',
        art,
      )
    })
  }
  const menus = (
    x: number,
    y: number,
    w: number,
    h: number,
    homeY: number,
    homeSize: number,
    homeX = width / 2,
  ) => {
    const old = p === 'dualshock3'
    add('select', x, y, w, h, 'pill')
    add(
      'start',
      width - x,
      y,
      w,
      h,
      'pill',
      old ? path('M0 0L' + w + ' ' + h / 2 + 'L0 ' + h + 'Z') : undefined,
    )
    if (deck) add('home', homeX, homeY, 64, homeSize, 'pill')
    else add('home', homeX, homeY, homeSize)
  }
  const shoulders = (x: number, w: number, low: number, span = 0.63) => {
    for (const right of [false, true]) {
      const a = right ? width - x : x
      const bump = low - lift
      add(right ? 'rt' : 'lt', a, lift + bump / 2 / yScale, w * span, bump, 'trigger')
      add(right ? 'rb' : 'lb', a, lift + bump / 2 / yScale, w, bump, 'pill')
    }
  }
  return {
    p,
    definition,
    width,
    height,
    yScale,
    lift,
    joy,
    lite,
    oled,
    hull,
    outline,
    art,
    box,
    ring,
    path,
    circle,
    stick,
    dpad,
    face,
    menus,
    add,
    shoulders,
    keys,
    contours,
    project,
  }
}
export type Layout = ReturnType<typeof createLayout>

export function gamepad(p: Pad): Controller {
  const definition = gamepads[p]
  const cached = cache.get(definition)
  if (cached) return cached
  const layout = createLayout(p)
  layouts[definition.layout](layout)
  const { width, height, keys, contours, project, yScale, lift, art } = layout
  const solid = createSolid(p, width, contours, yScale, lift, keys)
  // The opaque face hides the rear levers and the lower part of each bumper.
  const body = solid.hulls.map((h) => silhouette(projectSolid(h, project)))
  const markings = [...art.fragments, art.body]
  for (const k of keys) {
    if (k.id === 'lb' || k.id === 'rb') {
      const offset: Project = (p) => {
        const [x, y, z] = project(p)
        return [x - k.x, y - k.y, z]
      }
      k.art = path(silhouette(projectSolid(solid.bumpers[k.id], offset)))
    }
    const part = solid.controls.find((c) => c.id === k.id)
    if (part) {
      const [x, y] = project(part.center)
      // The axial silhouette of a turned cap is a circle. Recover its
      // radius from the widest ring to keep the SVG arc mathematically exact.
      if (part.mesh) {
        const radius = Math.max(...part.mesh.map((row) => Math.abs(project(row[0])[0] - x)))
        k.w = k.h = +(2 * radius).toFixed(4)
      }
      k.x = x - k.w / 2
      k.y = y - k.h / 2
    }
  }
  const result: Controller = { kind: 'gamepad', keys, width, height, body, markings, solid }
  cache.set(definition, result)
  return result
}
