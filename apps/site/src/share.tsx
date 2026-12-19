import { useState } from 'react'
import { ArrowUpRight, BookOpen, Download } from 'lucide-react'
import type { Binding, Options } from '@keyline/core'
import { Dialog, Button, Select } from './components/ui'
import { CopyButton, Highlight } from './editor'
import project from '../../../project.json'
export function format(list: readonly Binding[]) {
  return (
    '[\n' +
    list
      .map(
        (item) =>
          '  {\n' +
          Object.entries(item)
            .map(
              ([key, v]) =>
                '    ' +
                JSON.stringify(key) +
                ': ' +
                JSON.stringify(v).replace(/("(?:[^"\\]|\\.)*")|([:,])/g, (_, str, p) => str ?? p + ' '),
            )
            .join(',\n') +
          '\n  }',
      )
      .join(',\n') +
    '\n]'
  )
}
export function snippet(bindings: readonly Binding[], opts: Options, lang: string) {
  const data =
    'const bindings = ' +
    format(bindings) +
    '\n\nconst options = ' +
    JSON.stringify(opts, null, 2) +
    '\n\n'
  return lang === 'react'
    ? '"use client"\nimport { Viewer } from "./react.js"\n\n' +
        data +
        'export default function GameControls() {\n  return <Viewer controls={bindings} {...options} />\n}'
    : 'import { mount } from "./core.js"\n\n' +
        data +
        'const view = mount(\n  document.querySelector("#controls"),\n  bindings, options\n)\n\n// On teardown, call view.destroy()'
}
export function Language({ lang, set }: { lang: string; set: (v: string) => void }) {
  return (
    <Select
      label="Framework"
      value={lang}
      change={set}
      items={{ '': { js: 'Vanilla JS', react: 'React' } }}
    />
  )
}
const filesBase = import.meta.env.DEV ? project.homepage : '../'
const install = 'curl -fsSL ' + project.homepage + 'install.sh | bash'

function CliDownloads() {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer">Command line</summary>
      <div className="mt-3 flex flex-col gap-3">
        <code className="break-all">{install}</code>
        <div className="flex items-center flex-wrap gap-3">
          <CopyButton title="Copy install command" text={install} />
          <a className="underline" href={filesBase + 'install.sh'}>
            Inspect script
          </a>
          <a className="underline" href={filesBase + 'cli/example.json'}>
            Example JSON
          </a>
        </div>
        {Object.entries({ darwin: 'macOS', win32: 'Windows', linux: 'Linux' }).map(([os, label]) => (
          <div key={os} className="flex items-center gap-4">
            <span className="w-20">{label}</span>
            {['arm64', 'x64'].map((arch) => {
              const suffix =
                os === 'darwin' ? 'jsc.tar.gz' : os === 'win32' ? 'quickjs.zip' : 'quickjs.tar.gz'
              return (
                <a
                  key={arch}
                  className="underline"
                  download
                  href={filesBase + 'cli/' + [project.command, os, arch, suffix].join('-')}
                >
                  {arch === 'arm64' ? 'ARM64' : os === 'darwin' ? 'Intel' : 'x64'}
                </a>
              )
            })}
          </div>
        ))}
      </div>
    </details>
  )
}
export function Share({
  lang,
  set,
  code,
  disabled,
  bindings,
}: {
  lang: string
  set: (v: string) => void
  code: string
  disabled: boolean
  bindings: readonly Binding[]
}) {
  const [status, setStatus] = useState('')
  const js = lang === 'js'
  const instructions =
    'Integrate ' +
    project.name +
    ' into this game. Use the local ' +
    (js ? 'core.js module' : 'core.js and react.js modules') +
    ' from the downloaded folder. Place them beside the integration, preserving the relative imports. Inspect this project for its existing input map, theme and controls screen first. Use the app’s actual bindings when available, keeping the sample data as a fallback. Match its font and two contrasting colors. Keep the diagram responsive and readable, with a text alternative. Do not register gameplay actions or duplicate the game’s input handler. ' +
    (js
      ? 'Create a #controls container before mounting and call destroy when removed.'
      : 'Render the component in a client boundary and check hydration.') +
    ' Verify keyboard, controller fallback and small screens. Start with this code.\n\n' +
    code
  async function download() {
    setStatus('Preparing…')
    try {
      const { strToU8, zipSync } = await import('fflate')
      const files: Record<string, Uint8Array> = {}
      const meshes = code.includes('"rotatable": true')
      for (const file of [
        'core.js',
        ...(js ? [] : ['react.js']),
        ...(meshes ? ['MODEL-LICENSE.txt'] : []),
      ]) {
        const res = await fetch('../downloads/' + (meshes && file === 'core.js' ? 'core-3d.js' : file))
        if (!res.ok) throw Error('Module unavailable')
        files[file] = new Uint8Array(await res.arrayBuffer())
      }
      files['bindings.json'] = strToU8(format(bindings))
      files[js ? 'game-controls.js' : 'GameControls.jsx'] = strToU8(code)
      if (js)
        files['index.html'] = strToU8(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Game controls</title><style>body{display:grid;place-items:center;min-height:100dvh;margin:0;background:' +
            document.querySelector('.drawing svg')!.getAttribute('fill') +
            '}#controls{width:min(90vw,720px);text-align:center}</style><div id="controls"></div><script type="module" src="./game-controls.js"></script></html>',
        )
      files['INTEGRATE.md'] = strToU8(
        instructions.split('Start with this code.')[0] +
          (js
            ? 'Serve this folder with a local HTTP server to try index.html. Import game-controls.js after the #controls element exists.'
            : 'Import GameControls.jsx into the appropriate view in your existing React project.') +
          ' The bindings in the component are an editable copy of bindings.json.',
      )
      const blob = new Blob([new Uint8Array(zipSync(files, { level: 6 }))], { type: 'application/zip' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = project.command + '-' + lang + '.zip'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      setStatus('')
    } catch {
      setStatus('Retry download')
    }
  }
  return (
    <Dialog
      title="Add to game"
      trigger={
        <Button disabled={disabled}>
          Add to game <ArrowUpRight />
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Language lang={lang} set={set} />
          <Button size="sm" onClick={download} disabled={status === 'Preparing…'}>
            <Download />
            {status || 'Download ZIP'}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {js
            ? 'Serve the folder to try index.html, or put core.js and game-controls.js beside your game and add <div id="controls"></div> before loading game-controls.js as a module.'
            : 'Copy the folder into your React app and render <GameControls /> from GameControls.jsx. The ZIP includes this example and both modules.'}
        </p>
        <pre className="snippet">
          <Highlight code={code} />
        </pre>
        <div className="flex justify-between flex-wrap gap-2">
          <CopyButton title="Copy code" text={code} />
          <CopyButton title="Copy agent instructions" text={instructions} />
        </div>
        <CliDownloads />
      </div>
    </Dialog>
  )
}
export function Guide() {
  return (
    <Dialog
      title="Quick guide"
      trigger={
        <Button variant="ghost" aria-label="Guide" className="guide">
          <BookOpen />
          <span>Guide</span>
        </Button>
      }
    >
      <div className="guide-body">
        <h3>Bind actions</h3>
        <p>
          Edit the JSON array. Use <code>key</code> for a character, <code>code</code> for a physical
          position and <code>keys</code> or <code>codes</code> for a shared label. A chord means
          simultaneous presses.
        </p>
        <pre className="snippet">
          {
            '{"key": "e", "label": "Equip"}\n{"codes": ["KeyW", "KeyS"], "label": "Move"}\n{"chord": ["ShiftLeft", "KeyE"], "label": "Drop"}'
          }
        </pre>
        <h3>Preview inputs</h3>
        <p>
          Click the canvas to leave the editor, then press keys or click the drawing. Choose Single and
          pick an action for an inline hint. The Code tab follows your settings.
        </p>
        <h3>Switch devices</h3>
        <p>
          Auto follows the last keyboard or standard gamepad input. On Mac it starts with MacBook.
          Browsers cannot distinguish built-in and Bluetooth keyboards. Pick a specific board to override
          the default.
        </p>
        <p>
          Use <code>gamepad</code> with a <code>button</code> such as south, east, west, north, lb, rb,
          lt or rt, or a <code>stick</code> of left or right. Position names stay the same across
          controllers.
        </p>
      </div>
    </Dialog>
  )
}
