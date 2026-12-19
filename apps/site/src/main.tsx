import { useEffect, useMemo, useState } from 'react'
import { boards, pads, Controls, platformLayout, type Options, type Binding } from '@keyline/core'
import { TriggerMenu, closeup } from './triggers'
import type { TriggerOptions, Rotation, Pad } from '@keyline/core'
import { Viewer } from '@keyline/react'
import {
  Orbit,
  Keyboard,
  Gamepad2,
  Maximize,
  Minimize,
  Download,
  RotateCcw,
  Moon,
  Sun,
  MonitorSmartphone,
  AlertCircle,
} from 'lucide-react'
import project from '../../../project.json'
import { Switch, Button, Select } from './components/ui'
import { Editor, CopyButton } from './editor'
import { format, Guide, Share, snippet, Language } from './share'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './style.css'

const initial: Binding[] = [
  { label: 'Move', codes: ['KeyW', 'KeyA', 'KeyS', 'KeyD'], gamepad: { stick: 'left' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'south' } },
  { label: 'Reload', key: 'r', gamepad: { button: 'west' } },
  { label: 'Sprint', code: 'ShiftLeft', gamepad: { button: 'rt' } },
]
const original = format(initial)
const modes = [
  ['full', 'Full'],
  ['fitted', 'Fitted'],
  ['single', 'Single'],
] as const
const profiles = { '': { auto: 'Auto · last input' }, Keyboards: boards, Controllers: pads }
export default function App() {
  const [rotatable, allowRotation] = useState(false)
  const [joyCon, pickHand] = useState<Options['joyCon']>()
  const [rotation, pose] = useState<Rotation>()
  useEffect(() => {
    const end = (e: Event) => pose((e as CustomEvent<Rotation>).detail)
    window.addEventListener('controls-rotate', end)
    return () => window.removeEventListener('controls-rotate', end)
  }, [])
  const [triggers, setTriggers] = useState<TriggerOptions>({})
  const [dark, setDark] = useState<boolean | null>(null)
  const [large, expand] = useState(false)
  const [tab, switchTab] = useState('json')
  const [device, setDevice] = useState<string>('macbook')
  const [mode, setMode] = useState<Options['mode']>('fitted')
  const [labels, showLabels] = useState(true),
    [interactive, enable] = useState(true)
  const [action, selectAction] = useState('0')
  const [lang, language] = useState('js')
  const [raw, edit] = useState(original)
  const [input, update] = useState(() => new Controls(initial))
  const [error, fail] = useState('')
  const pad = Object.hasOwn(pads, device)
  const detachable = rotatable && (device === 'joycon' || device === 'joycon2')
  const single = mode === 'single' && (!rotatable || (!pad && device !== 'auto'))
  const shoulders =
    pad && !rotatable && mode !== 'single' && triggers.display === 'only' && triggers.view !== 'front'
  const boundSides = new Set(
    input.bindings.flatMap(({ gamepad }) => {
      if (!gamepad || !('button' in gamepad)) return []
      switch (gamepad.button) {
        case 'lb':
        case 'lt':
          return ['lt']
        case 'rb':
        case 'rt':
          return ['rt']
        default:
          return []
      }
    }),
  )
  const side = triggers.focus ?? (boundSides.size === 1 ? [...boundSides][0] : 'both')
  function openShoulders() {
    setMode('full')
    allowRotation(false)
    pose(undefined)
    setTriggers(closeup(triggers))
  }
  const ids = Object.fromEntries(input.bindings.map((b, i) => [b.id ?? String(i), b.label]))
  const active = Object.hasOwn(ids, action) ? action : Object.keys(ids)[0]
  const opts: Options = {
    mode: single ? 'single' : rotatable || shoulders ? 'full' : mode,
    ...(single ? { action: active } : {}),
    ...(detachable && joyCon ? { joyCon } : {}),
    ...(device === 'auto'
      ? { device: 'auto', layout: 'auto', controller: 'auto', language: 'auto' }
      : pad
        ? { device: 'gamepad', controller: device as Options['controller'] }
        : { device: 'keyboard', layout: device as Options['layout'] }),
    ...(pad || device === 'auto' ? { triggers } : {}),
    labels,
    interactive,
    ...(rotatable ? { rotatable, rotation } : {}),
    ink: dark ? '#faf9f5' : '#121212',
    paper: dark ? '#121212' : '#faf9f5',
  }
  const code = snippet(input.bindings, opts, lang)
  const viewer = useMemo(
    () => <Viewer className="drawing" controls={input} {...opts} />,
    [input, JSON.stringify(opts)],
  )
  function parse(text: string) {
    edit(text)
    try {
      const next = new Controls(JSON.parse(text))
      update(next)
      fail('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])
  useEffect(() => {
    const link = new URLSearchParams(location.search)
    const requested = link.get('controller') ?? ''
    const controller = Object.hasOwn(pads, requested)
    setDevice(controller ? requested : platformLayout(navigator.platform))
    if (controller && link.get('view') === 'shoulders') setTriggers(closeup({}))
    setDark(localStorage.getItem('appearance') === 'dark')
  }, [])
  useEffect(() => {
    if (dark === null) return
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('appearance', dark ? 'dark' : 'light')
  }, [dark])
  function download() {
    const svg = document.querySelector('.drawing > svg')!.cloneNode(true) as SVGSVGElement
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    const box = svg.viewBox.baseVal
    for (const field of ['x', 'y', 'width', 'height'] as const)
      rect.setAttribute(field, String(box[field]))
    rect.setAttribute('fill', opts.paper!)
    rect.setAttribute('stroke', 'none')
    svg.prepend(rect)
    const url = URL.createObjectURL(
      new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download = project.command + '-' + device + '-' + mode + '.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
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
              <button aria-pressed={tab === 'json'} onClick={() => switchTab('json')}>
                Bindings
              </button>
              <button disabled={!!error} aria-pressed={tab === 'code'} onClick={() => switchTab('code')}>
                Code
              </button>
            </div>
            <CopyButton
              compact
              title={tab === 'json' ? 'Copy JSON' : 'Copy source'}
              text={tab === 'json' ? raw : code}
            />
          </div>
          <Editor
            key={tab}
            code={tab === 'json' ? raw : code}
            onEdit={tab === 'json' ? parse : undefined}
          />
          <div className="foot">
            {tab === 'json' ? (
              <>
                {error ? (
                  <span role="alert" className="invalid">
                    <AlertCircle size={14} />
                    {error}
                  </span>
                ) : (
                  <span />
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    parse(original)
                    selectAction('0')
                  }}
                >
                  <RotateCcw />
                  Reset
                </Button>
              </>
            ) : (
              <>
                <Language lang={lang} set={language} />
                <CopyButton text={code} title="Copy code" />
              </>
            )}
          </div>
        </section>
        <section className="preview">
          <div className="bar">
            <Select
              label="Device"
              value={device}
              change={(id) => {
                setDevice(id)
                pickHand(undefined)
                pose(undefined)
              }}
              items={profiles}
              icon={device === 'auto' ? <MonitorSmartphone /> : pad ? <Gamepad2 /> : <Keyboard />}
            />
            <div className="segmented" role="group" aria-label="View mode">
              {modes.map(([id, title]) => (
                <button
                  key={id}
                  aria-pressed={id === 'single' ? single : !rotatable && !shoulders && mode === id}
                  onClick={() => {
                    if (triggers.display === 'only') setTriggers({ travel: triggers.travel })
                    setMode(id)
                    allowRotation(false)
                    pose(undefined)
                  }}
                >
                  {title}
                </button>
              ))}
              {pad && (
                <button aria-pressed={shoulders} onClick={openShoulders}>
                  Shoulders
                </button>
              )}
            </div>
            <div className="header-actions">
              <Button
                variant="ghost"
                size="icon"
                aria-label={dark ? 'Light mode' : 'Dark mode'}
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </Button>
              <Guide />
              <Share
                bindings={input.bindings}
                code={code}
                lang={lang}
                set={language}
                disabled={!!error}
              />
            </div>
          </div>
          <div
            className={
              'canvas ' +
              (rotatable ? (single ? 'orbit single' : 'orbit') : shoulders ? 'closeup' : mode)
            }
            onPointerDown={() => {
              if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur()
            }}
          >
            {detachable && (
              <div className="shoulder-sides segmented" role="group" aria-label="Joy-Con side">
                {(['left', undefined, 'right'] as const).map((hand) => (
                  <button
                    key={hand ?? 'pair'}
                    aria-pressed={joyCon === hand}
                    onClick={() => pickHand(hand)}
                  >
                    {hand === 'left' ? 'Left' : hand === 'right' ? 'Right' : 'Pair'}
                  </button>
                ))}
              </div>
            )}
            {single && (
              <div className="pick-action">
                <Select label="Action" value={active} change={selectAction} items={{ Action: ids }} />
              </div>
            )}
            {shoulders && (
              <div className="shoulder-sides segmented" role="group" aria-label="Shoulder focus">
                {(
                  [
                    ['lt', 'Left'],
                    ['both', 'Both'],
                    ['rt', 'Right'],
                  ] as const
                ).map(([id, title]) => (
                  <button
                    key={id}
                    aria-pressed={id === side}
                    onClick={() => setTriggers({ ...triggers, focus: id })}
                  >
                    {title}
                  </button>
                ))}
              </div>
            )}
            {viewer}
          </div>
          <div className="foot">
            <div className="switches">
              <Switch label="Interactive" value={interactive} change={enable} />
              <Switch label="Labels" value={labels} change={showLabels} />
              {(pad || device === 'auto') && (
                <TriggerMenu
                  controller={pad ? (device as Pad) : 'standard'}
                  settings={triggers}
                  rotating={rotatable}
                  change={(next) => {
                    if (
                      next.angle !== triggers.angle ||
                      next.view !== triggers.view ||
                      next.tilt !== triggers.tilt ||
                      next.elevation !== triggers.elevation
                    )
                      pose(undefined)
                    if (!rotatable && next.display === 'only' && mode === 'single') setMode('full')
                    setTriggers(next)
                  }}
                />
              )}
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Rotate in 3D"
                aria-pressed={rotatable}
                className="turn"
                title={rotatable ? 'Drag to rotate · Double-click to reset' : 'Rotate in 3D'}
                onClick={async () => {
                  if (!rotatable) {
                    await import('@keyline/core/meshes')
                    if (single && !pad && device !== 'auto') {
                      pose({ yaw: -22, pitch: -30 })
                      allowRotation(true)
                      return
                    }
                  }
                  pose(undefined)
                  allowRotation(!rotatable)
                }}
              >
                <Orbit />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={large ? 'Exit expanded preview' : 'Expand preview'}
                onClick={() => expand(!large)}
              >
                {large ? <Minimize /> : <Maximize />}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={download}
                disabled={!!error}
                aria-label="Download SVG"
              >
                <Download />
                <span>SVG</span>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
