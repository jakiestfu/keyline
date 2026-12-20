import { useEffect, useMemo, useRef, useState } from 'react'
import { platformLayout } from '@keyline/core'
import { Questionnaire as Q } from '@shadcn/react/questionnaire'
import { answer, flow, type Answers, type Question } from '@keyline/integrate'
import { derive, initial, fromLink, type Config } from '../playground'
import project from '../../../../project.json'
import { Preview } from './Preview'
import { Result } from './Result'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './wizard.css'

function QuestionStep({
  question,
  selected,
  preview,
  choose,
}: {
  question: Question
  selected?: string
  preview: (value?: string) => void
  choose: (value: string) => void
}) {
  const [pending, set] = useState(selected)
  const autoAdvance = useRef(false)
  return (
    <Q.Root
      items={[question]}
      item={question.name}
      onSubmit={(event) => {
        event.preventDefault()
        if (pending) choose(pending)
      }}
      onKeyDownCapture={() => {
        autoAdvance.current = false
      }}
    >
      <Q.Item name={question.name} required>
        <Q.Title>{question.title}</Q.Title>
        <Q.Choices
          className="choices"
          onPointerLeave={(event) => {
            if (event.pointerType !== 'touch') preview(pending)
          }}
        >
          {question.choices.map((c) => (
            <Q.Choice
              key={c.value}
              value={c.value}
              checked={pending === c.value}
              disabled={c.disabled}
              onPointerDown={(event) => {
                // A touchscreen can share a desktop with a hover-capable mouse.
                autoAdvance.current =
                  event.pointerType === 'mouse' &&
                  matchMedia('(min-width: 851px) and (any-hover: hover)').matches
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'touch' && !c.disabled) preview(c.value)
              }}
              onFocus={() => preview(c.value)}
              onChange={() => {
                set(c.value)
                preview(c.value)
              }}
            >
              <Q.ChoiceInput
                onClick={() => {
                  if (autoAdvance.current) choose(c.value)
                }}
              />
              <Q.ChoiceLabel>
                {c.label}
                <small>{c.description}</small>
              </Q.ChoiceLabel>
            </Q.Choice>
          ))}
        </Q.Choices>
      </Q.Item>
      <Q.Submit className="primary advance" disabled={!pending} data-ready={!!pending}>
        Continue
      </Q.Submit>
    </Q.Root>
  )
}

export default function Wizard() {
  const [config, load] = useState<Config>(initial)
  const [answers, set] = useState<Answers>({})
  const [index, go] = useState(0)
  const [hover, preview] = useState<string>()
  const panel = useRef<HTMLDivElement>(null)
  const navigated = useRef(false)
  useEffect(() => {
    const shared = fromLink(location.hash)
    load(shared ?? { ...initial, device: platformLayout(navigator.platform) })
  }, [])
  const setup = useMemo(() => ({ bindings: config.bindings, options: derive(config).options }), [config])
  const steps = flow(answers)
  const question = steps[index]
  const selected = question && answers[question.name as keyof Answers]
  const active = hover ?? selected
  const choice = question?.choices.find((c) => c.value === active)
  const demo =
    question && choice
      ? answer(answers, question.name, choice.value)
      : Object.fromEntries(steps.slice(0, index).map((q) => [q.name, answers[q.name as keyof Answers]]))
  const editHref = '../editor/#play=' + encodeURIComponent(JSON.stringify(config))
  function navigate(next: number, value: Answers) {
    navigated.current = true
    preview(undefined)
    set(value)
    go(next)
  }
  useEffect(() => {
    if (navigated.current) {
      window.scrollTo(0, 0)
      panel.current?.querySelector<HTMLElement>('fieldset, h1')?.focus({ preventScroll: true })
    }
  }, [index])
  const back = (
    <button type="button" className="back" onClick={() => navigate(index - 1, answers)}>
      Back
    </button>
  )
  return (
    <div className="wizard">
      <header>
        <div>
          <a className="wordmark" href="../">
            <img src={import.meta.env.BASE_URL + 'mark.svg'} width="26" height="26" alt="" />
            {project.name}
          </a>
          <span className="section-name">Add to game</span>
          <a href="../docs/" data-astro-reload>
            Docs
          </a>
          <a className="editor-link" href={editHref}>
            Open editor
          </a>
        </div>
      </header>
      <main ref={panel} className={question ? 'asking' : 'finished'}>
        {question ? (
          <>
            <section className="questions" key={index}>
              <div className="eyebrow">
                {index > 0 && back}
                <span>Step {String(index + 1).padStart(2, '0')}</span>
              </div>
              <QuestionStep
                key={question.name}
                question={question}
                selected={selected}
                preview={preview}
                choose={(value) => navigate(index + 1, answer(answers, question.name, value))}
              />
            </section>
            <aside aria-label="Example" className="visual">
              <Preview
                answers={demo}
                setup={setup}
                hint={question.name === 'goal' ? undefined : choice?.label}
              />
            </aside>
          </>
        ) : (
          <Result
            answers={answers}
            initial={setup}
            back={back}
            restart={() => navigate(0, {})}
            editHref={editHref}
          />
        )}
      </main>
    </div>
  )
}
