import { useMemo, useState, type ReactNode } from 'react'
import {
  actionIds,
  generateFiles,
  integration,
  initialProfile,
  nativeProfiles,
  isEngine,
  packConfig,
  plan,
  profileOptions,
  profiles,
  settings,
  titles,
  type Answers,
  type Plan,
  type Setup,
} from '@keyline/integrate'
import { CopyButton, Highlight } from '../editor'
import { Preview, Diagram } from './Preview'
import project from '../../../../project.json'

async function download(p: Plan) {
  const { zip, strToU8, unzipSync } = await import('fflate')
  if ((p.native || p.recipe === 'svg') && p.jobs.some((job) => job.options.device === 'gamepad'))
    await import('@keyline/core/meshes')
  const { files, modules, directory } = generateFiles(p, project)
  const entries: Record<string, Uint8Array> = {}
  for (const [name, content] of Object.entries(files)) {
    entries[name.startsWith('.github/') ? name : directory + name] = strToU8(content)
  }
  await Promise.all(
    Object.entries(modules).map(async ([name, path]) => {
      const response = await fetch('../downloads/' + path)
      if (!response.ok || response.headers.get('content-type')?.includes('text/html'))
        throw Error('Module unavailable')
      const data = new Uint8Array(await response.arrayBuffer())
      if (p.native && name === 'adapter.zip') Object.assign(entries, unzipSync(data))
      else entries[directory + name] = data
    }),
  )
  if (isEngine(p.recipe) && !p.detection) {
    const [{ browserPack, destinations }, { default: url }] = await Promise.all([
      import('@keyline/pack'),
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
  link.download =
    [
      project.command,
      p.recipe,
      ...(p.native ? [p.detection ? 'detection' : p.prompt ? 'prompts' : 'diagrams'] : []),
    ].join('-') + '.zip'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

function Multi({
  label,
  items,
  selected,
  change,
  preview,
}: {
  label: string
  items: Record<string, string>
  selected: string[]
  change: (ids: string[]) => void
  preview: (id?: string) => void
}) {
  return (
    <details
      className="multi"
      onToggle={(e) => {
        if (!e.currentTarget.open) preview()
      }}
    >
      <summary>
        {label} <span>{selected.length === 1 ? items[selected[0]] : selected.length + ' selected'}</span>
      </summary>
      <div className="list" onPointerLeave={() => preview()} onBlur={() => preview()}>
        <div>
          <button onClick={() => change(Object.keys(items))}>Select all</button>
          <button onClick={() => change([])}>Clear</button>
        </div>
        {Object.entries(items).map(([id, text]) => (
          <label key={id} onPointerEnter={() => preview(id)} onFocus={() => preview(id)}>
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(e) =>
                change(e.target.checked ? [...selected, id] : selected.filter((x) => x !== id))
              }
            />
            {text}
          </label>
        ))}
      </div>
    </details>
  )
}

export function Result({
  answers,
  initial,
  back,
  restart,
  editHref,
}: {
  answers: Answers
  initial: Setup
  back: ReactNode
  restart: () => void
  editHref: string
}) {
  const [setup, set] = useState(initial)
  const [tab, switchTab] = useState('Instructions')
  const [status, show] = useState('')
  const [profile, peek] = useState<string>()
  const [action, look] = useState<string>()
  const update = (patch: Partial<Setup>) => {
    set({ ...setup, ...patch })
    show('')
  }
  const p = useMemo(() => plan(answers, setup), [answers, setup])
  const { batch, detection: detect, prompt } = p
  const primary = initialProfile(setup)
  const nativeKind = detect ? 'Detection' : prompt ? 'Action prompts' : 'Control diagrams'
  const ids = Object.fromEntries(setup.bindings.map((b, i) => [b.id ?? String(i), b.label]))
  const current = setup.options.action ?? actionIds(setup.bindings)[0]
  const result = useMemo(() => (batch && !p.jobs.length ? null : integration(p, project)), [p, batch])
  const sample =
    p.jobs.find(
      (j) =>
        (!profile || j.name === profile || j.name.startsWith(profile + '-')) &&
        (!action || action === j.options.action),
    ) ?? p.jobs[0]
  const opts = batch
    ? { ...sample?.options, ...(profile ? profileOptions(profile) : {}), ...(action ? { action } : {}) }
    : p.view
  const [busy, wait] = useState(false)
  async function save() {
    wait(true)
    try {
      await download(p)
      show('Downloaded')
    } catch (error) {
      show(p.native && error instanceof Error ? error.message : 'Download failed. Try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <section className="results">
        <div className="eyebrow">
          {back}
          <button onClick={restart}>Start over</button>
        </div>
        <h1 tabIndex={-1}>{titles[p.recipe]}</h1>
        {p.native && (
          <p className="native-summary">
            {nativeKind} · {p.recipe === 'unity' ? 'Unity 6 preview' : 'Godot 4'}
          </p>
        )}
        <div className="settings">
          {batch && (
            <>
              <Multi
                label="Devices"
                items={profiles}
                selected={setup.profiles ?? (p.native ? nativeProfiles(setup) : [primary])}
                change={(profiles) => update({ profiles })}
                preview={peek}
              />
              {prompt && (
                <Multi
                  label="Actions"
                  items={ids}
                  selected={
                    setup.actions ?? (setup.options.action ? [setup.options.action] : Object.keys(ids))
                  }
                  change={(actions) => update({ actions })}
                  preview={look}
                />
              )}
            </>
          )}
          {!batch && !detect && (
            <>
              <label>
                {settings.device.title}
                <select
                  aria-label={settings.device.title}
                  value={p.device === 'fixed' ? primary : p.device}
                  onChange={(e) => {
                    const id = e.target.value
                    update(
                      id === 'auto' || id === 'game'
                        ? { device: id }
                        : { device: 'fixed', options: { ...setup.options, ...profileOptions(id) } },
                    )
                  }}
                >
                  {settings.device.choices
                    .filter(
                      (c) => c.value !== 'fixed' && !(answers.input === 'manual' && c.value === 'auto'),
                    )
                    .map((c) => (
                      <option value={c.value} key={c.value}>
                        {c.label}
                      </option>
                    ))}
                  <optgroup label="Fixed device">
                    {Object.entries(profiles).map(([id, title]) => (
                      <option value={id} key={id}>
                        {title}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
              {prompt && (
                <label>
                  Initial action
                  <select
                    aria-label="Initial action"
                    value={current}
                    onChange={(e) => update({ options: { ...setup.options, action: e.target.value } })}
                  >
                    {Object.entries(ids).map(([id, title]) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </>
          )}
          {!p.native && !detect && p.when !== 'now' && (
            <label>
              {settings.source.title}
              <select
                aria-label={settings.source.title}
                value={p.source}
                onChange={(e) => update({ source: e.target.value as Setup['source'] })}
              >
                {settings.source.choices
                  .filter((c) => !batch || c.value !== 'player')
                  .map((c) => (
                    <option value={c.value} key={c.value}>
                      {c.label}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {p.skipped > 0 && (
          <p className="status" role="status">
            {p.skipped} incompatible {p.skipped === 1 ? 'combination' : 'combinations'} skipped.
          </p>
        )}
        {result ? (
          <>
            <div className="views">
              {['Instructions', 'Code', 'AI prompt'].map((t) => (
                <button key={t} aria-pressed={t === tab} onClick={() => switchTab(t)}>
                  {p.native && t === 'Code' ? result.entry : t}
                </button>
              ))}
            </div>
            {tab === 'Instructions' ? (
              <ol>
                {result.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              <pre tabIndex={0}>{tab === 'Code' ? <Highlight code={result.code} /> : result.prompt}</pre>
            )}
            <details className="summary">
              <summary>Setup details</summary>
              <p>{p.summary.join(' · ')}</p>
              {p.native && !detect && (
                <p>
                  Rebuild instructions are in README.md.{' '}
                  <a href="../docs/#godot-and-unity" data-astro-reload>
                    Native guide
                  </a>
                </p>
              )}
              {!detect && (
                <p>
                  {p.native && prompt
                    ? new Set(p.jobs.map((job) => job.options.action)).size
                    : p.bindings.length}{' '}
                  bindings · {sample?.options.mode ?? p.view.mode} ·{' '}
                  {p.view.labels && !(p.native && prompt) ? 'Labels' : 'No labels'} ·{' '}
                  <a href={editHref}>Edit controls</a>
                </p>
              )}
            </details>
            <div className="buttons">
              <button className="primary" disabled={busy} onClick={save}>
                {busy ? 'Preparing…' : 'Download ZIP'}
              </button>
              <CopyButton
                key={tab}
                text={tab === 'Code' ? result.code : result.prompt}
                title={tab === 'Code' ? 'Copy code' : 'Copy AI prompt'}
              />
            </div>
            <p className="status" role="status">
              {status}
            </p>
          </>
        ) : (
          <p role="status">
            Select a device and compatible bindings to generate artwork.{' '}
            <a href={editHref}>Edit controls</a>
          </p>
        )}
      </section>
      <aside className="visual" aria-label="Preview">
        {detect ? (
          <Preview answers={answers} setup={setup} />
        ) : (
          result && (
            <Diagram
              bindings={p.bindings}
              options={p.native && prompt ? { ...opts, labels: false, interactive: true } : opts}
              caption={
                batch
                  ? p.jobs.length +
                    (p.native ? (prompt ? ' prompt' : ' diagram') : ' SVG') +
                    (p.jobs.length === 1 ? '' : 's') +
                    ' · ' +
                    profiles[profile ?? initialProfile({ bindings: p.bindings, options: opts })]
                  : p.device === 'fixed'
                    ? profiles[primary]
                    : p.device === 'game'
                      ? 'Game-selected device'
                      : 'Last input'
              }
            />
          )
        )}
      </aside>
    </>
  )
}
