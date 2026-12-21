# Integration wizard

The wizard starts with timing. **Now** opens the editor. **At build time** recommends the standalone CLI for any engine. **At runtime** asks for JavaScript, React, Godot or Unity. Only Godot and Unity need a choice between prompts and diagrams.

Use `guideSteps(answers)` to read the questions, `choose(answers, name, value)` to make a choice and `recommend(answers, project)` for the steps, code and AI prompt. Pass the workspace project configuration as `project`. Handle `timing === 'now'` by linking to the editor.

```js
import { choose, recommend } from 'keyline-ui/integrate'

const runtime = choose({}, 'timing', 'runtime')
const react = choose(runtime, 'runtime', 'react')
const { steps, prompt } = recommend(react, project)
```

## Programmatic exports

The lower-level API also supports explicit input policies, Node scripts, GitHub Actions and batch exports.

```js
import { answer, flow, plan, integration, generateFiles } from 'keyline-ui/integrate'

let answers = {}
const question = flow(answers)[0]
answers = answer(answers, question.name, 'diagram')
answers = answer(answers, 'timing', 'now')

const setup = {
  bindings: [{ key: 'e', label: 'Equip', gamepad: { button: 'south' } }],
  options: { mode: 'fitted' },
  profiles: ['macbook', 'switch-2'],
}
const resolved = plan(answers, setup)
const { steps, prompt } = integration(resolved, project)
const { files, modules, directory } = generateFiles(resolved, project)
```

Pass the name, command and homepage from the workspace project configuration as `project`. Each answer discards later choices. Use `flow(answers)` to find the next unanswered question and honor disabled choices. Optional `actions` selects prompt IDs, `source` selects editor, game or player bindings and `device` selects fixed, auto or game-driven profiles.

The file map contains text. The module map pairs local filenames with downloadable bundles under the homepage's `downloads/` path. Prefix both with `directory` except for GitHub workflow files, which belong at the repository root. Import `keyline-ui/meshes` before generating static assets that need the detailed controller pack.

For a native plan, extract the returned adapter ZIP at the output root. Detection-only plans are complete at this point. For artwork, pass `packConfig(plan)` to `browserPack` from `keyline-ui/pack` or `nodePack` from `keyline-ui/pack/node`, then place its files under `destinations[plan.recipe]`. The wizard does these steps for the user.
