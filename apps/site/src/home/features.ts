import type { Config } from '../playground'
import project from '../project.ts'

type Feature = {
  id: string
  title: string
  description: string
  link: { label: string; href: string }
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
      description: `${project.name} traces the visible edges of 3D models to draw keyboards and controllers from any angle. Use scalable SVGs on the web or generate PNG sprites for Godot and Unity.`,
      link: { label: 'Choose an integration', href: './integrate/' },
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
      title: 'Define each action once',
      description:
        'Give each action a label and pair it with keyboard and gamepad inputs. Multiple keys can share a label or appear together as a shortcut.',
      link: { label: 'See input examples', href: './docs/#bindings' },
      config: { ...example, mode: 'single' },
      actions: ['1', '2', '3'],
      devices,
    },
    {
      id: 'layouts',
      title: 'Match the player’s device',
      description:
        'Choose a keyboard layout or controller model. In Auto mode, the diagram switches between keyboard and gamepad as the player does.',
      link: { label: 'How device detection works', href: './docs/#device-detection' },
      config: { ...example, mode: 'full', device: 'xbox', bigger: true },
      devices: { Xbox: 'xbox', 'Switch 2': 'switch-2-handheld', '60%': '60', Split: 'split' },
    },
    {
      id: 'views',
      title: 'One layout, three views',
      description:
        'Use the full layout in settings, a fitted view to highlight controls in a tutorial, or a single action prompt during play.',
      link: { label: 'Go to the editor', href: './editor/' },
      config: { ...example, bigger: true },
      devices,
      modes: { Full: 'full', Fitted: 'fitted', Single: 'single' },
    },
  ]
}

export function featureLink({ link, config }: Feature, selected = config) {
  if (link.href !== './editor/') return link.href
  return link.href + '#play=' + encodeURIComponent(JSON.stringify(selected))
}
