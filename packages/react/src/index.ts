'use client'
import { createElement, useEffect, useState, useRef, type CSSProperties } from 'react'
import { mount, renderViewer, type ControlsDescription, type Source, type Options } from '@keyline/core'
export type ViewerProps = Options & {
  controls: Source
  onDescriptionChange?: (description: ControlsDescription) => void
  className?: string
  style?: CSSProperties
}
export function Viewer({ controls, className, style, onDescriptionChange, ...options }: ViewerProps) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<ReturnType<typeof mount> | null>(null)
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
    if (api.current) api.current.update(controls, options)
    else api.current = mount(el.current!, controls, options)
  }, [controls, config])
  useEffect(
    () => () => {
      api.current?.destroy()
      api.current = null
    },
    [],
  )
  return createElement('div', { ref: el, className, style, dangerouslySetInnerHTML: html })
}
