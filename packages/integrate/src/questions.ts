export type Choice = {
  value: string
  label: string
  description: string
  disabled?: boolean
}

export type Question = {
  name: string
  title: string
  choices: readonly Choice[]
}

export const engines = ['godot', 'unity'] as const
export function isEngine(value?: string): value is (typeof engines)[number] {
  return value === 'godot' || value === 'unity'
}

export const questions = {
  goal: {
    name: 'goal',
    title: 'What are you building?',
    choices: [
      {
        value: 'diagram',
        label: 'Control diagrams',
        description: 'Show the controls in a menu or guide.',
      },
      {
        value: 'prompt',
        label: 'Action prompts',
        description: 'Show a key or button, like E to equip.',
      },
      {
        value: 'live',
        label: 'Interactive controls',
        description: 'Show presses, stick motion and trigger travel.',
      },
    ],
  },
  timing: {
    name: 'timing',
    title: 'When should it update?',
    choices: [
      {
        value: 'now',
        label: 'Just once',
        description: 'Download standalone SVGs.',
      },
      {
        value: 'build',
        label: 'At build time',
        description: 'Regenerate files when your bindings change.',
      },
      {
        value: 'runtime',
        label: 'During play',
        description: 'Follow device switches and player settings.',
      },
    ],
  },
  platform: {
    name: 'platform',
    title: 'Where will it run?',
    choices: [
      { value: 'web', label: 'Web', description: 'A browser game, app or website.' },
      { value: 'godot', label: 'Godot', description: 'Godot 4 with InputMap and GDScript.' },
      { value: 'unity', label: 'Unity', description: 'Unity 6 with Input System (preview).' },
      { value: 'unreal', label: 'Unreal Engine', description: 'Coming soon', disabled: true },
      {
        value: 'other',
        label: 'Other build system',
        description: 'Run the CLI before packaging.',
      },
    ],
  },
  build: {
    name: 'build',
    title: 'How do you build?',
    choices: [
      { value: 'node', label: 'Node.js', description: 'Run a script alongside your existing build.' },
      {
        value: 'cli',
        label: 'Standalone CLI',
        description: 'Generate SVGs without a JavaScript runtime.',
      },
      { value: 'ci', label: 'GitHub Actions', description: 'Build and archive assets on every push.' },
    ],
  },
  framework: {
    name: 'framework',
    title: 'What do you use?',
    choices: [
      { value: 'js', label: 'Vanilla JavaScript', description: 'Load an ES module in the browser.' },
      { value: 'react', label: 'React', description: 'Use a component or hook in an existing app.' },
      {
        value: 'framework',
        label: 'Another web framework',
        description: 'Connect a module to your view’s lifecycle.',
      },
    ],
  },
  input: {
    name: 'input',
    title: 'Who handles input?',
    choices: [
      {
        value: 'automatic',
        label: 'Automatic',
        description: 'Listen to the keyboard and connected gamepads.',
      },
      {
        value: 'manual',
        label: 'My game',
        description: 'Drive the view from your existing input events.',
      },
      { value: 'both', label: 'Both', description: 'Combine browser input with events from your game.' },
    ],
  },
} as const satisfies Record<string, Question>

export type Answers = {
  [K in keyof typeof questions]?:
    | (typeof questions)[K]['choices'][number]['value']
    | (K extends 'goal' ? 'detect' : never)
}

export const settings = {
  source: {
    name: 'source',
    title: 'Bindings',
    choices: [
      { value: 'editor', label: 'Editor bindings', description: 'Use the bindings in this export.' },
      { value: 'game', label: 'Game configuration', description: 'Adapt the existing action map.' },
      {
        value: 'player',
        label: 'Player settings',
        description: 'Refresh after a player rebinds a control.',
      },
    ],
  },
  device: {
    name: 'device',
    title: 'Device',
    choices: [
      { value: 'fixed', label: 'Fixed device', description: 'Keep one profile on screen.' },
      {
        value: 'auto',
        label: 'Auto · last input',
        description: 'Follow the last keyboard or gamepad input.',
      },
      { value: 'game', label: 'Game-selected', description: 'Switch profiles from game state.' },
    ],
  },
} as const satisfies Record<string, Question>

export function timing(a: Answers) {
  return a.goal === 'live' || a.goal === 'detect' ? 'runtime' : a.timing
}

// The UI and agent can both walk the tree from an empty or partial answer set.
export function flow(a: Answers): Question[] {
  const q = questions
  // Keep lookup-only exports available to existing API consumers.
  const steps: Question[] =
    a.goal === 'detect'
      ? [
          {
            ...q.goal,
            choices: [{ value: 'detect', label: 'Device detection', description: 'Controller lookup' }],
          },
        ]
      : [q.goal]
  if (!a.goal) return steps
  if (a.goal === 'diagram' || a.goal === 'prompt') steps.push(q.timing)
  const when = timing(a)
  if (!when || when === 'now') return steps
  steps.push({
    ...q.platform,
    choices: q.platform.choices
      .filter((c) => when === 'build' || c.value !== 'other')
      .map((c) =>
        isEngine(c.value) && a.goal === 'live'
          ? { ...c, description: 'Press and release prompts. Analog motion is web only.' }
          : isEngine(c.value) && a.goal === 'detect'
            ? { ...c, description: 'Identify connected gamepads locally. No artwork required.' }
            : c,
      ),
  })
  if (a.platform !== 'web') return steps
  if (when === 'build') steps.push(q.build)
  else {
    steps.push(q.framework)
    if (a.goal !== 'detect') steps.push(q.input)
  }
  return steps
}

export function answer(a: Answers, name: string, value: string): Answers {
  if (name === 'goal' && value === 'detect') return { goal: 'detect' }
  const next: Answers = {}
  for (const q of flow(a)) {
    const id = q.name as keyof Answers
    const selected = q.name === name ? value : a[id]
    if (!q.choices.some((c) => !c.disabled && c.value === selected)) break
    Object.assign(next, { [id]: selected })
    if (id === name) return next
  }
  throw new Error('Unavailable choice for ' + name)
}

export function resolve(a: Answers) {
  let valid: Answers = {}
  for (const question of flow(a)) {
    const value = a[question.name as keyof Answers]
    if (!value) throw new Error('Missing answer for ' + question.name)
    valid = answer(valid, question.name, value)
  }
  const when = timing(valid)!
  const recipe = isEngine(valid.platform)
    ? valid.platform
    : when === 'now'
      ? 'svg'
      : when === 'build'
        ? (valid.build ?? 'cli')
        : valid.goal === 'detect'
          ? 'detect'
          : valid.framework === 'react'
            ? 'react'
            : 'vanilla'
  return { answers: valid, when, recipe } as const
}

export const titles = {
  godot: 'Godot add-on',
  unity: 'Unity package',
  svg: 'SVG assets',
  cli: 'Standalone CLI',
  node: 'Node.js build',
  ci: 'GitHub Actions',
  detect: 'Device detection',
  react: 'React viewer',
  vanilla: 'JavaScript viewer',
}
