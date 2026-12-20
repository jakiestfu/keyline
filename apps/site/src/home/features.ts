import type { Config } from '../playground'

type Feature = {
  id: string
  title: string
  description: string
  link: string
  href: string
  config: Config
  devices?: Record<string, string>
  modes?: Record<string, Config['mode']>
  actions?: string[]
}

const devices = { Keyboard: 'macbook', Gamepad: 'xbox' }

const move = {
  label: 'Move',
  codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'],
  gamepad: { stick: 'left' },
} as const
const equip = { label: 'Equip', key: 'e', gamepad: { button: 'south' } } as const
const reload = { label: 'Reload', key: 'r', gamepad: { button: 'west' } } as const
const controls: Config['bindings'] = [
  move,
  { label: 'Jump', key: 'e', gamepad: { button: 'south' } },
  { label: 'Dash', key: 'r', gamepad: { button: 'east' } },
  { label: 'Look', code: 'ShiftLeft', gamepad: { stick: 'right' } },
]

export function homeFeatures(initial: Config): Feature[] {
  return [
    {
      id: 'views',
      title: 'Choose your view',
      description:
        'Show the entire keyboard or gamepad, focus on the controls you use, or isolate one action for an in-game prompt.',
      link: 'Edit these bindings',
      href: './editor/',
      config: {
        ...initial,
        action: '1',
        bigger: true,
        bindings: [
          move,
          equip,
          reload,
          { label: 'Sprint', code: 'ShiftLeft', gamepad: { button: 'east' } },
        ],
      },
      devices,
      modes: { Full: 'full', Fitted: 'fitted', Single: 'single' },
    },
    {
      id: 'angles',
      title: 'From 3D to SVG',
      description:
        'Drag the controller to rotate it. Each angle becomes a crisp SVG drawn from the visible edges of the 3D model.',
      link: 'Explore trigger views',
      href: './editor/?controller=dualsense&view=shoulders',
      config: {
        ...initial,
        device: 'dualsense',
        labels: false,
        rotatable: true,
        rotation: { yaw: -28, pitch: -24 },
      },
    },
    {
      id: 'layouts',
      title: 'Switch layouts',
      description:
        'Bind each action once. Switch between keyboards and gamepads, or follow the player’s last input automatically.',
      link: 'Try another layout',
      href: './editor/',
      config: { ...initial, bindings: controls, mode: 'full', device: 'switch2Handheld', bigger: true },
      devices: { '60%': '60', Split: 'split', Xbox: 'xbox', 'Switch 2': 'switch2Handheld' },
    },
    {
      id: 'prompts',
      title: 'Add it to your game',
      description:
        'Export SVGs now, generate them at build time, or show live input. Get a starter project for the web, Godot or Unity.',
      link: 'Choose a setup',
      href: './integrate/',
      config: {
        ...initial,
        mode: 'single',
        action: '0',
        bindings: [equip, reload, { label: 'Inspect', key: 'f', gamepad: { button: 'north' } }],
      },
      actions: ['0', '1', '2'],
      devices,
    },
  ]
}

export function featureLink(feature: Feature, config: Config) {
  if (feature.id === 'angles') return feature.href
  return feature.href + '#play=' + encodeURIComponent(JSON.stringify(config))
}
