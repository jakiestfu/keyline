import type { Binding, Board, Pad } from 'keyline-ui'
import { initial, type Config } from '../playground.ts'

type Device = Board | Pad
type Example = {
  category?: 'Games' | 'Applications'
  id: string
  title: string
  topic: string
  reference?: string
  labels?: boolean
  extra?: Config['extra']
  darkKeycapStyles?: Config['darkKeycapStyles']
  devices: Partial<Record<Device, string>>
  bindings: readonly Binding[] | ((device: Device) => readonly Binding[])
  mode?: Config['mode']
  triggers?: Config['triggers']
  action?: string
  bigger?: boolean
}

const switch2 = { 'switch-2': 'Pro Controller', 'switch-2-handheld': 'Switch 2 handheld' }
const consoles = { xbox: 'Xbox', dualsense: 'PS5' }
const move: Binding = {
  label: 'Move',
  codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
  gamepad: { stick: 'left' },
}

// Button positions are physical. For example, the south button is B on Switch and A on Xbox.
export const examples: Example[] = [
  {
    id: 'ocarina-of-time',
    bigger: true,
    title: 'Ocarina of Time',
    topic: 'Switch 2 · Basic controls',
    reference: 'https://vulkk.com/2026/11/06/the-legend-of-zelda-ocarina-of-time-controls-guide/',
    devices: switch2,
    mode: 'full',
    bindings: [
      { label: 'Move', gamepad: { stick: 'left' } },
      { label: 'Camera', sublabel: 'Press to reset', gamepad: { stick: 'right' } },
      { label: 'Target', gamepad: { button: 'lt' } },
      { label: 'Use item', gamepad: { button: 'rt' } },
      { id: 'quick-left', label: 'Quick select', gamepad: { button: 'lb' } },
      { id: 'quick-right', label: 'Quick select', gamepad: { button: 'rb' } },
      { label: 'Map', gamepad: { button: 'select' } },
      { label: 'Menu', gamepad: { button: 'start' } },
      { label: 'Accessory', group: 'D-pad', gamepad: { button: 'up' } },
      { label: 'Ocarina', group: 'D-pad', gamepad: { button: 'left' } },
      { label: 'Talk to Navi', group: 'D-pad', gamepad: { button: 'right' } },
      { label: 'Actions', sublabel: 'Hold to dash', gamepad: { button: 'east' } },
      { label: 'Put away', gamepad: { button: 'south' } },
      { label: 'Jump', gamepad: { button: 'north' } },
      { label: 'Attack', gamepad: { button: 'west' } },
    ],
  },
  {
    id: 'silksong',
    bigger: true,
    title: 'Silksong',
    topic: 'Movement and combat',
    reference: 'https://hollowknight.wiki/w/Controls_%28Silksong%29',
    devices: { 'switch-2': 'Switch 2 Pro', 'switch-2-handheld': 'Handheld', ...consoles, tkl: 'PC' },
    mode: 'full',
    bindings: [
      {
        label: 'Move',
        codes: ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'],
        gamepad: { stick: 'left' },
      },
      { label: 'Jump', key: 'z', gamepad: { button: 'south' } },
      { label: 'Attack', sublabel: 'Hold to charge', key: 'x', gamepad: { button: 'west' } },
      { label: 'Bind', key: 'a', gamepad: { button: 'east' } },
      { label: 'Needolin', sublabel: 'Hold', key: 'd', gamepad: { button: 'north' } },
      { label: 'Clawline', key: 's', gamepad: { button: 'lt' } },
      { label: 'Dash', sublabel: 'Hold to sprint', key: 'c', gamepad: { button: 'rt' } },
      { label: 'Skill', key: 'f', gamepad: { button: 'rb' } },
      { label: 'Quick map', code: 'Tab', gamepad: { button: 'lb' } },
      { label: 'Challenge', key: 'v', gamepad: { button: 'rs' } },
    ],
  },
  {
    id: 'minecraft',
    title: 'Minecraft',
    topic: 'Creative mode · Movement',
    reference: 'https://www.minecraft.net/en-us/article/minecraft-controls',
    devices: { '60': 'PC', ...consoles, switch: 'Switch' },
    bindings: (device) => [
      move,
      {
        label: 'Jump',
        sublabel: 'Double tap to fly',
        code: 'Space',
        gamepad: { button: device === 'switch' ? 'east' : 'south' },
      },
      { label: 'Sneak', code: 'ShiftLeft', gamepad: { button: device === 'switch' ? 'south' : 'east' } },
      { label: 'Inventory', key: 'e', gamepad: { button: device === 'switch' ? 'west' : 'north' } },
      { label: 'Sprint', code: 'ControlLeft', gamepad: { button: 'ls' } },
    ],
  },
  {
    id: 'apex-legends',
    bigger: true,
    title: 'Apex Legends',
    topic: 'Combat and equipment',
    reference: 'https://help.ea.com/en/articles/apex-legends/pc-and-controller-settings/',
    devices: { ...consoles, 'switch-2': 'Switch 2', tkl: 'PC' },
    bindings: (device) =>
      device === 'tkl'
        ? [
            move,
            { label: 'Tactical', key: 'q' },
            { label: 'Ultimate', key: 'z' },
            { label: 'Reload', key: 'r' },
            { label: 'Pick up', key: 'e' },
            { label: 'Heal', sublabel: 'Hold for wheel', key: '4' },
            { label: 'Grenade', key: 'g' },
            { label: 'Melee', key: 'v' },
          ]
        : [
            { label: 'Aim', gamepad: { button: 'lt' } },
            { label: 'Fire', gamepad: { button: 'rt' } },
            { label: 'Tactical', gamepad: { button: 'lb' } },
            { label: 'Ping', gamepad: { button: 'rb' } },
            { label: 'Cycle weapon', sublabel: 'Hold to holster', gamepad: { button: 'north' } },
            { label: 'Pick up / reload', gamepad: { button: 'west' } },
            { label: 'Heal', sublabel: 'Hold for wheel', gamepad: { button: 'up' } },
            { label: 'Grenade', gamepad: { button: 'right' } },
            { label: 'Melee', gamepad: { button: 'rs' } },
          ],
  },
  {
    id: 'gran-turismo-7',
    title: 'Gran Turismo 7',
    topic: 'Pedals · Trigger travel',
    reference: 'https://www.gran-turismo.com/us/gt7/manual/controller/01',
    devices: { dualsense: 'PS5', dualshock: 'PS4' },
    triggers: { view: 'quarter', zoom: 2.3, travel: { rt: 0.65 } },
    bindings: [
      { label: 'Brake', gamepad: { button: 'lt' } },
      { label: 'Accelerate', gamepad: { button: 'rt' } },
      { label: 'Steer', gamepad: { stick: 'left' } },
    ],
    mode: 'single',
    action: '1',
  },
  {
    id: 'stardew-valley',
    title: 'Stardew Valley',
    topic: 'Overworld · Alternate inputs',
    reference: 'https://stardewvalleywiki.com/Controls',
    devices: { ansi: 'PC', 'xbox-one': 'Xbox One', dualshock: 'PS4' },
    mode: 'single',
    bindings: [
      { label: 'Open menu', anyOf: [{ key: 'e' }, { code: 'Escape' }], gamepad: { button: 'east' } },
      { label: 'Use tool', key: 'c', gamepad: { button: 'west' } },
      { label: 'Interact', key: 'x', gamepad: { button: 'south' } },
      move,
    ],
  },
  {
    id: 'factorio',
    title: 'Factorio',
    topic: 'Construction · Rotation and tools',
    reference: 'https://wiki.factorio.com/Controls',
    devices: { tkl: 'PC', switch: 'Switch' },
    bindings: [
      { label: 'Pipette', key: 'q', gamepad: { button: 'south' } },
      { label: 'Rotate', key: 'r', gamepad: { button: 'right' } },
      { label: 'Reverse', chord: ['ShiftLeft', 'KeyR'], gamepad: { button: 'left' } },
      { label: 'Pick up', key: 'f', gamepad: { button: 'down' } },
      { label: 'Alt mode', code: 'AltLeft', gamepad: { button: 'up' } },
    ],
  },
  {
    id: 'portal-2',
    title: 'Portal 2',
    topic: 'Movement and interaction',
    reference: 'https://theportalwiki.com/wiki/List_of_default_keys',
    devices: { ansi: 'Full size', '60': '60%', split: 'Split' },
    bindings: [
      { label: 'Move', codes: move.codes },
      { label: 'Jump', code: 'Space' },
      { label: 'Crouch', code: 'ControlLeft' },
      { label: 'Use', key: 'e' },
    ],
  },
  {
    id: 'flight',
    title: 'Flight controls',
    topic: 'Movement, throttle and targeting',
    devices: { '75': '75%', tkl: 'TKL' },
    mode: 'full',
    labels: false,
    bindings: [
      { code: 'KeyQ', label: 'Roll left' },
      { code: 'KeyW', label: 'Move forward' },
      { code: 'KeyE', label: 'Roll right' },
      { code: 'KeyR', label: 'Move up' },
      { code: 'KeyA', label: 'Move left' },
      { code: 'KeyS', label: 'Move backward' },
      { code: 'KeyD', label: 'Move right' },
      { code: 'KeyF', label: 'Move down' },
      { code: 'KeyY', label: 'Target' },
      { code: 'ShiftLeft', label: 'Raise' },
      { code: 'ControlLeft', label: 'Lower' },
      { code: 'KeyZ', label: 'Full' },
      { code: 'KeyX', label: 'Cut' },
      { code: 'Space', label: 'Fire' },
    ],
    extra: {
      legends: { ShiftLeft: 'Shift', ControlLeft: 'Ctrl', Space: 'Space' },
      keycapStyles: {
        movement: {
          fill: '#d8f3f5',
          stroke: '#087e8d',
          legendColor: '#006573',
          captionColor: '#10383d',
        },
        throttle: {
          fill: '#ffebce',
          stroke: '#ac6109',
          legendColor: '#884500',
          captionColor: '#482907',
        },
        targeting: {
          fill: '#ffe1db',
          stroke: '#be4939',
          legendColor: '#a02e20',
          captionColor: '#50201a',
        },
      },
      keycaps: {
        KeyQ: { style: 'movement', caption: 'Roll L' },
        KeyW: { style: 'movement', caption: 'Fwd' },
        KeyE: { style: 'movement', caption: 'Roll R' },
        KeyR: { style: 'movement', caption: 'Up' },
        KeyA: { style: 'movement', caption: 'Left' },
        KeyS: { style: 'movement', caption: 'Back' },
        KeyD: { style: 'movement', caption: 'Right' },
        KeyF: { style: 'movement', caption: 'Down' },
        KeyY: { style: 'targeting', caption: 'Target' },
        ShiftLeft: { style: 'throttle', caption: 'Raise' },
        ControlLeft: { style: 'throttle', caption: 'Lower' },
        KeyZ: { style: 'throttle', caption: 'Full' },
        KeyX: { style: 'throttle', caption: 'Cut' },
        Space: { style: 'targeting', caption: 'Fire' },
      },
    },
    darkKeycapStyles: {
      movement: { fill: '#102c37', stroke: '#55e5f5', legendColor: '#55e5f5', captionColor: '#ffffff' },
      throttle: { fill: '#29231f', stroke: '#ffbd70', legendColor: '#ffbd70', captionColor: '#ffffff' },
      targeting: { fill: '#2a1e23', stroke: '#ff8878', legendColor: '#ff8878', captionColor: '#ffffff' },
    },
  },
  {
    category: 'Applications',
    id: 'photoshop',
    title: 'Photoshop',
    topic: 'Painting and retouching',
    reference:
      'https://helpx.adobe.com/content/dam/help/en/photoshop/using/default-keyboard-shortcuts/photoshop-keyboard-shortcuts.pdf#page=5',
    devices: { macbook: 'macOS', ansi: 'Windows' },
    bindings: [
      { label: 'Eraser', key: 'e' },
      { label: 'Clone stamp', key: 's' },
      { label: 'Default colors', key: 'd' },
      { label: 'Swap colors', key: 'x' },
      { label: 'Brush', key: 'b' },
    ],
  },
  {
    category: 'Applications',
    id: 'blender',
    title: 'Blender',
    topic: 'Object transforms · Choose a tool, then an axis',
    reference:
      'https://studio.blender.org/training/blender-fundamentals-45-lts/blender_4-5_lts_selecting-transform/',
    devices: { tkl: 'Tenkeyless', macbook: 'MacBook' },
    bindings: [
      { label: 'Move', key: 'g' },
      { label: 'Rotate', key: 'r' },
      { label: 'Scale', key: 's' },
      { label: 'Constrain to axis', keys: ['x', 'y', 'z'] },
    ],
  },
  {
    category: 'Applications',
    id: 'ableton-live',
    title: 'Ableton Live',
    topic: 'Computer MIDI keyboard · Play with the letter keys',
    reference: 'https://www.ableton.com/en/manual/routing-and-i-o/',
    devices: { macbook: 'MacBook', ansi: 'Full size' },
    bindings: [
      { label: 'Black keys', keys: ['w', 'e', 't', 'y', 'u'] },
      { label: 'White keys', keys: ['a', 's', 'd', 'f', 'g', 'h', 'j'] },
      { label: 'Octave', sublabel: 'Down / up', keys: ['z', 'x'] },
      { label: 'Velocity', sublabel: 'Lower / raise', keys: ['c', 'v'] },
    ],
  },
  {
    category: 'Applications',
    id: 'vscode',
    title: 'VS Code',
    topic: 'Navigating and editing code',
    reference: 'https://code.visualstudio.com/docs/reference/default-keybindings',
    devices: { macbook: 'macOS', ansi: 'Windows' },
    mode: 'list',
    bindings: (device) => {
      const mod = device === 'macbook' ? 'MetaLeft' : 'ControlLeft'
      return [
        { group: 'Navigation', label: 'Open file', chord: [mod, 'KeyP'] },
        { group: 'Navigation', label: 'Go to symbol', chord: [mod, 'ShiftLeft', 'KeyO'] },
        { group: 'Navigation', label: 'Command palette', chord: [mod, 'ShiftLeft', 'KeyP'] },
        { group: 'Editing', label: 'Select next match', chord: [mod, 'KeyD'] },
        { group: 'Editing', label: 'Select all matches', chord: [mod, 'ShiftLeft', 'KeyL'] },
        { group: 'Editing', label: 'Toggle line comment', chord: [mod, 'Slash'] },
      ]
    },
  },
  {
    category: 'Applications',
    id: 'youtube',
    title: 'YouTube',
    topic: 'Playback · Step through frames while paused',
    reference: 'https://support.google.com/youtube/answer/7631406?hl=en',
    devices: { ansi: 'Full size', macbook: 'MacBook' },
    bindings: [
      { label: 'Back 10 s', key: 'j' },
      { label: 'Play / pause', key: 'k' },
      { label: 'Ahead 10 s', key: 'l' },
      { label: 'Mute', key: 'm' },
      { label: 'Previous frame', code: 'Comma' },
      { label: 'Next frame', code: 'Period' },
    ],
  },
]

export function exampleConfig(example: Example, device = Object.keys(example.devices)[0]): Config {
  const bindings =
    typeof example.bindings === 'function' ? example.bindings(device as Device) : example.bindings
  return {
    ...initial,
    labels: example.labels ?? initial.labels,
    ...(example.extra && { extra: example.extra }),
    ...(example.darkKeycapStyles && { darkKeycapStyles: example.darkKeycapStyles }),
    bindings,
    device,
    mode: example.mode ?? 'fitted',
    action: example.action ?? '0',
    triggers: example.triggers ?? {},
    bigger: !!example.bigger && device !== 'tkl',
  }
}
