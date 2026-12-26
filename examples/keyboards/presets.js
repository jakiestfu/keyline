import { initial } from '../../apps/site/src/playground.ts'
import { examples, exampleConfig } from '../../apps/site/src/examples/catalog.ts'
const group = [
  ['movement', 'macbook', 'fitted', 'Movement and equipment'],
  ['photoshop', 'macbook', 'fitted', 'Photoshop'],
  ['ableton-live', 'macbook', 'fitted', 'Ableton Live'],
  ['youtube', 'ansi', 'fitted', 'YouTube'],
  ['blender', 'tkl', 'fitted', 'Blender'],
  ['vscode', 'macbook', 'list', 'VS Code'],
  ['silksong', 'tkl', 'full', 'Silksong'],
  ['flight', '75', 'full', 'Flight controls'],
  ['minecraft', '60', 'fitted', 'Minecraft'],
  ['apex-legends', 'tkl', 'fitted', 'Apex Legends'],
  ['portal-2', 'split', 'full', 'Portal 2'],
  ['stardew-valley', 'ansi', 'single', 'Stardew Valley'],
  ['factorio', 'tkl', 'list', 'Factorio'],
  ['equip', 'ansi', 'single', 'Equip'],
  ['command', 'ansi', 'single', 'VS Code · Command palette'],
  ['wasd', '60', 'rotate', 'Movement keys'],
  ['split', 'split', 'rotate', 'Split keyboard'],
]
export const cases = group.map(([id, layout, mode, title]) => {
  const example = examples.find((e) => e.id === (id === 'command' ? 'vscode' : id))
  const get = (l) =>
    (example ? exampleConfig(example, l).bindings : initial.bindings).map(({ gamepad, ...rest }) => rest)
  const controls = get(layout)
  const options = {
    layout,
    device: 'keyboard',
    mode: mode === 'rotate' ? (id === 'wasd' ? 'single' : 'full') : mode,
    ink: '#121212',
    paper: '#faf9f5',
    interactive: true,
    labels: example?.labels,
    ...example?.extra,
  }
  if (options.mode === 'single') options.action = String(id === 'equip' ? 1 : id === 'command' ? 2 : 0)
  if (mode === 'rotate')
    Object.assign(options, { rotation: { yaw: -24, pitch: -28 }, rotatable: true, labels: false })
  if (id === 'silksong') options.labelScale = 1.28
  return {
    id,
    title,
    mode,
    controls,
    options,
    source: example?.reference,
    mac: example?.id === 'vscode' ? get('macbook') : null,
    pc: example?.id === 'vscode' ? get('ansi') : null,
  }
})
