import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { navigate as openPage } from 'astro:transitions/client'
import { Questionnaire as Q } from '@shadcn/react/questionnaire'
import {
  choose as selectAnswer,
  guideSteps,
  type GuideAnswers,
  type Question,
} from 'keyline-ui/integrate'
import { derive, fromLink, type Config } from '../playground'
import project from '../project.ts'
import { ThemeButton } from '../ThemeButton'
import { useDark } from '../appearance'
import { Preview } from './Preview'
import { Result } from './Result'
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
      <Q.Submit className="primary advance" disabled={!pending}>
        {question.name === 'timing' && pending === 'now' ? 'Open editor' : 'Continue'}
      </Q.Submit>
    </Q.Root>
  )
}

export default function Wizard() {
  const [shared, load] = useState<Config>()
  const dark = useDark()
  const config = useMemo(() => shared && { ...shared, dark }, [shared, dark])
  const [answers, set] = useState<GuideAnswers>({})
  const [index, go] = useState(0)
  const [hover, preview] = useState<string>()
  const panel = useRef<HTMLDivElement>(null)
  const navigated = useRef(false)
  const animation = useRef<ViewTransition | null>(null)
  useEffect(() => load(fromLink(location.hash)), [])
  const setup = useMemo(
    () =>
      config && {
        bindings: config.bindings,
        options: derive(config).options,
      },
    [config],
  )
  const steps = guideSteps(answers)
  const question = steps[index]
  const selected = question && answers[question.name as keyof GuideAnswers]
  const active = hover ?? selected
  const choice = question?.choices.find((c) => c.value === active)
  const demo =
    question && choice
      ? selectAnswer(answers, question.name, choice.value)
      : Object.fromEntries(
          steps.slice(0, index).map((q) => [q.name, answers[q.name as keyof GuideAnswers]]),
        )
  const editHref = '../editor/' + (config ? '#play=' + encodeURIComponent(JSON.stringify(config)) : '')
  function navigate(next: number, value: GuideAnswers) {
    if (value.timing === 'now') {
      void openPage(editHref)
      return
    }
    function update() {
      navigated.current = true
      preview(undefined)
      set(value)
      go(next)
    }
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return update()
    const root = document.documentElement
    root.dataset.quiz = next < index ? 'back' : 'next'
    const transition = document.startViewTransition(() => flushSync(update))
    // A resize or a second navigation can skip the animation after the DOM update.
    // The new step is already usable. Keep real update failures visible via finished.
    void transition.ready.catch((error) => {
      if (error.name !== 'AbortError' && error.name !== 'InvalidStateError') throw error
    })
    animation.current = transition
    transition.finished.finally(() => {
      if (animation.current !== transition) return
      animation.current = null
      delete root.dataset.quiz
    })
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
          <ThemeButton />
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
                choose={(value) => navigate(index + 1, selectAnswer(answers, question.name, value))}
              />
            </section>
            <aside aria-label="Example" className="visual">
              <Preview answers={demo} setup={setup} />
            </aside>
          </>
        ) : (
          <Result answers={answers} setup={setup} back={back} restart={() => navigate(0, {})} />
        )}
      </main>
    </div>
  )
}
