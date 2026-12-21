import { triggerPresets } from '../packages/core/dist/index.js'
const playing = [
  { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
  { label: 'Reload', key: 'r', gamepad: { button: 'west' } },
  { label: 'Sprint', code: 'ShiftLeft', gamepad: { button: 'rt' } },
]
const menu = [
  { label: 'Confirm', code: 'Enter', gamepad: { button: 'east' } },
  { label: 'Back', code: 'Escape', gamepad: { button: 'select' } },
  {
    label: 'Navigate',
    codes: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'],
    gamepad: { button: 'up' },
  },
]
const combat = [
  { label: 'Aim', key: 'q', gamepad: { button: 'lt' } },
  { label: 'Fire', key: 'f', gamepad: { button: 'rt' } },
  { label: 'Look', key: 'v', gamepad: { stick: 'right' } },
]
const cases = [
  ['overview', playing, { mode: 'full' }],
  ['fitted', playing, { mode: 'fitted' }],
  ['pressed', playing, { mode: 'fitted', pressed: ['KeyE', 'south'] }],
  ['minimal', playing, { mode: 'fitted', labels: false }],
  ['list', playing, { mode: 'list' }],
  ['rtl', menu, { mode: 'list', direction: 'rtl' }],
  ['columns', playing, { mode: 'full', labelLayout: 'columns' }],
  ['spatial', playing, { mode: 'full', labelLayout: 'spatial' }],
  ['movement', playing, { mode: 'single', action: '0' }],
  ['equip', playing, { mode: 'single', action: '1' }],
  ['menu', menu, { mode: 'full' }],
  ['aim', combat, { mode: 'fitted' }],
  ['trigger', combat, { mode: 'single', action: '1' }],
  ['cluster', playing.slice(0, 1), { mode: 'fitted' }],
]
const themes = {
  light: { paper: '#faf9f5', ink: '#121212' },
  dark: { paper: '#121212', ink: '#faf9f5' },
}

export function* snapshotCases(device, id) {
  const profile = device === 'keyboard' ? { layout: id } : { controller: id }
  const samples = [...cases, ['rotated', playing, { rotation: { yaw: 32, pitch: 22 } }]]
  if (device === 'keyboard') {
    samples.push([
      'keycap',
      playing,
      { mode: 'single', action: '1', rotation: { yaw: -22, pitch: -30 } },
    ])
    for (const language of ['fr', 'de']) samples.push([language, playing, { mode: 'fitted', language }])
    samples.push(['chord', [{ chord: ['ShiftLeft', 'KeyE'], label: 'Drop' }], { mode: 'single' }])
  }
  if (device === 'gamepad') {
    if (id === 'joy-con' || id === 'joy-con-2') {
      for (const joyCon of ['left', 'right'])
        samples.push([
          joyCon,
          playing,
          { joyCon, rotation: { yaw: joyCon === 'left' ? -22 : 20, pitch: -10 } },
        ])
    }
    for (const rt of [0, 0.5, 1])
      samples.push([
        'mesh-' + rt * 100,
        combat,
        { rotatable: true, triggers: { view: 'iso', travel: { rt } } },
      ])
    samples.push(['mesh-rear', playing, { rotation: { yaw: 180, pitch: 0 } }])
    for (const key of ['low', 'high', 'rear', 'rear-quarter']) {
      samples.push([
        key,
        combat,
        {
          mode: 'full',
          triggers: { ...triggerPresets[key], display: 'only', focus: 'rt', travel: { rt: 1 } },
        },
      ])
    }
    samples.push(
      ['front', playing, { mode: 'full', triggers: { view: 'front' } }],
      [
        'quarter-half-press',
        combat,
        { mode: 'full', triggers: { display: 'only', angle: 35, tilt: 20, travel: { rt: 0.5 } } },
      ],
      ['quarter', combat, { mode: 'full', triggers: { view: 'quarter', display: 'only', focus: 'rt' } }],
      ['flat', combat, { mode: 'full', triggers: { view: 'flat', display: 'only', focus: 'rt' } }],
      [
        'flat-pressed',
        combat,
        {
          mode: 'full',
          triggers: { view: 'flat', display: 'only', focus: 'lt', zoom: 2.5, travel: { lt: 1 } },
        },
      ],
      ['isometric', combat, { mode: 'full', triggers: { view: 'iso', display: 'only', focus: 'rt' } }],
      [
        'shoulder-side',
        combat,
        { mode: 'full', triggers: { display: 'only', view: 'side', travel: { lt: 1 } } },
      ],
      ['lower-inset', playing, { mode: 'full', triggers: { display: 'bound', placement: 'below' } }],
    )
  }
  for (const [title, controls, settings] of samples) {
    for (const [theme, colors] of Object.entries(themes)) {
      const file = device + '/' + id + '/' + title + '-' + theme + '.svg'
      yield {
        file,
        title,
        theme,
        controls,
        colors,
        options: { opaque: true, device, ...profile, ...settings, ...colors },
      }
    }
  }
}
