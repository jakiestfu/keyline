import type { Binding, Options, Pad, Rotation } from '@keyline/core'

const theme = { ink: '#121212', paper: '#faf9f5', labels: false, interactive: true }

function controller(profile: Pad, rotation: Rotation, pressed: string[]) {
  const bindings: Binding[] = [
    { label: 'Move', gamepad: { stick: 'left' } },
    { label: 'Jump', gamepad: { button: 'south' } },
  ]
  const options: Options = {
    ...theme,
    device: 'gamepad',
    controller: profile,
    rotation,
    pressed,
    rotatable: true,
  }
  return { bindings, options }
}

function keys(...codes: string[]) {
  const bindings: Binding[] = [{ label: codes.join(' '), codes }]
  const options: Options = {
    ...theme,
    device: 'keyboard',
    layout: 'ansi',
    mode: 'single',
    legends: { MetaLeft: '⌘', Enter: '↵' },
  }
  return { bindings, options }
}

const sticksAndDpad = ['ls', 'rs', 'up', 'down', 'left', 'right']
const allButtons = [...sticksAndDpad, 'west', 'north', 'east', 'south']

export const devices = {
  dual: controller('dualsense', { yaw: 19, pitch: 22 }, sticksAndDpad),
  rails: controller('joycon', { yaw: -18, pitch: 12 }, allButtons),
  classic: controller('sn30', { yaw: 23, pitch: 21 }, allButtons),
  wasd: keys('KeyW', 'KeyA', 'KeyS', 'KeyD'),
  escape: keys('Escape'),
  command: keys('MetaLeft'),
  arrow: keys('ArrowUp'),
  enter: keys('Enter'),
}
