import { layouts, type Board } from './devices/catalog.js'
import { keyName, rows } from './devices/keyboards/keys.js'
export { boards, type Board } from './devices/catalog.js'
export { keyName, languages, type Legends } from './devices/keyboards/keys.js'
export type KeyShape = {
  id: string
  x: number
  y: number
  w: number
  h: number
  legend: string
  shape?: string
  symbol?: string
  faceHeight?: number
  unmarked?: boolean
  dpad?: 'cross' | 'dish' | 'disc' | 'split' | 'buttons'
  art?: string
  /** Standalone artwork for controls that share an outline on the device. */
  prompt?: string
  promptLegend?: string
  kind?: 'stick' | 'trigger' | 'circle' | 'pill' | 'pad'
}
export type Geometry = { keys: KeyShape[]; width: number; height: number }
type Keyboard = Geometry & { kind: 'keyboard' }
const cache = new WeakMap<object, Keyboard>()
export function keyboard(board: Board): Keyboard {
  const definition = layouts[board]
  const cached = cache.get(definition)
  if (cached) return cached
  const { mac, iso, split } = definition
  const keys: KeyShape[] = []
  rows(definition, (y, x, slots, height = 1) => {
    for (const slot of slots) {
      const [id, w, h] =
        typeof slot === 'string' ? [slot, 1, height] : [slot[0], slot[1], slot[2] ?? height]
      const offset = split && x >= 6.5 ? 1.5 : 0
      const shape = id === 'Enter' && iso ? 'iso' : undefined
      if (id)
        keys.push({
          id,
          x: (x + offset) * 52,
          y: y * 52,
          w: w * 52,
          h: h * 52,
          legend: definition.legends?.[id] ?? keyName(id, mac),
          shape,
          ...(board === 'macbook' && (id === 'ArrowLeft' || id === 'ArrowRight')
            ? { h: 26, y: y * 52 + 26 }
            : {}),
        })
      x += w
    }
  })
  const result: Keyboard = {
    kind: 'keyboard',
    keys,
    width: Math.max(...keys.map((k) => k.x + k.w)),
    height: Math.max(...keys.map((k) => k.y + k.h)),
  }
  cache.set(definition, result)
  return result
}
