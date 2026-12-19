'use client'
import { createElement, useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { mount, renderSvg, type Source, type Options } from '@keyline/core'
export type ViewerProps = Options & { controls: Source; className?: string; style?: CSSProperties }
export function Viewer({ controls, className, style, ...options }: ViewerProps) {
  const el = useRef<HTMLDivElement>(null)
  const api = useRef<ReturnType<typeof mount> | null>(null)
  const config = JSON.stringify(options)
  const html = useMemo(() => ({ __html: renderSvg(controls, options) }), [controls, config])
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
