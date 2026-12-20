import { useEffect, useRef, useState } from 'react'
import { Viewer } from '@keyline/react'
import { Keyline, type Pad, type Binding, type Options, type mount, pads } from '@keyline/core'
import { isEngine, type Answers, type Setup, timing } from '@keyline/integrate'

const pad: Binding[] = [
  { label: 'Move', gamepad: { stick: 'left' } },
  { label: 'Jump', code: 'Space', gamepad: { button: 'south' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'west' } },
]

function LivePad({ input }: { input?: string }) {
  const ref = useRef<ReturnType<typeof mount> | null>(null)
  useEffect(() => {
    const view = ref.current
    if (!view || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let i = 0
    const timer = setInterval(() => {
      view.release('south')
      view.release('west')
      view.move('ls', 0, 0)
      if (i === 0) view.press('south')
      if (i === 2) view.move('ls', 0.75, -0.55)
      if (i === 4) view.press('west')
      i = (i + 1) % 6
    }, 540)
    return () => {
      clearInterval(timer)
      view.clear()
    }
  }, [input])
  return (
    <Viewer
      viewerRef={ref}
      controls={pad}
      device="gamepad"
      controller="switch2"
      interactive
      input={input === 'manual' ? 'manual' : 'automatic'}
      ink="#121212"
      paper="#faf9f5"
    />
  )
}

export function Diagram({ bindings, options, caption }: Setup & { caption: string }) {
  const [models, ready] = useState(false)
  useEffect(() => {
    if (options.device !== 'keyboard' && !models)
      void import('@keyline/core/meshes').then(() => ready(true))
  }, [options.device, models])
  return (
    <figure>
      <div
        className={'artwork' + (options.mode === 'single' ? ' isolated' : '')}
        style={{ background: options.paper, color: options.ink }}
      >
        <Viewer
          key={String(models)}
          controls={bindings}
          {...options}
          accessibility={{
            ...options.accessibility,
            text: false,
            tester: false,
            announcements: undefined,
          }}
        />
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function DeviceMatch() {
  const [device, set] = useState<Pad>()
  useEffect(() => Keyline.on('devicechange', (pad) => set(pad?.profile)), [])
  const id = device ?? 'dualsense'
  return (
    <figure>
      <div className="artwork detected">
        <Viewer
          controls={pad}
          labels={false}
          device="gamepad"
          controller={id}
          mode="full"
          ink="#121212"
          paper="#faf9f5"
        />
      </div>
      <figcaption>
        {device ? 'Detected' : 'Example match'} · {pads[id]} <code>{id}</code>
      </figcaption>
    </figure>
  )
}

export function Preview({ answers: a, setup, hint }: { answers: Answers; setup: Setup; hint?: string }) {
  const [frame, setFrame] = useState(false)
  const when = timing(a)
  const { bindings, options } = setup
  const goal = a.goal ?? 'diagram'
  const cycling =
    when === 'runtime' &&
    goal !== 'detect' &&
    goal !== 'live' &&
    bindings.some(
      (b) => b.gamepad && Object.keys(b).some((k) => !['label', 'id', 'gamepad'].includes(k)),
    )
  useEffect(() => {
    if (!cycling || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setInterval(() => setFrame((v) => !v), 2400)
    return () => {
      clearInterval(id)
      setFrame(false)
    }
  }, [cycling])
  if (goal === 'detect') return <DeviceMatch />
  if (a.input === 'automatic')
    return (
      <Diagram
        bindings={bindings}
        options={{ ...options, interactive: true, device: 'auto', layout: 'auto', controller: 'auto' }}
        caption="Try your keyboard or gamepad"
      />
    )
  if (goal === 'live' && isEngine(a.platform))
    return (
      <figure>
        <div className="artwork collection">
          {[false, true].map((down) => (
            <Viewer
              key={String(down)}
              controls={pad}
              device="gamepad"
              controller="switch2"
              mode="single"
              action="1"
              labels={false}
              pressed={down ? ['south'] : []}
              ink="#121212"
              paper="#faf9f5"
            />
          ))}
        </div>
        <figcaption>{hint} · Idle and pressed</figcaption>
      </figure>
    )
  if (goal === 'live' || a.input === 'manual' || a.input === 'both')
    return (
      <figure>
        <div className="artwork">
          <LivePad input={a.input} />
        </div>
        <figcaption>
          {a.input === 'both'
            ? 'Try E or Space alongside the game input'
            : a.input === 'manual'
              ? 'Game input'
              : (hint ?? 'Live input')}{' '}
          · {pads.switch2}
        </figcaption>
      </figure>
    )
  const prompt = goal === 'prompt'
  const selected = options.action ?? bindings.find((b) => 'key' in b || 'code' in b) ?? bindings[0]
  const action =
    typeof selected === 'string' ? selected : (selected?.id ?? String(bindings.indexOf(selected)))
  const variant = cycling && frame
  const view: Options = {
    ...options,
    interactive: false,
    rotatable: false,
    accessibility: undefined,
    ...(isEngine(a.platform) && prompt ? { labels: false } : {}),
    mode: prompt ? 'single' : options.mode === 'single' ? 'fitted' : options.mode,
    action: prompt ? action : undefined,
    ...(variant && options.device !== 'gamepad'
      ? { device: 'gamepad', controller: 'xbox' }
      : variant
        ? { device: 'keyboard', layout: 'macbook' }
        : {}),
  }
  if (
    when === 'build' &&
    bindings.some((b) => b.gamepad) &&
    bindings.some(
      (b) => 'key' in b || 'code' in b || 'codes' in b || 'keys' in b || 'anyOf' in b || 'chord' in b,
    )
  ) {
    return (
      <figure>
        <div className="artwork collection" style={{ background: options.paper }}>
          <Viewer controls={bindings} {...view} device="keyboard" layout="macbook" />
          <Viewer controls={bindings} {...view} device="gamepad" controller="switch2" />
        </div>
        <figcaption>
          {hint ?? 'Build time'} · {isEngine(a.platform) ? 'Texture atlas' : 'Two SVG files'}
        </figcaption>
      </figure>
    )
  }
  const caption = hint ?? (prompt ? 'Single action' : 'Control diagram')
  return (
    <Diagram bindings={bindings} options={view} caption={caption + (when === 'now' ? ' · SVG' : '')} />
  )
}
