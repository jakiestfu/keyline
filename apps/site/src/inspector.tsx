import { useEffect, useId, useState } from 'react'
import { Close } from '@radix-ui/react-dialog'
import { ChevronDown, ScanSearch } from 'lucide-react'
import { on, pads, renderSvg, type DeviceSnapshot, type GamepadIdentity, type Pad } from '@keyline/core'
import { Button, Dialog } from './components/ui'
import { CopyButton } from './editor'

const confidenceLabel = { high: 'High', medium: 'Medium', low: 'Low' }
const evidence = {
  hardware: 'Vendor and product IDs',
  name: 'Reported name',
  family: 'Controller family',
  fallback: 'No known match',
  override: 'Manual selection',
}

function Diagram({ profile }: { profile: Pad }) {
  const svg = renderSvg([{ label: 'Preview', gamepad: { button: 'south' } }], {
    device: 'gamepad',
    controller: profile,
    mode: 'full',
    labels: false,
    ink: '#121212',
    paper: '#faf9f5',
    strokeWidth: 5,
  })
  return <span aria-hidden="true" className="inspector-pad" dangerouslySetInnerHTML={{ __html: svg }} />
}

type SelectProfile = (profile: string) => void
function AutoButton({ select }: { select: SelectProfile }) {
  return (
    <Close asChild>
      <Button variant="outline" size="sm" onClick={() => select('auto')}>
        <span>
          <span className="inspector-auto-prefix">Use </span>Auto
        </span>
      </Button>
    </Close>
  )
}

function Connected({
  device,
  active,
  single,
  select,
}: {
  device: GamepadIdentity
  active: boolean
  single: boolean
  select: SelectProfile
}) {
  const { id, name, profile, match, confidence, vendorId, productId, mapping, index } = device
  const [expanded, setExpanded] = useState(false)
  const detailsId = useId()
  const titleId = useId()
  const slot = (index ?? 0) + 1
  const model = pads[profile]
  return (
    <section className="inspector-device" aria-labelledby={titleId}>
      <div className="inspector-summary">
        <Diagram profile={profile} />
        <div>
          {!single && (
            <span className="inspector-slot">
              Controller {slot}
              {active && ' · Active'}
            </span>
          )}
          <h3 id={titleId}>{name || 'Unnamed controller'}</h3>
          <p>
            {confidence === 'none' ? (
              evidence[match]
            ) : (
              <>
                {model !== name && <span className="inspector-model">{model} · </span>}
                {confidenceLabel[confidence]} confidence
              </>
            )}
          </p>
        </div>
        <CopyButton compact text={() => JSON.stringify(device, null, 2)} title="Copy details" />
      </div>
      {mapping !== 'standard' && (
        <p className="inspector-warning">Live input needs a standard button mapping.</p>
      )}
      <div className="inspector-actions">
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded(!expanded)}
        >
          Details <ChevronDown aria-hidden="true" />
        </Button>
        {single && <AutoButton select={select} />}
        <Close asChild>
          <Button size="sm" onClick={() => select(profile)}>
            Use {model}
          </Button>
        </Close>
      </div>
      <div id={detailsId} hidden={!expanded} className="inspector-details">
        <dl>
          <dt>Controller</dt>
          <dd>{slot}</dd>
          <dt>Diagram</dt>
          <dd>{model}</dd>
          <dt>Matched by</dt>
          <dd>{evidence[match]}</dd>
          <dt>Vendor / product</dt>
          <dd>
            <code>
              {vendorId ?? '—'} / {productId ?? '—'}
            </code>
          </dd>
          <dt>Mapping</dt>
          <dd>{mapping || 'Unmapped'}</dd>
          <dt>Browser ID</dt>
          <dd>
            <code>{id || 'Not reported'}</code>
          </dd>
        </dl>
        <p>Browser names can differ from Bluetooth nicknames.</p>
      </div>
    </section>
  )
}

// The dialog mounts its children only while open. Never put hardware IDs into
// playground history, the URL or the exported component configuration.
function Inspector({ select }: { select: SelectProfile }) {
  const [state, set] = useState<{ active: GamepadIdentity | null; snapshot: DeviceSnapshot }>()
  useEffect(() => on('devicechange', (active, snapshot) => set({ active, snapshot })), [])
  if (!state) return null
  const {
    active,
    snapshot: { devices, status },
  } = state
  if (!devices.length)
    return (
      <div className="inspector-empty" role="status">
        <Diagram profile="standard" />
        <p>
          {status === 'blocked'
            ? 'This page cannot access gamepads.'
            : status === 'unsupported'
              ? 'Gamepad detection is unavailable in this browser.'
              : 'No controller detected'}
        </p>
        {status === 'ready' && (
          <p className="text-sm text-muted-foreground">Connect a controller and press any button.</p>
        )}
      </div>
    )
  return (
    <>
      <p className="sr-only" role="status">
        {devices.length} connected. {active?.name} selected.
      </p>
      {devices.map((device) => (
        <Connected
          key={device.index + ':' + device.id}
          device={device}
          active={device === active}
          single={devices.length === 1}
          select={select}
        />
      ))}
      {devices.length > 1 && (
        <div className="inspector-auto">
          Follow the last input
          <AutoButton select={select} />
        </div>
      )}
    </>
  )
}
export function DeviceInspector({ select }: { select: SelectProfile }) {
  return (
    <Dialog
      title="Connected controllers"
      className="inspector rounded-xl p-0"
      trigger={
        <Button variant="ghost" size="icon" title="Inspect controllers" aria-label="Inspect controllers">
          <ScanSearch />
        </Button>
      }
    >
      <Inspector select={select} />
    </Dialog>
  )
}
