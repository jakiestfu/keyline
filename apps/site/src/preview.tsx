import { LabelLayout } from './LabelLayout'
import { useEffect, useRef, useState } from 'react'
import { boards, pads, describeControls, type ControlsDescription } from 'keyline-ui'
import { Viewer } from 'keyline-ui/react'
import {
  Accessibility,
  Orbit,
  Keyboard,
  Gamepad2,
  Maximize,
  Minimize,
  Download,
  Moon,
  Sun,
  MonitorSmartphone,
} from 'lucide-react'
import { Dialog, Switch, Button, Select } from './components/ui'
import { CopyButton } from './editor'
import { Guide, Share, downloadSvg } from './share'
import { DeviceInspector } from './inspector'
import { TriggerMenu } from './triggers'
import { closeup, type Change, type Config, type View } from './playground'
import type { Playground } from './use-playground'

const modes = [
  ['full', 'Full'],
  ['fitted', 'Fitted'],
  ['single', 'Single'],
  ['list', 'List'],
] as const
const profiles = { '': { auto: 'Auto · last input' }, Keyboards: boards, Controllers: pads }

function AccessibilitySettings({
  config,
  change,
  alt,
}: {
  config: Config
  change: Change
  alt: string
}) {
  const [systemContrast, setSystemContrast] = useState(false)
  useEffect(() => {
    const query = matchMedia('(prefers-contrast: more), (forced-colors: active)')
    const sync = () => setSystemContrast(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])
  return (
    <Dialog
      title="Accessibility"
      trigger={
        <Button
          variant="ghost"
          size="icon"
          aria-label="Accessibility"
          title="Accessibility"
          className="access-options"
        >
          <Accessibility />
          <span>Accessibility</span>
        </Button>
      }
    >
      <div className="access-settings">
        <Switch
          label="Show controls as text"
          value={config.text || config.tester}
          change={(text) => change({ text })}
        />
        <Switch
          label="Rebind controls"
          value={!!config.rebind}
          change={(rebind) => change({ rebind, ...(rebind && { labels: true }) })}
        />
        {config.rebind && (
          <>
            <div className="flex items-center justify-between text-sm">
              Input conflicts
              <Select
                label="Input conflicts"
                value={typeof config.rebind === 'object' ? (config.rebind.conflict ?? 'allow') : 'allow'}
                items={{
                  'Input conflicts': {
                    allow: 'Allow sharing',
                    block: 'Block duplicates',
                    replace: 'Replace existing',
                  },
                }}
                change={(value) =>
                  change({ rebind: { conflict: value as 'allow' | 'block' | 'replace' } })
                }
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Select a label, then press a key or gamepad button. Use Undo to restore the previous
              mapping.
              {typeof config.rebind === 'object' &&
                config.rebind.conflict === 'replace' &&
                ' Actions that lose their last input are removed.'}
            </p>
          </>
        )}
        <Switch label="Input tester" value={config.tester} change={(tester) => change({ tester })} />
        <Switch
          label="Announce input changes"
          value={config.speak}
          change={(speak) => change({ speak })}
        />
        <Switch
          label="High contrast"
          value={config.contrast ?? systemContrast}
          change={(contrast) => change({ contrast })}
        />
        <Switch label="Larger labels" value={config.bigger} change={(bigger) => change({ bigger })} />
        <div className="access-alt">
          <strong>Image alternative</strong>
          <p>{alt}</p>
          <CopyButton text={alt} title="Copy alt text" />
        </div>
        <p className="text-sm text-muted-foreground">
          Use the camera buttons or focus one and press the arrow keys. Home resets the view.
        </p>
      </div>
    </Dialog>
  )
}

function FocusPicker({ config, change, view }: { config: Config; change: Change; view: View }) {
  if (view.detachable)
    return (
      <div className="shoulder-sides segmented" role="group" aria-label="Joy-Con side">
        {(['left', undefined, 'right'] as const).map((joyCon) => (
          <button
            key={joyCon ?? 'pair'}
            aria-pressed={config.joyCon === joyCon}
            onClick={() => change({ joyCon })}
          >
            {joyCon === 'left' ? 'Left' : joyCon === 'right' ? 'Right' : 'Pair'}
          </button>
        ))}
      </div>
    )
  if (view.single)
    return (
      <div className="pick-action">
        <Select
          label="Action"
          value={view.active}
          change={(action) => change({ action })}
          items={{ Action: view.ids }}
        />
      </div>
    )
  if (view.shoulders)
    return (
      <div className="shoulder-sides segmented" role="group" aria-label="Shoulder focus">
        {(
          [
            ['lt', 'Left'],
            ['both', 'Both'],
            ['rt', 'Right'],
          ] as const
        ).map(([focus, title]) => (
          <button
            key={focus}
            aria-pressed={view.side === focus}
            onClick={() => change({ triggers: { ...config.triggers, focus } })}
          >
            {title}
          </button>
        ))}
      </div>
    )
  return null
}

export function Preview({ playground }: { playground: Playground }) {
  const { config, view, change, large, expand, error, language } = playground
  const { device, bindings, mode, rotatable, dark, triggers } = config
  const { pad, single, shoulders, options } = view
  const canvas = useRef<HTMLDivElement>(null)
  const [description, describe] = useState<ControlsDescription>()
  const current = description ?? describeControls(bindings, options)
  async function selectDevice(device: string) {
    if (device === 'auto' || Object.hasOwn(pads, device)) await import('keyline-ui/meshes')
    change({ device })
  }

  return (
    <section className="preview">
      <div className="bar">
        <Select
          label="Device"
          value={device}
          change={selectDevice}
          items={profiles}
          icon={device === 'auto' ? <MonitorSmartphone /> : pad ? <Gamepad2 /> : <Keyboard />}
        />
        <div className="segmented" role="group" aria-label="View mode">
          {modes.map(([id, title]) => (
            <button
              key={id}
              aria-pressed={id === 'single' ? single : !rotatable && !shoulders && mode === id}
              onClick={() => change({ mode: id })}
            >
              {title}
            </button>
          ))}
          {pad && (
            <button
              aria-pressed={shoulders}
              onClick={() => change({ mode: 'fitted', triggers: closeup(triggers) })}
            >
              Shoulders
            </button>
          )}
        </div>
        <div className="header-actions">
          <DeviceInspector select={selectDevice} />
          <Button
            variant="ghost"
            size="icon"
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            data-appearance=""
          >
            {dark ? <Sun /> : <Moon />}
          </Button>
          <AccessibilitySettings config={config} change={change} alt={current.alt} />
          <Guide />
          <Share config={config} view={view} description={current} set={language} disabled={!!error} />
        </div>
      </div>
      <div
        ref={canvas}
        style={{ backgroundColor: config.extra?.paper }}
        className={
          'canvas ' + (rotatable ? (single ? 'orbit single' : 'orbit') : shoulders ? 'closeup' : mode)
        }
        onPointerDown={() => {
          if (document.activeElement instanceof HTMLTextAreaElement) document.activeElement.blur()
        }}
      >
        <FocusPicker config={config} change={change} view={view} />
        <Viewer
          className="drawing"
          onDescriptionChange={describe}
          controls={bindings}
          {...options}
          rebind={error ? false : options.rebind}
          onRebind={playground.rebind}
        />
      </div>
      <div className="foot">
        <div className="switches">
          <Switch
            label="Interactive"
            value={config.interactive}
            change={(interactive) => change({ interactive })}
          />
          <Switch label="Labels" value={config.labels} change={(labels) => change({ labels })} />
          {!single && !rotatable && !shoulders && mode !== 'list' && config.labels && (
            <LabelLayout config={config} change={change} />
          )}
          {mode === 'list' && !rotatable && (
            <Switch
              label="RTL"
              value={config.direction === 'rtl'}
              change={(rtl) => change({ direction: rtl ? 'rtl' : 'ltr' })}
            />
          )}
          {mode !== 'list' && (pad || device === 'auto') && (
            <TriggerMenu
              controller={pad ? (device as keyof typeof pads) : 'standard'}
              settings={triggers}
              rotating={rotatable}
              change={(triggers) => change({ triggers })}
            />
          )}
        </div>
        <div className="flex items-center gap-3">
          {mode !== 'list' && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Rotate in 3D"
              aria-pressed={rotatable}
              className="turn"
              title={rotatable ? 'Drag to rotate · Double-click to reset' : 'Rotate in 3D'}
              onClick={() => change({ rotatable: !rotatable })}
            >
              <Orbit />
            </Button>
          )}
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
            onClick={() =>
              downloadSvg(canvas.current!.querySelector('.drawing > svg')!, device, options)
            }
            disabled={!!error}
            aria-label="Download SVG"
          >
            <Download />
            <span>SVG</span>
          </Button>
        </div>
      </div>
    </section>
  )
}
