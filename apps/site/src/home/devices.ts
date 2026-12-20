import type { Binding, Board, Options, Pad, Rotation } from '@keyline/core'

const theme = {
  accessibility: { decorative: true },
  ink: '#121212',
  paper: '#faf9f5',
  labels: false,
  interactive: true,
  rotatable: true,
}

function controller(profile: Pad, rotation: Rotation, pressed: string[], joyCon?: Options['joyCon']) {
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
    joyCon,
  }
  return { bindings, options }
}

function cap(layout: Board, code: string, yaw: number, pitch: number) {
  const bindings: Binding[] = [{ label: code, code }]
  const options: Options = {
    ...theme,
    device: 'keyboard',
    layout,
    mode: 'single',
    rotation: { yaw, pitch },
    legends: { MetaLeft: '⌘', Enter: '↵' },
  }
  return { bindings, options }
}

const dpad = ['up', 'down', 'left', 'right']
const face = ['west', 'north', 'east', 'south']

export const devices = {
  dual: controller('dualsense', { yaw: 19, pitch: 14 }, ['ls', 'rs', ...dpad]),
  joyLeft: controller('joycon2', { yaw: -22, pitch: -12 }, ['ls', ...dpad], 'left'),
  joyRight: controller('joycon2', { yaw: 20, pitch: 8 }, ['rs', ...face], 'right'),
  pro: controller('switch2', { yaw: -10, pitch: -15 }, ['ls', 'rs', ...dpad, ...face]),
  w: cap('60', 'KeyW', -18, -32),
  a: cap('60', 'KeyA', -24, -27),
  s: cap('60', 'KeyS', -17, -32),
  d: cap('60', 'KeyD', -12, -35),
  escape: cap('tkl', 'Escape', 24, -28),
  command: cap('macbook', 'MetaLeft', -20, -28),
  arrow: cap('75', 'ArrowUp', -28, -20),
  enter: cap('ansi', 'Enter', 18, -36),
}
