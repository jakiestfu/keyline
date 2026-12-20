import type { Config } from '../playground'

type Feature = {
  id: string
  title: string
  description: string
  link: string
  config: Config
  devices?: Record<string, string>
  modes?: Record<string, Config['mode']>
  actions?: string[]
}

const devices = { Keyboard: 'macbook', Gamepad: 'xbox' }

// The same actions appear in each example, from a single prompt to a full layout.
const bindings: Config['bindings'] = [
  { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
  { label: 'Reload', key: 'r', gamepad: { button: 'west' } },
  { label: 'Sprint', code: 'ShiftLeft', gamepad: { button: 'east' } },
]

export function homeFeatures(initial: Config): Feature[] {
  const example = { ...initial, bindings, action: '1' }
  return [
    {
      id: 'angles',
      title: 'From 3D to SVG',
      description:
        'Rotate the 3D model to see its visible edges redrawn as SVG. Scale the diagram to any size or generate PNG sprites for Godot and Unity.',
      link: 'Explore the model',
      config: {
        ...example,
        device: 'dualsense',
        labels: false,
        rotatable: true,
        rotation: { yaw: -28, pitch: -24 },
      },
    },
    {
      id: 'prompts',
      title: 'Define your controls',
      description:
        'Pair each action with its keys and buttons. Here, Equip uses E on a keyboard and A on an Xbox controller.',
      link: 'Edit these controls',
      config: { ...example, mode: 'single' },
      actions: ['1', '2', '3'],
      devices,
    },
    {
      id: 'layouts',
      title: 'Match the device',
      description:
        'The same actions fit different layouts. Choose a model or automatically follow the last device the player used.',
      link: 'Explore device layouts',
      config: { ...example, mode: 'full', device: 'xbox', bigger: true },
      devices: { Xbox: 'xbox', 'Switch 2': 'switch2Handheld', '60%': '60', Split: 'split' },
    },
    {
      id: 'views',
      title: 'Choose your view',
      description:
        'Use Full for a controls screen, Fitted to focus on a group of keys, and Single for an in-game prompt.',
      link: 'Customize this view',
      config: { ...example, bigger: true },
      devices,
      modes: { Full: 'full', Fitted: 'fitted', Single: 'single' },
    },
  ]
}

export function featureLink(config: Config) {
  return './editor/#play=' + encodeURIComponent(JSON.stringify(config))
}
