import { buttons, inputs, type Button } from '../buttons.js'
import type { GamepadDefinition } from '../spec.js'

const directions = { up: '↑', right: '→', down: '↓', left: '←' }
const faces = { sony: '×○□△', xbox: 'ABXY', generic: '1234', nintendo: 'BAYX', retro: 'BAYX' }
export const leftSide = new Set(['up', 'right', 'down', 'left', 'ls', 'select', 'lt', 'lb', 'capture'])
export function gamepadInputs(d: GamepadDefinition) {
  const [south, east, west, north] = faces[d.style]
  const sony = d.style === 'sony',
    nin = d.style === 'nintendo' || d.style === 'retro'
  const menu = sony ? (d.id === 'dualshock-3' ? '' : '⋮') : null
  const numbered = sony || d.style === 'retro' || d.layout === 'deck'
  const labels: Record<Button, string> = {
    ...directions,
    south,
    east,
    west,
    north,
    select: menu ?? (nin ? '−' : '⧉'),
    start: menu ?? (nin ? '+' : '≡'),
    lt: numbered ? 'L2' : nin ? 'ZL' : 'LT',
    rt: numbered ? 'R2' : nin ? 'ZR' : 'RT',
    lb: numbered ? 'L1' : nin ? 'L' : 'LB',
    rb: numbered ? 'R1' : nin ? 'R' : 'RB',
    ls: '',
    rs: '',
    home: '',
    capture: '',
    c: 'C',
    ...d.legends,
  }
  return (d.extras ? inputs : buttons).map((id) => ({ id, legend: labels[id] }))
}
