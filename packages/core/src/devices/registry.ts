import { boards, detected, gamepads, layouts, pads, padSize, type Board, type Pad } from './catalog.js'
import { buttons, type Button } from './buttons.js'
import { standard } from './gamepads/standard.js'
import type {
  DeviceDefinition,
  DeviceId,
  GamepadDefinition,
  KeyboardDefinition,
  KeySlot,
} from './spec.js'
export type {
  DeviceDefinition,
  GamepadDefinition,
  KeyboardDefinition,
  KeySlot,
  PadLayout,
  Shoulder,
} from './spec.js'

type KeyboardSpec = Pick<
  KeyboardDefinition,
  'id' | 'name' | 'manufacturer' | 'names' | 'legends' | 'mac'
> & { rows: readonly (readonly KeySlot[])[] }
const fixedArtwork = ['ls', 'rs', 'up', 'down', 'left', 'right'] as const
type LabelledButton = Exclude<Button, (typeof fixedArtwork)[number] | 'c' | 'capture'>
type GamepadSpec = Pick<
  GamepadDefinition,
  'id' | 'name' | 'manufacturer' | 'names' | 'match' | 'hardwareIds' | 'geometry'
> & { legends?: Partial<Record<LabelledButton, string>> } & Partial<
    Pick<GamepadDefinition, 'size' | 'shoulder' | 'style'>
  >
type Defined<D extends DeviceDefinition> = D & { readonly id: DeviceId<D['kind']> }
const defined = new WeakSet<DeviceDefinition>()

function check(valid: unknown, field: string): asserts valid {
  if (!valid) throw new Error('Invalid device ' + field)
}
function identifier(id: string) {
  check(
    typeof id === 'string' &&
      /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id) &&
      !(id in Object.prototype) &&
      id !== 'auto',
    'identifier',
  )
}
function text(value: unknown) {
  return typeof value === 'string' && !!value.trim()
}
function copy<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  if (value instanceof RegExp) return Object.freeze(new RegExp(value)) as T
  if (Array.isArray(value)) return Object.freeze(value.map(copy)) as T
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, copy(v)]))) as T
}
function finish<D extends DeviceDefinition>(device: D, ids: Set<string>): Defined<D> {
  identifier(device.id)
  check(text(device.name) && (device.manufacturer === undefined || text(device.manufacturer)), 'name')
  for (const [id, label] of Object.entries(device.legends ?? {}))
    check(ids.has(id) && typeof label === 'string', 'legend ' + id)
  if (device.kind === 'gamepad') {
    ids.add('ls.move')
    ids.add('rs.move')
  }
  for (const [id, label] of Object.entries(device.names ?? {}))
    check(ids.has(id) && text(label), 'spoken name ' + id)
  const result = copy(device) as Defined<D>
  defined.add(result)
  return result
}

/** Rows use keyboard units. An empty code in a tuple reserves space. */
export function defineKeyboard({
  id,
  name,
  manufacturer,
  names,
  legends,
  mac,
  rows,
}: KeyboardSpec): Defined<KeyboardDefinition> {
  check(Array.isArray(rows) && rows.length, 'rows')
  check(mac === undefined || typeof mac === 'boolean', 'mac flag')
  const ids = new Set<string>()
  const occupied: { left: number; right: number; bottom: number }[] = []
  for (const [y, row] of rows.entries()) {
    check(Array.isArray(row), 'row')
    let x = 0
    for (const slot of row) {
      check(
        typeof slot === 'string' || (Array.isArray(slot) && (slot.length === 2 || slot.length === 3)),
        'key',
      )
      const [code, w = 1, h = 1] = typeof slot === 'string' ? [slot] : slot
      check(
        Number.isFinite(w) && w > 0 && w <= 64 && Number.isFinite(h) && h >= 0.5 && h <= 64,
        'key dimensions',
      )
      if (code !== '' || typeof slot === 'string') {
        identifier(code)
        check(w >= 0.5, 'key width')
        check(!ids.has(code), 'duplicate key ' + code)
        check(
          !occupied.some((k) => k.bottom > y && k.left < x + w && k.right > x),
          'overlapping key ' + code,
        )
        if (h > 1) occupied.push({ left: x, right: x + w, bottom: y + h })
        ids.add(code)
      }
      x += w
    }
  }
  check(ids.size, 'empty keyboard')
  return finish({ kind: 'keyboard', id, name, manufacturer, names, legends, mac, rows }, ids)
}

function tuple(values: unknown, length: number): values is number[] {
  return Array.isArray(values) && values.length === length && Array.from(values).every(Number.isFinite)
}

/** A procedural gamepad with a customizable shell and standard button positions. */
export function defineGamepad({
  id,
  name,
  manufacturer,
  names,
  legends,
  match,
  hardwareIds,
  geometry,
  style = standard.style,
  size = standard.size,
  shoulder = standard.shoulder,
}: GamepadSpec): Defined<GamepadDefinition> {
  for (const key of fixedArtwork) check(!legends || !Object.hasOwn(legends, key), 'legend ' + key)
  check(['generic', 'xbox', 'nintendo', 'sony', 'retro'].includes(style), 'style')
  check(tuple(size, 2) && size.every((v) => v >= 1 && v <= 2000), 'size')
  check(size[1] / size[0] >= 0.1 && size[1] / size[0] <= 4, 'aspect ratio')
  check(
    tuple(shoulder, 5) && shoulder.every((v, i) => v <= 600 && (i === 3 ? v >= 0 : v > 0)),
    'shoulder',
  )
  check(
    match === undefined || (match instanceof RegExp && !match.global && !match.sticky),
    'match pattern',
  )
  if (hardwareIds !== undefined) {
    check(
      Array.isArray(hardwareIds) &&
        Array.from(hardwareIds).every(
          (pair) => typeof pair === 'string' && /^[a-f0-9]{4}:[a-f0-9]{4}$/i.test(pair),
        ),
      'hardware IDs',
    )
  }
  if (geometry !== undefined) {
    check(geometry && typeof geometry === 'object' && !Array.isArray(geometry), 'geometry')
    for (const [part, point] of Object.entries(geometry)) {
      if (part === 'outline') {
        check(
          Array.isArray(point) && point.length >= 3 && point.length <= 256 && tuple(point[0], 2),
          'outline',
        )
        for (const segment of point)
          check(
            Array.isArray(segment) &&
              [2, 4, 6].includes(segment.length) &&
              tuple(segment, segment.length) &&
              segment.every((v) => Math.abs(v) <= 1200),
            'outline segment',
          )
        const [x, y] = point[0]
        const next = point.find((s) => s.at(-2) !== x || s.at(-1) !== y)
        check(
          next &&
            point.some(
              (s) => (s.at(-2)! - x) * (next.at(-1)! - y) !== (s.at(-1)! - y) * (next.at(-2)! - x),
            ),
          'flat outline',
        )
      } else {
        check(
          ['leftStick', 'rightStick', 'dpad', 'face'].includes(part) &&
            tuple(point, 2) &&
            point[0] >= 0 &&
            point[0] <= 600 &&
            point[1] >= 0 &&
            point[1] <= 400,
          part,
        )
      }
    }
  }
  return finish(
    {
      kind: 'gamepad',
      id,
      name,
      manufacturer,
      names,
      legends,
      style,
      size,
      shoulder,
      match,
      hardwareIds: hardwareIds?.map((pair) => pair.toLowerCase()),
      geometry,
      layout: 'classic',
    },
    new Set(buttons),
  )
}

/** Register once at application startup. Dispose after all consumers have unmounted. */
export function registerDevice(device: Defined<KeyboardDefinition> | Defined<GamepadDefinition>) {
  check(defined.has(device), 'definition. Use defineKeyboard or defineGamepad.')
  const { id } = device
  if (Object.hasOwn(layouts, id) || Object.hasOwn(gamepads, id)) throw Error('Duplicate device ' + id)
  let disposed = false
  if (device.kind === 'keyboard') {
    const key: Board = device.id
    layouts[key] = device
    boards[key] = device.name
    return () => {
      if (disposed) return
      disposed = true
      delete layouts[key]
      delete boards[key]
    }
  }
  const key: Pad = device.id
  gamepads[key] = device
  pads[key] = device.name
  padSize[key] = device.size
  if (device.match || device.hardwareIds?.length) detected.unshift(device)
  return () => {
    if (disposed) return
    disposed = true
    delete gamepads[key]
    delete pads[key]
    delete padSize[key]
    const index = detected.indexOf(device)
    if (index !== -1) detected.splice(index, 1)
  }
}
