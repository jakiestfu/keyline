import { readFile } from 'node:fs/promises'
import { Marked } from 'marked'
import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import bash from 'highlight.js/lib/languages/bash'
import { renderSvg } from '@keyline/core/svg'
import project from '../../../project.json'
import Contents from './contents'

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
      table({ header, rows }) {
        if (sections.at(-1)?.id !== 'feature-matrix') return false
        const cell = (item) => {
          const text = this.parser.parseInline(item.tokens)
          if (text !== '☑' && text !== '☐') return text
          const label = text === '☑' ? 'Supported' : 'Unavailable'
          return `<span role="img" aria-label="${label}">${text}</span>`
        }
        const columns = header.map((item) => `<th scope="col">${cell(item)}</th>`).join('')
        const body = rows
          .map(([feature, ...values]) => {
            const cells = values.map((item) => `<td>${cell(item)}</td>`).join('')
            return `<tr><th scope="row">${cell(feature)}</th>${cells}</tr>`
          })
          .join('')
        return `<div class="matrix" role="region" aria-labelledby="feature-matrix" tabindex="0">
          <table><thead><tr>${columns}</tr></thead><tbody>${body}</tbody></table>
        </div>`
      },
      link(token) {
        if (token.href.startsWith('./'))
          token.href = project.repository + '/blob/main/' + token.href.slice(2)
        if (
          token.href === project.homepage + 'editor/' ||
          token.href === project.homepage + 'integrate/'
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
  const html = markdown.parse(source)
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
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    </main>
  )
}
