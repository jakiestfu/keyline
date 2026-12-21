import { repository } from '../../../package.json'

function source(file: string) {
  const repo = repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
  return `${repo}/blob/main/packages/${file}`
}

const links = {
  js: source('core/src/browser.ts'),
  react: source('react/src/index.ts'),
  godot: {
    prompt: source('pack/native/godot/keyline_prompt.gd'),
    diagram: source('pack/native/godot/keyline_diagram.gd'),
  },
  unity: {
    prompt: source('pack/native/unity/Runtime/KeylinePrompt.cs'),
    diagram: source('pack/native/unity/Runtime/KeylineDiagram.cs'),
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
      className="text-sm font-medium hover:underline"
      target="_blank"
      rel="noopener noreferrer"
    >
      View source
    </a>
  )
}
