import { ThemeButton } from '../ThemeButton'
import { useDark } from '../appearance'
import { LabelLayout } from '../LabelLayout'
import 'keyline-ui/meshes'
import { resolveBindings, type Options } from 'keyline-ui'
import { Viewer } from 'keyline-ui/react'
import { useEffect, useState } from 'react'
import { Select } from '../components/ui'
import { Editor, CopyButton } from '../editor'
import { cliExample, derive, type Config } from '../playground'
import project from '../project.ts'
import { examples, exampleConfig } from './catalog'
import '../style.css'
import './examples.css'

const tabs = { react: 'React', js: 'JS', cli: 'CLI', json: 'JSON' }
const modes = ['full', 'fitted', 'single', 'list', 'rotate', 'text'] as const
const catalog = {
  Games: examples.filter((item) => (item.category ?? 'Games') === 'Games'),
  Applications: examples.filter((item) => item.category === 'Applications'),
}
const categories = Object.fromEntries(
  Object.entries(catalog).map(([section, items]) => [
    section,
    Object.fromEntries(items.map(({ id, title }) => [id, title])),
  ]),
)

function actionChoices(config: Config, options: Options) {
  const { groups } = resolveBindings(config.bindings, { ...options, action: undefined, mode: 'full' })
  return Object.fromEntries(
    groups.map(({ id, label, keys }) => {
      const repeated = groups.some((g) => g.id !== id && g.label === label)
      const key = keys.map((k) => k.legend || k.id).join(' + ')
      return [id, repeated ? label + ' · ' + key : label]
    }),
  )
}

export default function Examples() {
  const [example, select] = useState(examples[0])
  const [selection, set] = useState(() => exampleConfig(examples[0]))
  const config = {
    ...selection,
    dark: useDark(),
    triggers:
      selection.mode === 'single' || !selection.triggers.travel
        ? selection.triggers
        : { travel: selection.triggers.travel },
  }
  const [tab, show] = useState<keyof typeof tabs>('react')

  useEffect(() => {
    function load() {
      const current = examples.find((item) => item.id === location.hash.slice(1)) ?? examples[0]
      select(current)
      set(exampleConfig(current))
    }
    load()
    window.addEventListener('hashchange', load)
    return () => window.removeEventListener('hashchange', load)
  }, [])

  useEffect(() => {
    const rotate = (event: Event) =>
      set((current) => ({ ...current, rotation: (event as CustomEvent).detail }))
    window.addEventListener('controls-rotate', rotate)
    return () => window.removeEventListener('controls-rotate', rotate)
  }, [])
  const view = config.rotatable ? 'rotate' : config.text ? 'text' : config.mode
  const lang = tab === 'react' ? tab : 'js'
  const { options, code, install } = derive({ ...config, lang })
  const source =
    tab === 'cli'
      ? cliExample(config.bindings, options)
      : tab === 'json'
        ? JSON.stringify(
            { $schema: project.homepage + 'bindings.schema.json', controls: config.bindings, options },
            null,
            2,
          )
        : code
  const edit = '../editor/#play=' + encodeURIComponent(JSON.stringify({ ...config, lang }))
  const change = (patch: Partial<Config>) => set({ ...selection, ...patch })
  const device = (id: string) => {
    const next = exampleConfig(example, id)
    const current = config.bindings.find((b, i) => (b.id ?? String(i)) === config.action)
    const index = next.bindings.findIndex((b) =>
      current?.id ? b.id === current.id : b.label === current?.label,
    )
    const action = index === -1 ? next.action : (next.bindings[index].id ?? String(index))
    set({
      ...next,
      mode: config.mode,
      action,
      rotatable: config.rotatable,
      text: config.text,
      rotation: config.rotation,
      direction: config.direction,
      labelLayout: config.labelLayout,
    })
  }

  return (
    <div className="gallery">
      <header>
        <a className="brand" href="../">
          <img src={import.meta.env.BASE_URL + 'mark.svg'} width="26" height="26" alt="" />
          {project.name}
        </a>
        <h1>Examples</h1>
        <ThemeButton />
        <a href="../docs/" data-astro-reload>
          Docs
        </a>
        <a className="open-editor" href={edit}>
          Open editor
        </a>
      </header>
      <main>
        <nav aria-label="Examples">
          {Object.entries(catalog).map(([category, items]) => (
            <section key={category}>
              <h2>{category}</h2>
              {items.map(({ id, title }) => (
                <a
                  key={id}
                  data-astro-reload
                  href={'#' + id}
                  aria-current={id === example.id ? 'page' : undefined}
                >
                  {title}
                </a>
              ))}
            </section>
          ))}
        </nav>
        <section aria-label="Example code" className="example-code">
          <div className="bar">
            <div className="tabs" role="group" aria-label="Code format">
              {Object.entries(tabs).map(([id, title]) => (
                <button key={id} aria-pressed={tab === id} onClick={() => show(id as keyof typeof tabs)}>
                  {title}
                </button>
              ))}
            </div>
            <CopyButton text={source} compact title="Copy code" />
          </div>
          <div className="editor-frame">
            <Editor key={example.id + tab} code={source} />
          </div>
          <div className="code-note">
            {tab === 'json' ? (
              <a href="../bindings.schema.json">JSON Schema</a>
            ) : tab === 'cli' ? (
              <a href="../docs/#command-line" data-astro-reload>
                Install the CLI
              </a>
            ) : (
              <code>{install}</code>
            )}
            {tab === 'js' && <code>{'<div id="controls"></div>'}</code>}
          </div>
        </section>
        <section className="example-preview" aria-label="Diagram">
          <div className="bar">
            <h2>
              {example.title}
              <small>{example.topic}</small>
            </h2>
            <Select
              label="Example"
              items={categories}
              value={example.id}
              change={(id) => {
                location.hash = id
              }}
            />
            {example.reference && (
              <a href={example.reference} target="_blank" rel="noopener noreferrer">
                Control reference
              </a>
            )}
          </div>
          <div className="example-art">
            <Viewer
              controls={config.bindings}
              {...options}
              className={view === 'single' ? 'one' : view === 'list' ? 'list' : ''}
            />
          </div>
          <div className="example-settings" role="group" aria-label="Preview options">
            <div className="segmented" role="group" aria-label="Platform">
              {Object.entries(example.devices).map(([id, title]) => (
                <button key={id} aria-pressed={config.device === id} onClick={() => device(id)}>
                  {title}
                </button>
              ))}
            </div>
            <div className="view-row">
              <div className="segmented" role="group" aria-label="View">
                {modes.map((mode) => (
                  <button
                    key={mode}
                    aria-pressed={view === mode}
                    onClick={() =>
                      change({
                        mode: mode === 'rotate' || mode === 'text' ? 'full' : mode,
                        rotatable: mode === 'rotate',
                        text: mode === 'text',
                        rotation: mode === 'rotate' ? { yaw: -26, pitch: -18 } : undefined,
                      })
                    }
                  >
                    {mode[0].toUpperCase() + mode.slice(1)}
                  </button>
                ))}
              </div>
              {config.labels && (view === 'full' || view === 'fitted') && (
                <LabelLayout config={config} change={change} />
              )}
              {config.mode === 'list' && (
                <button
                  className="direction"
                  aria-pressed={config.direction === 'rtl'}
                  onClick={() => change({ direction: config.direction === 'rtl' ? 'ltr' : 'rtl' })}
                >
                  RTL
                </button>
              )}
              {config.mode === 'single' && (
                <Select
                  label="Action"
                  items={{ '': actionChoices(config, options) }}
                  value={config.action}
                  change={(action) => change({ action })}
                />
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
