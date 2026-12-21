import { readFile } from 'node:fs/promises'
import { Marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import bash from 'highlight.js/lib/languages/bash'
import { renderSvg } from '@keyline/core/svg'
import project from '../../../project.json'
import Contents from './contents'
import FeatureMatrix from './feature-matrix'

hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('bash', bash)

export default async function Guide() {
  const source = await readFile('../../docs.md', 'utf8')
  const sections = []
  const markdown = new Marked({
    renderer: {
      heading({ text, depth }) {
        const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        if (depth === 2) sections.push({ id, text })
        return `<h${depth} id="${id}">${text}</h${depth}>`
      },
      link(token) {
        if (token.href.startsWith('./'))
          token.href = project.repository + '/blob/main/' + token.href.slice(2)
        if (
          token.href === project.homepage + 'editor/' ||
          token.href === project.homepage + 'integrate/' ||
          token.href === project.homepage + 'bindings.schema.json' ||
          token.href.startsWith(project.homepage + 'examples/')
        )
          token.href = '../' + token.href.slice(project.homepage.length)
        return false
      },
      code({ text, lang }) {
        if (!hljs.getLanguage(lang)) return false
        return '<pre><code>' + hljs.highlight(text, { language: lang }).value + '</code></pre>'
      },
    },
  })
  const tokens = markdown.lexer(source)
  const matrix = tokens.findIndex(
    (token) => token.type === 'table' && token.header[0].text === 'Feature',
  )
  const legend = tokens.findLastIndex((token, i) => i < matrix && token.type !== 'space')
  if (!tokens[legend]?.text?.startsWith('☑')) {
    throw new Error('Expected a checkbox legend immediately before the feature matrix in docs.md')
  }
  const intro = markdown.parser(tokens.slice(0, legend))
  const guide = markdown.parser(tokens.slice(matrix + 1))
  const diagram = renderSvg([{ label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'] }], {
    mode: 'single',
    layout: 'macbook',
    paper: '#faf9f5',
    ink: '#121212',
  })
  return (
    <main id="guide">
      <Contents sections={sections} />
      <article>
        <div className="example" dangerouslySetInnerHTML={{ __html: diagram }} />
        <div dangerouslySetInnerHTML={{ __html: intro }} />
        <FeatureMatrix legend={tokens[legend].text} table={tokens[matrix]} />
        <div dangerouslySetInnerHTML={{ __html: guide }} />
      </article>
    </main>
  )
}
