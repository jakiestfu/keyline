import { cliExample } from './playground'
import { useRef, useState } from 'react'
import { AlertCircle, Download, FileUp, RotateCcw, Undo2, Redo2 } from 'lucide-react'
import { save } from './share'
import project from './project.ts'
import { Button } from './components/ui'
import { Editor, CopyButton } from './editor'
import { Preview } from './preview'
import { usePlayground } from './use-playground'
import './style.css'

const tabs = { json: 'Bindings', js: 'JS', react: 'React', cli: 'CLI' } as const

export default function App() {
  const playground = usePlayground()
  const file = useRef<HTMLInputElement>(null)
  const { large, raw, code, error, parse, reset, language, config, canUndo, canRedo, restore } =
    playground
  const [panel, show] = useState<'json' | 'source' | 'cli'>('json')
  const tab = panel === 'source' ? config.lang : panel
  const editing = tab === 'json'
  const source = editing
    ? raw
    : tab === 'cli'
      ? cliExample(config.bindings, playground.view.options)
      : code
  return (
    <div className={'app' + (large ? ' expanded' : '')}>
      <main>
        <section className="left-pane">
          <div className="bar">
            <a className="brand" href={import.meta.env.BASE_URL}>
              <img src={import.meta.env.BASE_URL + 'mark.svg'} width="31" height="31" alt="" />
              {project.name}
            </a>
            <div className="tabs" role="group" aria-label="Editor view">
              {Object.entries(tabs).map(([id, name]) => (
                <button
                  key={id}
                  disabled={!!error && id !== 'json'}
                  aria-pressed={tab === id}
                  onClick={() => {
                    if (id === 'json' || id === 'cli') show(id)
                    else {
                      language(id)
                      show('source')
                    }
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <CopyButton compact title={editing ? 'Copy JSON' : 'Copy source'} text={source} />
          </div>
          <div className="editor-frame">
            <Editor key={tab} invalid={!!error} code={source} onEdit={editing ? parse : undefined} />
          </div>
          <div className="foot">
            {editing ? (
              <>
                <input
                  hidden
                  type="file"
                  ref={file}
                  accept=".json,application/json"
                  onChange={(event) => {
                    const input = event.currentTarget
                    const selected = input.files?.[0]
                    input.value = ''
                    if (selected) void playground.openFile(selected)
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  title="Import JSON"
                  aria-label="Import JSON"
                  onClick={() => file.current?.click()}
                >
                  <FileUp />
                  <span className="hidden sm:inline">Import</span>
                </Button>
                {error ? (
                  <span id="bindings-error" role="alert" className="invalid">
                    <AlertCircle size={14} />
                    {error}
                  </span>
                ) : (
                  <div className="mr-auto">
                    <Button
                      size="sm"
                      variant="ghost"
                      title="Download JSON"
                      aria-label="Download JSON"
                      onClick={() =>
                        save(
                          new Blob([playground.view.document + '\n'], { type: 'application/json' }),
                          'controls.json',
                        )
                      }
                    >
                      <Download />
                      JSON
                    </Button>
                  </div>
                )}
                <div className="flex items-center">
                  <Button size="sm" variant="ghost" onClick={reset}>
                    <RotateCcw />
                    Reset
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Undo"
                    title="Undo"
                    disabled={!canUndo || !!error}
                    onClick={() => restore('undo')}
                  >
                    <Undo2 />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Redo"
                    title="Redo"
                    disabled={!canRedo || !!error}
                    onClick={() => restore('redo')}
                  >
                    <Redo2 />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="source-name">
                  {tab === 'cli' ? 'Shell' : tab === 'react' ? 'GameControls.jsx' : 'game-controls.js'}
                </span>
                <CopyButton text={source} title="Copy code" />
              </>
            )}
          </div>
        </section>
        <Preview playground={playground} />
      </main>
    </div>
  )
}
