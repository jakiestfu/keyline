import { useEffect, useRef, useState } from 'react'
import { Viewer } from '@keyline/react'
import { type Binding, type mount } from '@keyline/core'
import { isEngine, type GuideAnswers, type Setup, example } from '@keyline/integrate'

const pad: Binding[] = [
  { label: 'Move', gamepad: { stick: 'left' } },
  { label: 'Jump', code: 'Space', gamepad: { button: 'south' } },
  { label: 'Equip', key: 'e', gamepad: { button: 'west' } },
]

function LivePad() {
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
  }, [])
  return (
    <Viewer
      viewerRef={ref}
      controls={pad}
      device="gamepad"
      controller="switch2"
      interactive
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

export function Preview({ answers, setup }: { answers: GuideAnswers; setup?: Setup }) {
  if (answers.timing === 'build') {
    return (
      <figure>
        <div className="artwork collection">
          <Viewer
            controls={example.bindings}
            device="keyboard"
            labels={false}
            ink="#121212"
            paper="#faf9f5"
          />
          <Viewer
            controls={example.bindings}
            device="gamepad"
            controller="switch2"
            labels={false}
            ink="#121212"
            paper="#faf9f5"
          />
        </div>
        <figcaption>Generate SVGs with the CLI</figcaption>
      </figure>
    )
  }
  if (isEngine(answers.runtime)) {
    if (answers.goal === 'diagram') {
      return (
        <Diagram
          bindings={pad}
          options={{
            device: 'gamepad',
            controller: 'switch2',
            mode: 'full',
            ink: '#121212',
            paper: '#faf9f5',
          }}
          caption="One diagram per device"
        />
      )
    }
    return (
      <figure>
        <div className="artwork collection isolated">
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
        <figcaption>Idle and pressed sprites</figcaption>
      </figure>
    )
  }
  if (answers.timing === 'runtime') {
    return (
      <figure>
        <div className="artwork">
          <LivePad />
        </div>
        <figcaption>
          {answers.runtime === 'react'
            ? 'React · Viewer'
            : answers.runtime === 'js'
              ? 'JavaScript · mount()'
              : 'Live input'}
        </figcaption>
      </figure>
    )
  }
  return (
    <Diagram
      {...(setup ?? example)}
      options={{
        ...(setup?.options ?? {
          device: 'keyboard',
          layout: 'macbook',
          ink: '#121212',
          paper: '#faf9f5',
        }),
        interactive: false,
      }}
      caption="Diagram preview"
    />
  )
}
