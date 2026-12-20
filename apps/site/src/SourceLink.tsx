import core from '../../../packages/core/package.json'
import react from '../../../packages/react/package.json'
import pack from '../../../packages/pack/package.json'

function source(pkg: typeof core.repository, file: string) {
  const repo = pkg.url.replace(/^git\+/, '').replace(/\.git$/, '')
  return `${repo}/blob/main/${pkg.directory}/${file}`
}

const links = {
  js: source(core.repository, 'src/browser.ts'),
  react: source(react.repository, 'src/index.ts'),
  godot: {
    prompt: source(pack.repository, 'native/godot/keyline_prompt.gd'),
    diagram: source(pack.repository, 'native/godot/keyline_diagram.gd'),
  },
  unity: {
    prompt: source(pack.repository, 'native/unity/Runtime/KeylinePrompt.cs'),
    diagram: source(pack.repository, 'native/unity/Runtime/KeylineDiagram.cs'),
  },
}

type Target = { platform: 'js' | 'react' } | { platform: 'godot' | 'unity'; prompt: boolean }

export function SourceLink(target: Target) {
  const href =
    'prompt' in target
      ? links[target.platform][target.prompt ? 'prompt' : 'diagram']
      : links[target.platform]
  return (
    <a
      href={href}
      className="text-sm font-medium underline-offset-4 hover:underline"
      target="_blank"
      rel="noopener noreferrer"
    >
      View source
    </a>
  )
}
