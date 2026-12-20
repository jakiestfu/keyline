import { useState } from 'react'
import { AlertCircle, RotateCcw, Undo2, Redo2 } from 'lucide-react'
import project from '../../../project.json'
import { Button } from './components/ui'
import { Editor, CopyButton } from './editor'
import { Language } from './share'
import { Preview } from './preview'
import { usePlayground } from './use-playground'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './style.css'

export default function App() {
  const playground = usePlayground()
  const { large, raw, code, error, parse, reset, language, config, canUndo, canRedo, restore } =
    playground
  const [tab, switchTab] = useState('json')
  const editing = tab === 'json'
  const source = editing ? raw : code
  return (
    <div className={'app' + (large ? ' expanded' : '')}>
      <main>
        <section className="left-pane">
          <div className="bar">
            <a className="brand" href={import.meta.env.BASE_URL}>
              <img src={import.meta.env.BASE_URL + 'mark.svg'} width="31" height="31" alt="" />
              {project.name}
            </a>
            <div className="tabs">
              <button aria-pressed={editing} onClick={() => switchTab('json')}>
                Bindings
              </button>
              <button disabled={!!error} aria-pressed={!editing} onClick={() => switchTab('code')}>
                Code
              </button>
            </div>
            <CopyButton compact title={editing ? 'Copy JSON' : 'Copy source'} text={source} />
          </div>
          <Editor key={tab} invalid={!!error} code={source} onEdit={editing ? parse : undefined} />
          <div className="foot">
            {editing ? (
              <>
                {error ? (
                  <span id="bindings-error" role="alert" className="invalid">
                    <AlertCircle size={14} />
                    {error}
                  </span>
                ) : (
                  <span />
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
                <Language lang={config.lang} set={language} />
                <CopyButton text={code} title="Copy code" />
              </>
            )}
          </div>
        </section>
        <Preview playground={playground} />
      </main>
    </div>
  )
}
