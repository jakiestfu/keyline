import { useState } from 'react'
import { ArrowUpRight, BookOpen, Download, Plus } from 'lucide-react'
import type { Options, ControlsDescription } from '@keyline/core'
import { Dialog, Button, Select } from './components/ui'
import { CopyButton, Highlight } from './editor'
import project from '../../../project.json'
import { shareLink, type Config, type View } from './playground'

function save(blob: Blob, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Keep live button states, detected profiles and hardware legends from the current frame.
export function downloadSvg(frame: SVGSVGElement, device: string, options: Options) {
  const svg = frame.cloneNode(true) as SVGSVGElement
  svg.removeAttribute('aria-hidden')
  const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  const box = svg.viewBox.baseVal
  for (const field of ['x', 'y', 'width', 'height'] as const)
    rect.setAttribute(field, String(box[field]))
  rect.setAttribute('fill', options.paper!)
  rect.setAttribute('stroke', 'none')
  svg.prepend(rect)
  save(
    new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
    project.command + '-' + device + '-' + options.mode + '.svg',
  )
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
  config,
  set,
  view,
  disabled,
  description,
}: {
  config: Config
  set: (v: string) => void
  view: View
  disabled: boolean
  description: ControlsDescription
}) {
  const { lang, bindings } = config
  const { options, code, json } = view
  const [status, setStatus] = useState('')
  const js = lang === 'js'
  const instructions =
    'Integrate ' +
    project.name +
    ' into this game. Use the local ' +
    (js ? 'core.js module' : 'core.js and react.js modules') +
    ' from the downloaded folder. Place them beside the integration, preserving the relative imports. Inspect this project for its existing input map, theme and controls screen first. Use the app’s actual bindings when available, keeping the sample data as a fallback. Match its font and two contrasting colors. Keep the diagram responsive and readable, with a text alternative. Use controls.alt.txt or controls.accessibility.json for the exported profile. On remap or device switch, refresh instructions from describeControls or controls-description. Keep camera controls keyboard accessible. Do not register gameplay actions or duplicate the game’s input handler. ' +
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
      const meshes = options.device === 'auto' || options.device === 'gamepad'
      for (const file of [
        'core.js',
        ...(js ? [] : ['react.js']),
        ...(meshes ? ['MODEL-LICENSE.txt'] : []),
      ]) {
        const res = await fetch('../downloads/' + (meshes && file === 'core.js' ? 'core-3d.js' : file))
        if (!res.ok) throw Error('Module unavailable')
        files[file] = new Uint8Array(await res.arrayBuffer())
      }
      files['controls.alt.txt'] = strToU8(description.alt + '\n')
      files['controls.accessibility.json'] = strToU8(JSON.stringify(description, null, 2) + '\n')
      files['bindings.json'] = strToU8(json)
      files['controls.json'] = strToU8(JSON.stringify({ controls: bindings, options }, null, 2) + '\n')
      files[js ? 'game-controls.js' : 'GameControls.jsx'] = strToU8(code)
      if (js)
        files['index.html'] = strToU8(
          '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Game controls</title><style>body{display:grid;place-items:center;min-height:100dvh;margin:0;background:' +
            options.paper +
            ';color:' +
            options.ink +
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
      save(blob, project.command + '-' + lang + '.zip')
      setStatus('')
    } catch {
      setStatus('Retry download')
    }
  }
  return (
    <Dialog
      title="Add to game"
      trigger={
        <Button disabled={disabled} aria-label="Add to game" className="add-game">
          <span>
            Add<span className="add-suffix"> to game</span>
          </span>
          <ArrowUpRight className="add-arrow" />
          <Plus className="add-plus" />
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <a
            className="font-medium underline underline-offset-4 text-sm"
            href={'../integrate/#play=' + encodeURIComponent(JSON.stringify(config))}
          >
            Integration wizard
          </a>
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
          <CopyButton title="Copy playground link" text={() => shareLink(config, location.href)} />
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
        <a className="underline" href={import.meta.env.BASE_URL + 'docs/'} data-astro-reload>
          Documentation
        </a>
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
          pick an action for an inline hint. The JS, React and CLI tabs follow your settings. Use Undo
          and Redo below the bindings to revisit changes. Choose Add to game to copy a playground link
          with your bindings and settings. The link includes your JSON. The ZIP also contains
          controls.json for the CLI.
        </p>
        <h3>Accessibility</h3>
        <p>
          Open Accessibility to copy alt text, increase contrast, enlarge labels or show the action list.
          Input tester lets you try each binding and read trigger pressure. The ZIP includes plain text
          and structured descriptions. Use Tab to leave the editor and Control or Command with ] to
          indent.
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
