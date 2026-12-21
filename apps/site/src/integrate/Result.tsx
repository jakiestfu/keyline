import { useMemo, useState, type ReactNode } from 'react'
import {
  generateFiles,
  recommend,
  packConfig,
  isEngine,
  type GuideAnswers,
  type Setup,
  type Plan,
} from 'keyline-ui/integrate'
import { ChevronDown } from 'lucide-react'
import { CopyButton, Highlight } from '../editor'
import { Diagram } from './Preview'
import { SourceLink } from '../SourceLink'
import project from '../project.ts'

async function download(p: Plan) {
  const { zip, strToU8, unzipSync } = await import('fflate')
  if (p.jobs.some((job) => job.options.device === 'gamepad')) await import('keyline-ui/meshes')
  const { files, modules } = generateFiles(p, project)
  const entries: Record<string, Uint8Array> = {}
  for (const [name, content] of Object.entries(files)) {
    entries[name] = strToU8(content)
  }
  await Promise.all(
    Object.entries(modules).map(async ([name, path]) => {
      const response = await fetch('../downloads/' + path)
      if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
        throw Error('Module unavailable')
      const data = new Uint8Array(await response.arrayBuffer())
      if (name === 'adapter.zip') Object.assign(entries, unzipSync(data))
      else entries[name] = data
    }),
  )
  if (isEngine(p.recipe)) {
    const [{ browserPack, destinations }, { default: url }] = await Promise.all([
      import('keyline-ui/pack'),
      import('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'),
    ])
    const font = await fetch(url)
    if (!font.ok) throw Error('Font unavailable')
    const blob = await font.blob()
    const source = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    const assets = await browserPack(packConfig(p), source)
    for (const [name, data] of Object.entries(assets)) entries[destinations[p.recipe] + name] = data
  }
  const bytes = await new Promise<Uint8Array>((resolve, reject) =>
    zip(entries, { level: 6 }, (error, result) => (error ? reject(error) : resolve(result))),
  )
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }))
  link.download = [project.command, p.recipe, p.prompt ? 'prompts' : 'diagrams'].join('-') + '.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Snippet({ code, file }: { code: string; file: string }) {
  return (
    <div className="snippet">
      <pre tabIndex={0} aria-label={file}>
        {code.startsWith('curl ') ? (
          code.split('/').map((part, i) =>
            i === 0 ? (
              part
            ) : (
              <span key={i}>
                /<wbr />
                {part}
              </span>
            ),
          )
        ) : (
          <Highlight code={code} />
        )}
      </pre>
      <CopyButton compact title={'Copy ' + file} text={code} />
    </div>
  )
}

export function Result({
  answers,
  setup,
  back,
  restart,
}: {
  answers: GuideAnswers
  setup?: Setup
  back: ReactNode
  restart: () => void
}) {
  const result = useMemo(() => recommend(answers, project, setup), [answers, setup])
  const { native, preview } = result
  const [install, ...examples] = result.native ? [] : result.steps
  // Results mount after the user finishes the quiz. Keep their disclosure
  // choices intact if the viewport changes while reading.
  const [desktop] = useState(
    () => typeof window !== 'undefined' && matchMedia('(min-width: 851px)').matches,
  )
  const [busy, wait] = useState(false)
  const [status, show] = useState('')
  async function save() {
    if (!native) return
    wait(true)
    try {
      await download(native)
      show('Downloaded')
    } catch (error) {
      show(error instanceof Error ? error.message : 'Download failed. Try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <section className={native ? 'results' : 'results with-code'}>
        <div className="eyebrow">
          {back}
          {answers.runtime && <button onClick={restart}>Start over</button>}
        </div>
        <h1 tabIndex={-1}>{result.title}</h1>
        <p className="explanation">{result.description}</p>
        {native && isEngine(native.recipe) ? (
          <>
            <div className="downloads">
              <button className="primary" disabled={busy || !native.jobs.length} onClick={save}>
                {busy
                  ? 'Preparing…'
                  : native.recipe === 'godot'
                    ? 'Download add-on'
                    : 'Download package'}
              </button>
              <SourceLink platform={native.recipe} prompt={native.prompt} />
            </div>
            {!native.jobs.length && <p role="alert">These bindings have no compatible artwork.</p>}
            <p className="status" role="status">
              {status}
            </p>
          </>
        ) : (
          <>
            <Snippet {...install} />
            <p className="hint">{install.text}</p>
          </>
        )}
        <div className="resources">
          {native && (
            <details>
              <summary>
                Setup instructions
                <ChevronDown aria-hidden />
              </summary>
              <ol>
                {result.steps.map(({ text }) => (
                  <li key={text}>{text}</li>
                ))}
              </ol>
            </details>
          )}
          {examples.map((step) => (
            <details key={step.file} open={desktop}>
              <summary>
                {step.title}
                <ChevronDown aria-hidden />
              </summary>
              {step.text && <p>{step.text}</p>}
              <Snippet {...step} />
            </details>
          ))}
        </div>
        <div className="buttons">
          <CopyButton title="Copy AI prompt" text={result.prompt} />
          <a href={'../docs/#' + result.docs} data-astro-reload>
            Documentation
          </a>
          {(answers.runtime === 'js' || answers.runtime === 'react') && (
            <SourceLink platform={answers.runtime} />
          )}
        </div>
      </section>
      <aside className="visual" aria-label="Preview">
        <Diagram
          {...preview}
          caption={
            native
              ? native.prompt
                ? 'Action prompt'
                : 'Control diagram'
              : answers.timing === 'build'
                ? 'controls.svg'
                : 'Try your keyboard or gamepad'
          }
        />
      </aside>
    </>
  )
}
