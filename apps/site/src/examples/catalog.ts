import type { Binding, Board, Pad } from '@keyline/core'
import { initial, type Config } from '../playground.ts'

type Device = Board | Pad
type Example = {
  category?: 'Games' | 'Applications'
  id: string
  title: string
  topic: string
  reference: string
  devices: Partial<Record<Device, string>>
  bindings: readonly Binding[] | ((device: Device) => readonly Binding[])
  mode?: Config['mode']
  triggers?: Config['triggers']
  action?: string
  bigger?: boolean
}

const switch2 = { switch2: 'Pro Controller', switch2Handheld: 'Switch 2 handheld' }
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
    devices: { switch2: 'Switch 2 Pro', switch2Handheld: 'Handheld', ...consoles, tkl: 'PC' },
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
    devices: { ...consoles, switch2: 'Switch 2', tkl: 'PC' },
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
    devices: { ansi: 'PC', xboxOne: 'Xbox One', dualshock: 'PS4' },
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
    category: 'Applications',
    id: 'photoshop',
    title: 'Photoshop',
    topic: 'History · Modifier shortcuts',
    reference:
      'https://helpx.adobe.com/photoshop/desktop/get-started/set-up-toolbars-panels/use-undo-redo-commands.html',
    devices: { macbook: 'macOS', ansi: 'Windows' },
    mode: 'single',
    action: '1',
    bindings: (device) => {
      const modifier = device === 'macbook' ? 'MetaLeft' : 'ControlLeft'
      return [
        { label: 'Undo', chord: [modifier, 'KeyZ'] },
        { label: 'Redo', chord: [modifier, 'ShiftLeft', 'KeyZ'] },
      ]
    },
  },
  {
    category: 'Applications',
    id: 'blender',
    title: 'Blender',
    topic: '3D viewport · Numeric keypad',
    reference:
      'https://studio.blender.org/training/blender-fundamentals-45-lts/blender_4-5_lts_viewport-navigation/',
    devices: { ansi: 'Full size', '96': '96%', 'magic-wide': 'Magic Keyboard' },
    bindings: [
      { label: 'Front', code: 'Numpad1' },
      { label: 'Right', code: 'Numpad3' },
      { label: 'Top', code: 'Numpad7' },
      { label: 'Projection', code: 'Numpad5' },
      { label: 'Orbit', codes: ['Numpad2', 'Numpad4', 'Numpad6', 'Numpad8'] },
    ],
  },
]

export function exampleConfig(example: Example, device = Object.keys(example.devices)[0]): Config {
  const bindings =
    typeof example.bindings === 'function' ? example.bindings(device as Device) : example.bindings
  return {
    ...initial,
    bindings,
    device,
    mode: example.mode ?? 'fitted',
    action: example.action ?? '0',
    triggers: example.triggers ?? {},
    bigger: !!example.bigger && device !== 'tkl',
  }
}
