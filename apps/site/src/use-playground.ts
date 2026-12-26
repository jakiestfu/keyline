import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDark } from './appearance'
import { pads, platformLayout, type Rotation, type RebindRequest } from 'keyline-ui'
import { initial, closeup, derive, history, step, fromLink, readKeymap, type Change } from './playground'

export function usePlayground() {
  const [state, setState] = useState(() => history())
  const [draft, edit] = useState<string>()
  const pending = useRef<File | null>(null)
  const [error, fail] = useState('')
  const [large, expand] = useState(false)
  // The site palette follows the visitor across links and undo/redo.
  const dark = useDark()
  const config = useMemo(() => ({ ...state.current, dark }), [state.current, dark])
  const change: Change = useCallback(
    (patch) => {
      pending.current = null
      if (config.extra && !error) edit(undefined)
      setState((prev) => step(prev, patch))
    },
    [config.extra, error],
  )
  const view = useMemo(() => derive(config), [config])
  function parse(value: string) {
    pending.current = null
    edit(value)
    try {
      const patch = readKeymap(value)
      if (patch.device === 'auto' || (patch.device && Object.hasOwn(pads, patch.device)))
        void import('keyline-ui/meshes')
      setState((prev) => step(prev, patch))
      fail('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  async function openFile(file: File) {
    pending.current = file
    try {
      const source = await file.text()
      if (pending.current === file) parse(source)
    } catch {
      if (pending.current === file) fail('Could not read ' + file.name)
    }
  }
  function reset() {
    pending.current = null
    edit(undefined)
    fail('')
    change(config.extra ? { ...initial, extra: undefined } : { bindings: initial.bindings, action: '0' })
  }
  const restore = useCallback(
    (direction: 'undo' | 'redo') => {
      if (error) return
      const next = step(state, direction)
      pending.current = null
      if (state.current.extra || next.current.bindings !== state.current.bindings) edit(undefined)
      setState(next)
    },
    [state, error],
  )
  useEffect(() => {
    let version = 0
    async function load() {
      pending.current = null
      const request = ++version
      const shared = fromLink(location.hash)
      const link = new URLSearchParams(location.search)
      const requested = link.get('controller') ?? ''
      const controller = Object.hasOwn(pads, requested)
      const settings = shared ?? {
        ...initial,
        device: controller ? requested : platformLayout(navigator.platform),
        triggers: controller && link.get('view') === 'shoulders' ? closeup({}) : {},
      }
      if (settings.device === 'auto' || Object.hasOwn(pads, settings.device))
        await import('keyline-ui/meshes')
      if (request !== version) return
      edit(undefined)
      fail('')
      setState(history(settings))
    }
    void load()
    window.addEventListener('hashchange', load)
    return () => {
      version++
      window.removeEventListener('hashchange', load)
    }
  }, [])
  useEffect(() => {
    const rotate = (e: Event) => change({ rotation: (e as CustomEvent<Rotation>).detail })
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
      if (e.defaultPrevented || e.altKey || !(e.metaKey || e.ctrlKey)) return
      if ((e.target as Element)?.closest?.('textarea,input,select,[contenteditable],[role=dialog]'))
        return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      restore(e.shiftKey || key === 'y' ? 'redo' : 'undo')
    }
    window.addEventListener('controls-rotate', rotate)
    window.addEventListener('keydown', shortcut)
    return () => {
      window.removeEventListener('controls-rotate', rotate)
      window.removeEventListener('keydown', shortcut)
    }
  }, [change, restore])
  return {
    config,
    view,
    change,
    code: view.code,
    large,
    expand,
    parse,
    openFile,
    rebind(request: RebindRequest) {
      if (error) return
      edit(undefined)
      change({ bindings: request.bindings })
    },
    error,
    reset,
    restore,
    raw: draft ?? (config.extra ? view.document : view.json),
    canUndo: !!state.past.length,
    canRedo: !!state.future.length,
    language: (lang: string) =>
      setState((prev) => ({
        ...prev,
        current: { ...prev.current, lang: lang === 'react' ? 'react' : 'js' },
      })),
  }
}
export type Playground = ReturnType<typeof usePlayground>
