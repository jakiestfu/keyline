import { useEffect, useMemo, useRef, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { Button } from './components/ui'
import {
  renderSvg,
  triggerPresets,
  type TriggerOptions,
  type TriggerTravel,
  type Pad,
} from '@keyline/core'

const names: Record<keyof typeof triggerPresets, string> = {
  flat: 'Straight on',
  low: 'Low quarter',
  quarter: 'Quarter',
  high: 'High quarter',
  side: 'Side',
  iso: 'Isometric',
  rearQuarter: 'Rear quarter',
  rear: 'Rear',
  front: 'Front only',
}

type MenuProps = {
  rotating?: boolean
  controller: Pad
  settings: TriggerOptions
  change: (settings: TriggerOptions) => void
}

export function closeup(settings: TriggerOptions): TriggerOptions {
  // A leftover rear tilt changes the projection even when view is quarter.
  return {
    ...settings,
    ...triggerPresets.quarter,
    tilt: undefined,
    display: 'only',
    zoom: settings.zoom ?? 2.5,
  }
}

function Cameras({ controller, settings, change, rotating }: MenuProps) {
  const previews = useMemo(
    () =>
      Object.entries(triggerPresets).map(([key, preset]) => {
        const svg = renderSvg([{ label: 'Fire', gamepad: { button: 'rt' } }], {
          controller,
          device: 'gamepad',
          labels: false,
          mode: 'full',
          rotatable: rotating,
          triggers: {
            ...preset,
            display: 'only',
            focus: 'rt',
            zoom: rotating ? 1 : 2.5,
            fade: rotating ? 0 : 0.91,
          },
          ink: '#121212',
          paper: '#faf9f5',
        })
        return {
          name: names[key as keyof typeof names],
          preset: preset as TriggerOptions,
          src: 'data:image/svg+xml,' + encodeURIComponent(svg),
        }
      }),
    [controller, rotating],
  )
  const view = settings.view ?? (rotating ? 'front' : 'quarter')
  const camera: TriggerOptions = {
    ...(view === 'rear' ? triggerPresets.rearQuarter : triggerPresets[view]),
    ...settings,
  }
  const matches = (preset: TriggerOptions) =>
    view === preset.view &&
    (['angle', 'tilt', 'elevation'] as const).every((k) => camera[k] === preset[k])
  return (
    <div className="cameras" role="group" aria-label="Camera presets">
      {previews.map(({ name, preset, src }) => {
        return (
          <button
            key={name}
            type="button"
            aria-pressed={matches(preset)}
            onClick={() =>
              change({
                ...settings,
                angle: undefined,
                tilt: undefined,
                elevation: undefined,
                zoom:
                  settings.display === 'only' && preset.view !== 'front'
                    ? (settings.zoom ?? 2.5)
                    : undefined,
                ...preset,
              })
            }
          >
            <img src={src} alt="" />
            {name}
          </button>
        )
      })}
    </div>
  )
}

export function TriggerMenu({ controller, settings, change, rotating }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [live, track] = useState<TriggerOptions['travel']>({})
  useEffect(() => {
    const travel = (event: Event) => {
      const { id, value, active } = (event as CustomEvent<TriggerTravel>).detail
      track((prev) => ({ ...prev, [id]: active ? value : undefined }))
    }
    window.addEventListener('controls-travel', travel)
    return () => window.removeEventListener('controls-travel', travel)
  }, [])
  const container = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => {
      if (!container.current?.contains(e.target as Node)) setOpen(false)
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggle.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  const view = settings.view ?? (rotating ? 'front' : 'quarter')
  const slider = (
    label: string,
    value: number,
    max: number,
    unit: string,
    onChange: (n: number) => void,
    min = 0,
  ) => (
    <label className="trigger-slider">
      {label}
      <output>
        {value}
        {unit}
      </output>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  )
  return (
    <div ref={container} className="trigger-settings">
      <button
        ref={toggle}
        type="button"
        className="trigger-toggle"
        aria-label="Triggers"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={15} />
        <span>Triggers</span>
      </button>
      {open && (
        <div className="trigger-panel" role="group" aria-label="Trigger settings">
          <div className="flex justify-between items-center">
            <strong>Triggers</strong>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close trigger settings"
              onClick={() => setOpen(false)}
            >
              <X />
            </Button>
          </div>
          <Cameras rotating={rotating} controller={controller} settings={settings} change={change} />
          {(view !== 'front' || rotating) && (
            <>
              {!rotating && (
                <>
                  {' '}
                  <label>
                    Show
                    <select
                      value={settings.display ?? 'auto'}
                      onChange={(e) =>
                        change(
                          e.target.value === 'only'
                            ? closeup(settings)
                            : {
                                ...settings,
                                display:
                                  e.target.value === 'auto'
                                    ? undefined
                                    : (e.target.value as TriggerOptions['display']),
                              },
                        )
                      }
                    >
                      <option value="auto">Automatic</option>
                      <option value="both">Both shoulders</option>
                      <option value="bound">Bound only</option>
                      <option value="only">Shoulder close-up</option>
                    </select>
                  </label>
                  {settings.display !== 'bound' && settings.display !== 'both' && (
                    <label>
                      Focus
                      <select
                        value={settings.focus ?? 'auto'}
                        onChange={(e) =>
                          change({
                            ...settings,
                            focus:
                              e.target.value === 'auto'
                                ? undefined
                                : (e.target.value as TriggerOptions['focus']),
                          })
                        }
                      >
                        <option value="auto">Automatic</option>
                        <option value="lt">Left</option>
                        <option value="rt">Right</option>
                        <option value="both">Both</option>
                      </select>
                    </label>
                  )}
                  {settings.display !== 'only' && (
                    <label>
                      Placement
                      <select
                        value={settings.placement ?? 'above'}
                        onChange={(e) =>
                          change({
                            ...settings,
                            placement: e.target.value as TriggerOptions['placement'],
                          })
                        }
                      >
                        <option value="above">Above</option>
                        <option value="below">Below</option>
                      </select>
                    </label>
                  )}
                  {slider(
                    'Zoom',
                    Math.round(
                      100 * (settings.zoom ?? (view === 'flat' || view === 'quarter' ? 1.7 : 1)),
                    ),
                    300,
                    '%',
                    (n) => change({ ...settings, zoom: n / 100 }),
                    100,
                  )}
                </>
              )}
              {view === 'quarter' &&
                slider('Angle', settings.angle ?? triggerPresets.quarter.angle, 55, '°', (angle) =>
                  change({ ...settings, angle }),
                )}
              {(view === 'flat' || view === 'quarter') &&
                slider(
                  'Elevation',
                  settings.elevation ?? triggerPresets[view].elevation,
                  view === 'flat' ? 16 : 25,
                  '°',
                  (elevation) => change({ ...settings, elevation }),
                )}
              {view === 'rear' &&
                slider('Angle', settings.angle ?? triggerPresets.rearQuarter.angle, 65, '°', (angle) =>
                  change({ ...settings, angle }),
                )}
              {(view === 'rear' || view === 'side') &&
                slider('Tilt', settings.tilt ?? triggerPresets.rearQuarter.tilt, 65, '°', (tilt) =>
                  change({ ...settings, tilt }),
                )}
              {!rotating &&
                slider('Fade', Math.round(100 * (settings.fade ?? 0.91)), 100, '%', (v) =>
                  change({ ...settings, fade: v / 100 }),
                )}
              {(['lt', 'rt'] as const).map((id) => (
                <div key={id}>
                  {slider(
                    id === 'lt' ? 'Left travel' : 'Right travel',
                    Math.round(100 * (live?.[id] ?? settings.travel?.[id] ?? 0)),
                    100,
                    '%',
                    (v) => change({ ...settings, travel: { ...settings.travel, [id]: v / 100 } }),
                  )}
                </div>
              ))}
            </>
          )}
          <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => change({})}>
            Reset triggers
          </Button>
        </div>
      )}
    </div>
  )
}
