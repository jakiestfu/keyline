# Integration wizard

The website and agent instructions use one decision tree. This package runs in Node and the browser without React.

```js
import { answer, flow, plan, integration, generateFiles } from '@keyline/integrate'

let answers = {}
const question = flow(answers)[0]
answers = answer(answers, question.name, 'diagram')
answers = answer(answers, 'timing', 'now')

const setup = {
  bindings: [{ key: 'e', label: 'Equip', gamepad: { button: 'south' } }],
  options: { mode: 'fitted' },
  profiles: ['macbook', 'switch2'],
}
const resolved = plan(answers, setup)
const { steps, prompt } = integration(resolved, project)
const { files, modules, directory } = generateFiles(resolved, project)
```

Pass the name, command and homepage from the workspace project configuration as `project`. Each answer discards later choices. Use `flow(answers)` to find the next unanswered question and honor disabled choices. Optional `actions` selects prompt IDs, `source` selects editor, game or player bindings and `device` selects fixed, auto or game-driven profiles.

The file map contains text. The module map pairs local filenames with downloadable bundles under the homepage's `downloads/` path. Prefix both with `directory` except for GitHub workflow files, which belong at the repository root. Import `@keyline/core/meshes` before generating static assets that need the detailed controller pack.

For a native plan, extract the returned adapter ZIP at the output root. Detection-only plans are complete at this point. For artwork, pass `packConfig(plan)` to `browserPack` or `nodePack` in `@keyline/pack`, then place its files under `destinations[plan.recipe]`. The wizard does these steps for the user.
