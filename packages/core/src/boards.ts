// Coordinates are in keyboard units, converted once when a layout is first requested.
export const boards = {
  macbook: 'MacBook',
  magic: 'Magic Keyboard',
  'magic-wide': 'Magic Keyboard · extended',
  ansi: 'ANSI · full size',
  iso: 'ISO · full size',
  tkl: 'Tenkeyless',
  'iso-tkl': 'ISO · tenkeyless',
  '96': '96%',
  '75': '75%',
  '65': '65%',
  '60': '60%',
  ortho: 'Ortholinear · 48',
  split: 'Split · 60%',
}
export type Board = keyof typeof boards
export type Legends = Record<string, string>
export type KeyShape = {
  id: string
  x: number
  y: number
  w: number
  h: number
  legend: string
  shape?: string
  art?: string
  kind?: 'stick' | 'trigger' | 'circle' | 'pill' | 'pad'
}
export type Geometry = { keys: KeyShape[]; width: number; height: number; body?: string }
const letters = (s: string) => [...s].map((c) => 'Key' + c)
const numbers = [...'1234567890'].map((n) => 'Digit' + n)
const fn = Array.from({ length: 12 }, (_, i) => 'F' + (i + 1))
const names: Legends = {
  Escape: 'esc',
  Tab: 'tab',
  CapsLock: 'caps lock',
  Backspace: 'backspace',
  Enter: 'enter',
  Space: 'space',
  ControlLeft: 'ctrl',
  AltLeft: 'alt',
  MetaLeft: 'win',
  ShiftLeft: 'shift',
  ContextMenu: 'menu',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  IntlBackslash: '<',
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Delete: 'del',
  Insert: 'ins',
  Home: 'home',
  End: 'end',
  PageUp: 'pg up',
  PageDown: 'pg dn',
  PrintScreen: 'prt sc',
  ScrollLock: 'scroll',
  Pause: 'pause',
  NumLock: 'num',
  NumpadDivide: '/',
  NumpadMultiply: '×',
  NumpadSubtract: '−',
  NumpadAdd: '+',
  NumpadEnter: 'enter',
  NumpadDecimal: '.',
  Fn: 'fn',
  Eject: '⏏',
  Power: '⏻',
}
const apple: Legends = {
  MetaLeft: '⌘',
  AltLeft: '⌥',
  ControlLeft: '⌃',
  ShiftLeft: '⇧',
  Tab: '⇥',
  CapsLock: '⇪',
  Backspace: '⌫',
  Enter: '↵',
  Delete: '⌦',
  Home: '↖',
  End: '↘',
  PageUp: '⇞',
  PageDown: '⇟',
}
export const languages = {
  us: {},
  fr: {
    KeyQ: 'A',
    KeyW: 'Z',
    KeyA: 'Q',
    KeyZ: 'W',
    KeyM: ',',
    Semicolon: 'M',
    Comma: ';',
    Period: ':',
    Slash: '!',
    Quote: 'ù',
    BracketLeft: '^',
    BracketRight: '$',
    Backslash: '*',
    Backquote: '²',
    Minus: ')',
    Equal: '=',
    ...Object.fromEntries(numbers.map((id, i) => [id, [...'&é"\'(-è_çà'][i]])),
  },
  de: {
    KeyY: 'Z',
    KeyZ: 'Y',
    Minus: 'ß',
    Equal: '´',
    BracketLeft: 'Ü',
    BracketRight: '+',
    Semicolon: 'Ö',
    Quote: 'Ä',
    Backquote: '^',
    Slash: '-',
    Backslash: '#',
  },
} satisfies Record<string, Legends>
export function keyName(id: string, mac = false) {
  const base = id.replace(/Right$/, 'Left')
  return (
    (mac && apple[base]) ||
    names[id] ||
    names[base] ||
    id.replace(/^(Key|Digit|Numpad)([A-Z0-9])$/, '$2')
  )
}
const cache = new Map<Board, Geometry>()
type Slot = string | [string, number, number?]
export function keyboard(board: Board): Geometry {
  const cached = cache.get(board)
  if (cached) return cached
  const keys: KeyShape[] = []
  const mac = ['macbook', 'magic', 'magic-wide'].includes(board),
    compact = board === 'macbook' || board === 'magic',
    iso = board.startsWith('iso')
  const small = ['60', '65', 'split'].includes(board),
    dense = board === '75' || board === '96' || board === '65'
  const full = ['ansi', 'iso', 'magic-wide', '96'].includes(board)
  const split = board === 'split'
  const row = (y: number, x: number, slots: Slot[], height = 1) => {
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
          legend: keyName(id, mac),
          shape,
        })
      x += w
    }
  }
  const q = letters('QWERTYUIOP'),
    a = letters('ASDFGHJKL'),
    z = letters('ZXCVBNM')
  if (board === 'ortho') {
    row(0, 0, ['Tab', ...q, 'Backspace'])
    row(1, 0, ['Escape', ...a, 'Semicolon', 'Enter'])
    row(2, 0, ['ShiftLeft', ...z, 'Comma', 'Period', 'Slash', 'ArrowUp'])
    row(3, 0, [
      'ControlLeft',
      'MetaLeft',
      'AltLeft',
      'Fn',
      'Space',
      'SpaceRight',
      'AltRight',
      'ControlRight',
      'Delete',
      'ArrowLeft',
      'ArrowDown',
      'ArrowRight',
    ])
    keys.find((k) => k.id === 'SpaceRight')!.legend = 'space'
  } else {
    const top = small ? 0 : compact ? (board === 'magic' ? 0.69 : 1) : dense ? 1 : 1.36
    if (compact) row(0, 0, [['Escape', 1.5], ...fn, [board === 'magic' ? 'Eject' : 'Power', 1.5]], top)
    else if (dense && !small) row(0, 0, ['Escape', ...fn, 'PrintScreen', 'Insert', 'Delete'])
    else if (!small) {
      row(0, 0, [
        'Escape',
        ['', 1],
        ...fn.slice(0, 4),
        ['', 0.5],
        ...fn.slice(4, 8),
        ['', 0.5],
        ...fn.slice(8),
      ])
      row(0, 15.35, mac ? ['F13', 'F14', 'F15'] : ['PrintScreen', 'ScrollLock', 'Pause'])
      if (mac) row(0, 18.7, ['F16', 'F17', 'F18', 'F19'])
    }
    row(top, 0, [small ? 'Escape' : 'Backquote', ...numbers, 'Minus', 'Equal', ['Backspace', 2]])
    row(top + 1, 0, [
      ['Tab', 1.5],
      ...q,
      'BracketLeft',
      'BracketRight',
      iso ? ['Enter', 1.5, 2] : ['Backslash', 1.5],
    ])
    row(top + 2, 0, [
      ['CapsLock', 1.75],
      ...a,
      'Semicolon',
      'Quote',
      iso ? 'Backslash' : ['Enter', 2.25],
    ])
    const left: Slot[] = iso ? [['ShiftLeft', 1.25], 'IntlBackslash'] : [['ShiftLeft', 2.25]]
    row(top + 3, 0, [...left, ...z, 'Comma', 'Period', 'Slash', ['ShiftRight', dense ? 1.75 : 2.75]])
    const y = top + 4
    if (compact) {
      row(y, 0, [
        'Fn',
        'ControlLeft',
        'AltLeft',
        ['MetaLeft', 1.25],
        ['Space', 5],
        ['MetaRight', 1.25],
        'AltRight',
        ['', 0.5],
        'ArrowLeft',
      ])
      row(y, 13, ['ArrowUp'], 0.5)
      row(y + 0.5, 13, ['ArrowDown'], 0.5)
      row(y, 14, ['ArrowRight'])
      if (board === 'macbook')
        for (const k of keys)
          if (['ArrowLeft', 'ArrowRight'].includes(k.id)) {
            k.h = 26
            k.y += 26
          }
    } else if (dense) {
      row(y, 0, [
        ['ControlLeft', 1.25],
        ['MetaLeft', 1.25],
        ['AltLeft', 1.25],
        ['Space', 6.25],
        'AltRight',
        'Fn',
        'ControlRight',
        'ArrowLeft',
        'ArrowDown',
        'ArrowRight',
      ])
      row(y - 1, 14, ['ArrowUp'])
      ;[board === '65' ? 'Delete' : 'Home', 'PageUp', 'PageDown', 'End'].forEach((k, i) =>
        row(top + i, 15, [k]),
      )
    } else if (split) {
      row(y, 0, [
        ['ControlLeft', 1.25],
        ['MetaLeft', 1.25],
        ['AltLeft', 1.25],
        ['Space', 3],
        ['SpaceRight', 3.25],
        ['AltRight', 1.25],
        ['Fn', 1.25],
        ['MetaRight', 1.25],
        ['ControlRight', 1.25],
      ])
      keys.find((k) => k.id === 'SpaceRight')!.legend = 'space'
    } else {
      row(
        y,
        0,
        mac
          ? [
              ['ControlLeft', 1.5],
              ['AltLeft', 1.25],
              ['MetaLeft', 1.5],
              ['Space', 6.5],
              ['MetaRight', 1.5],
              ['AltRight', 1.25],
              ['ControlRight', 1.5],
            ]
          : [
              ['ControlLeft', 1.25],
              ['MetaLeft', 1.25],
              ['AltLeft', 1.25],
              ['Space', 6.25],
              ['AltRight', 1.25],
              ['MetaRight', 1.25],
              [small ? 'Fn' : 'ContextMenu', 1.25],
              ['ControlRight', 1.25],
            ],
      )
    }
    if (!small && !compact && !dense) {
      row(top, 15.35, [mac ? 'Fn' : 'Insert', 'Home', 'PageUp'])
      row(top + 1, 15.35, ['Delete', 'End', 'PageDown'])
      row(top + 3, 16.35, ['ArrowUp'])
      row(y, 15.35, ['ArrowLeft', 'ArrowDown', 'ArrowRight'])
    }
    if (full) {
      const x = dense ? 16 : 18.7
      row(top, x, ['NumLock', 'NumpadDivide', 'NumpadMultiply', 'NumpadSubtract'])
      row(top + 1, x, ['Numpad7', 'Numpad8', 'Numpad9', ['NumpadAdd', 1, 2]])
      row(top + 2, x, ['Numpad4', 'Numpad5', 'Numpad6'])
      row(top + 3, x, ['Numpad1', 'Numpad2', 'Numpad3', ['NumpadEnter', 1, 2]])
      row(y, x, [['Numpad0', 2], 'NumpadDecimal'])
    }
  }
  const result = {
    keys,
    width: Math.max(...keys.map((k) => k.x + k.w)),
    height: Math.max(...keys.map((k) => k.y + k.h)),
  }
  cache.set(board, result)
  return result
}
