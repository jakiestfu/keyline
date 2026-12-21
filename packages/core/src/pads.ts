import { directions } from './geometry/rocker.js'
import { rim, split } from './geometry/rocker-profile.js'
import { smooth } from './projection.js'
import { deck } from './devices/gamepads/layouts/deck.js'
import { handheld2 } from './devices/gamepads/layouts/handheld2.js'
import { handheld } from './devices/gamepads/layouts/handheld.js'
import { retro } from './devices/gamepads/layouts/retro.js'
import { playstation } from './devices/gamepads/layouts/playstation.js'
import { pro } from './devices/gamepads/layouts/pro.js'
import { classic } from './devices/gamepads/layouts/classic.js'
import { thumbstick } from './thumbstick.js'
import { createSolid, type Contour, type Solid } from './solid.js'
import type { Geometry, KeyShape } from './boards.js'
import { gamepads, padSize, type Pad } from './devices/catalog.js'
import { gamepadInputs } from './devices/gamepads/inputs.js'
import type { Button } from './devices/buttons.js'
export { family } from './devices/identify.js'
export { pads, padSize, type Pad } from './devices/catalog.js'
export { buttons, extraButtons, type Button } from './devices/buttons.js'

type Controller = Geometry & { kind: 'gamepad'; solid: Solid }
const layouts = { classic, playstation, pro, handheld, handheld2, deck, retro }
const cache = new WeakMap<object, Controller>()
const path = (d: string) => `<path d="${d}"/>`
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`
const ring = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}"/>`
const detail = (art: string) => '<g stroke="currentColor" fill="none">' + art + '</g>'
const symbols = [
  'M-6 -6L6 6M6 -6L-6 6',
  'M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0',
  'M-7 -7H7V7H-7Z',
  'M0 -8L8 6H-8Z',
]
// Compact prompts use the same cap profiles as the projected controls.
const outline = (points: readonly (readonly [number, number])[]) =>
  path(
    smooth(
      points.map(([x, y]) => [x, y, 0]),
      true,
    ),
  )
const cross = outline(rim)
const disc = ring(0, 0, 44) + path('M-15 -41V-15H-41M41 -15H15V-41M15 41V15H41M-41 15H-15V41')
const wedge = outline(split)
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
  const contours: Contour[] = []
  const hull = (curve: Contour) => contours.push(curve)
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
  const stick = (id: 'ls' | 'rs', x: number, y: number, r: number) => {
    add(
      id,
      x,
      y,
      2 * r,
      2 * r,
      'stick',
      ring(r, r, r) +
        detail(
          path(
            thumbstick(p, [r, r, 0], r)
              .grip.map((row) => smooth(row))
              .join(''),
          ),
        ),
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
      const key = add(
        id,
        x + [0, d, -d, 0][i] * (sn ? 1.12 : 1),
        y + ([d, 0, 0, -d][i] * (sn ? 0.87 : 1)) / yScale,
        r * 2,
        r * 2,
        'circle',
        art,
      )
      if (art) key.symbol = symbols[i]
    })
  }
  const dpad = (x: number, y: number, r = 44, style: KeyShape['dpad'] = 'cross') => {
    const factor = r / 44
    const round = style === 'buttons'
    const sony = style === 'split'
    directions.forEach((id, i) => {
      const d = (round ? 31 : sony ? 25 : 28) * factor
      const t = (round ? 12.5 : 16) * factor
      const key = add(
        id,
        x + [0, d, 0, -d][i],
        y + [-d, 0, d, 0][i] / yScale,
        t * 2,
        t * 2,
        round ? 'circle' : 'pad',
      )
      key.dpad = style
      // Xbox and Deck have blank rockers. Only annotate bound directions.
      key.unmarked = definition.style === 'xbox'
      const shape = sony ? wedge : round ? ring(0, 0, 16) : style === 'cross' ? cross : disc
      const badge = sony || round
      const mark = sony ? 'M-5 2L0 -3L5 2' : round ? 'M-6 4L0 -5L6 4Z' : 'M-10 -20L0 -36L10 -20Z'
      key.prompt = `<g transform="translate(${t} ${t}) rotate(${i * 90}) scale(${t / (badge ? 16 : 44)})" stroke-width="${badge ? 1.6 : 4}">${shape}<path d="${mark}" ${sony ? 'stroke="currentColor" fill="none"' : 'stroke="none" fill="currentColor"'}/></g>`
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
    for (const id of ['select', 'start'] as const) {
      const start = id === 'start'
      const key = add(id, start ? width - x : x, y, w, h, 'pill')
      if (definition.layout === 'pro') {
        key.kind = 'circle'
        key.symbol = start ? 'M-6 0H6M0 -6V6' : 'M-6 0H6'
      }
      if (sn) key.promptLegend = start ? 'Start' : 'Select'
      if (definition.legends?.[id] !== undefined) continue
      if (handheld2 || definition.layout === 'handheld') {
        key.art = start ? path('M8 0H16V7H24V15H16V22H8V15H0V7H8Z') : box(0, h / 2 - 4, w, 8, 1)
      } else if (p === 'dualshock3') {
        key.art = start ? path('M0 0L31 8L0 16Z') : box(0, 0, w, h, 2)
      } else if (ps || p === 'xbox360' || key.legend === '⧉') {
        const icon = ps
          ? start
            ? 'M-4 -3H4M-4 0H4M-4 3H4'
            : 'M0 0V-5M-2 1L-4 -2M2 1L4 -2'
          : p === 'xbox360'
            ? start
              ? 'M-3 -5L4 0L-3 5Z'
              : 'M3 -5L-4 0L3 5Z'
            : 'M-2 -2H6V4H-2ZM-4 2H-6V-4H2'
        key.symbol = icon
        key.art =
          box(0, 0, w, h, Math.min(w, h) / 2) +
          `<g transform="translate(${w / 2} ${h / 2})" stroke="currentColor" fill="none">${path(icon)}</g>`
      }
    }
    const home = deck
      ? add('home', homeX, homeY, 64, homeSize, 'pill')
      : add('home', homeX, homeY, homeSize)
    if (deck || ps) home.promptLegend = deck ? 'Steam' : 'PS'
    else if (!home.legend) {
      const icon =
        definition.style === 'xbox'
          ? 'M7 7Q21 13 26 26M25 7Q11 13 6 26'
          : 'M8 15L16 8L24 15H22V23H10V15Z'
      home.symbol =
        definition.style === 'xbox'
          ? 'M-9 -9Q5 -3 10 10M9 -9Q-5 -3 -10 10'
          : 'M-8 -1L0 -8L8 -1H6V7H-6V-1Z'
      home.art =
        ring(homeSize / 2, homeSize / 2, homeSize / 2) +
        `<g transform="scale(${homeSize / 32})" stroke="currentColor" fill="none">${path(icon)}</g>`
    }
  }
  const capture = (x: number, y: number) => {
    const cap = add('capture', x, y, 25, 25, 'pad', box(0, 0, 25, 25, 4) + detail(ring(12.5, 12.5, 8)))
    cap.symbol = 'M8 0A8 8 0 1 1 -8 0A8 8 0 1 1 8 0'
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
    joy,
    lite,
    oled,
    hull,
    capture,
    stick,
    dpad,
    face,
    menus,
    add,
    shoulders,
    keys,
    contours,
    yScale,
    lift,
  }
}
export type Layout = ReturnType<typeof createLayout>

export function gamepad(p: Pad): Controller {
  const definition = gamepads[p]
  const cached = cache.get(definition)
  if (cached) return cached
  const layout = createLayout(p)
  layouts[definition.layout](layout)
  const { width, height, keys, contours, yScale, lift } = layout
  const solid = createSolid(p, width, contours, yScale, lift, keys)
  const result: Controller = { kind: 'gamepad', keys, width, height, solid }
  cache.set(definition, result)
  return result
}
