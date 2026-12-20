import { useCallback, useEffect, useMemo, useState } from 'react'
import { Controls, pads, platformLayout, type Rotation } from '@keyline/core'
import { initial, closeup, derive, history, step, fromLink, type Change } from './playground'

export function usePlayground() {
  const [state, setState] = useState(() => history())
  const [draft, edit] = useState<string>()
  const [error, fail] = useState('')
  const [large, expand] = useState(false)
  const config = state.current
  const change: Change = useCallback((patch) => setState((prev) => step(prev, patch)), [])
  const view = useMemo(() => derive(config), [config])
  function parse(value: string) {
    edit(value)
    try {
      const controls = new Controls(JSON.parse(value))
      change({ bindings: controls.bindings })
      fail('')
    } catch (e) {
      fail((e as Error).message)
    }
  }
  function reset() {
    edit(undefined)
    fail('')
    change({ bindings: initial.bindings, action: '0' })
  }
  const restore = useCallback(
    (direction: 'undo' | 'redo') => {
      if (error) return
      const next = step(state, direction)
      if (next.current.bindings !== config.bindings) edit(undefined)
      setState(next)
    },
    [state, error],
  )
  useEffect(() => {
    let version = 0
    async function load() {
      const request = ++version
      const shared = fromLink(location.hash)
      const link = new URLSearchParams(location.search)
      const requested = link.get('controller') ?? ''
      const controller = Object.hasOwn(pads, requested)
      const settings = shared ?? {
        ...initial,
        device: controller ? requested : platformLayout(navigator.platform),
        triggers: controller && link.get('view') === 'shoulders' ? closeup({}) : {},
        dark: localStorage.getItem('appearance') === 'dark',
      }
      if (settings.device === 'auto' || Object.hasOwn(pads, settings.device))
        await import('@keyline/core/meshes')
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
    document.documentElement.classList.toggle('dark', config.dark)
    // Opening a link should not replace the visitor's saved theme.
    if (state.past.length || state.future.length)
      localStorage.setItem('appearance', config.dark ? 'dark' : 'light')
  }, [config.dark])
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
    error,
    reset,
    restore,
    raw: draft ?? view.json,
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
