'use client'
import { createElement, useContext, useEffect, useState, useRef, type CSSProperties } from 'react'
import { mount, renderViewer, type ControlsDescription, type Source, type Options } from 'keyline-ui'
import { Context } from './context.js'
export { ControlsProvider, useControls, Prompt } from './context.js'
export type ViewerProps = Options & {
  controls?: Source
  viewerRef?: { current: ReturnType<typeof mount> | null }
  onDescriptionChange?: (description: ControlsDescription) => void
  className?: string
  style?: CSSProperties
}
export function Viewer({
  controls: source,
  className,
  style,
  viewerRef,
  onDescriptionChange,
  ...props
}: ViewerProps) {
  const parent = useContext(Context)
  const controls = source ?? parent?.controls
  if (!controls) throw Error('Pass controls to Viewer or wrap it in a ControlsProvider.')
  const options = { ...parent?.options, ...props }
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<ReturnType<typeof mount> | null>(null)
  // Function props can change without a serialized option change or remount.
  const callbacks = useRef(options)
  callbacks.current = options
  const config = JSON.stringify(options)
  // Mount owns subsequent updates. Replacing innerHTML during reconciliation
  // would discard focus on the camera buttons and interrupt live feedback.
  const [html] = useState(() => ({ __html: renderViewer(controls, options) }))
  const callback = useRef(onDescriptionChange)
  callback.current = onDescriptionChange
  useEffect(() => {
    const root = el.current!
    const notify = (e: Event) => callback.current?.((e as CustomEvent<ControlsDescription>).detail)
    root.addEventListener('controls-description', notify)
    return () => root.removeEventListener('controls-description', notify)
  }, [])
  useEffect(() => {
    const live: Options = {
      ...options,
      onRebind: (request) => callbacks.current.onRebind?.(request),
      onRebindChange: (target) => callbacks.current.onRebindChange?.(target),
    }
    if (api.current) api.current.update(controls, live)
    else api.current = mount(el.current!, controls, live)
  }, [controls, config])
  useEffect(() => {
    if (!viewerRef) return
    viewerRef.current = api.current
    return () => {
      viewerRef.current = null
    }
  }, [viewerRef])
  useEffect(
    () => () => {
      api.current?.destroy()
      api.current = null
    },
    [],
  )
  return createElement('div', { ref: el, className, style, dangerouslySetInnerHTML: html })
}
