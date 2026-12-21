'use client'
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type ReactElement,
  type CSSProperties,
} from 'react'
import {
  Controls,
  controlMenu,
  platformLayout,
  renderSvg,
  watchInputProfile,
  type Options,
  type Source,
  type InputProfile,
} from '@keyline/core'

type Profile = Pick<
  Options,
  | 'device'
  | 'controller'
  | 'layout'
  | 'legends'
  | 'language'
  | 'direction'
  | 'input'
  | 'accessibility'
  | 'ink'
  | 'paper'
  | 'pressed'
>
type ProviderProps = Profile & { controls: Source; children?: ReactNode }

function menu(controls: Controls, options: Profile) {
  return { controls, options, ...controlMenu(controls, options) }
}
export const Context = createContext<ReturnType<typeof menu> | null>(null)

/** Share one device selection across custom markup, inline prompts and viewers. */
export function ControlsProvider({ controls: source, children, ...props }: ProviderProps) {
  const controls = useMemo(() => (source instanceof Controls ? source : new Controls(source)), [source])
  const [active, setActive] = useState<InputProfile>({ device: 'keyboard' })
  const { device, layout, controller, input } = props
  useEffect(() => {
    if (input === 'manual') return
    if (device === 'auto' || (device === 'gamepad' && (!controller || controller === 'auto')))
      return watchInputProfile(setActive, device)
    if (!layout || layout === 'auto')
      setActive({ device: 'keyboard', layout: platformLayout(navigator.platform) })
  }, [device, controller, layout, input])
  const options: Profile = { ...props, device: device === 'auto' ? active.device : device }
  if (!layout || layout === 'auto')
    options.layout = active.device === 'keyboard' ? active.layout : undefined
  if (!controller || controller === 'auto')
    options.controller = active.device === 'gamepad' ? active.controller : 'standard'
  const value = useMemo(() => menu(controls, options), [controls, JSON.stringify(options)])
  return createElement(Context.Provider, { value }, children)
}

export function useControls() {
  const state = useContext(Context)
  if (!state) throw Error('Wrap this component in a ControlsProvider.')
  return state
}

/** A compact key or chord for inline copy, without per-prompt browser listeners. */
export function Prompt({
  action,
  className,
  style,
}: {
  action: string
  className?: string
  style?: CSSProperties
}): ReactElement | null {
  const { controls, options, description } = useControls()
  const item = description.actions.find((a) => a.id === action)
  if (!item) return null
  const svg = renderSvg(controls, {
    ...options,
    action,
    mode: 'list',
    labels: false,
    accessibility: { ...options.accessibility, label: item.instruction },
  })
  return createElement('span', {
    className,
    style: { display: 'inline-block', verticalAlign: 'middle', ...style },
    dangerouslySetInnerHTML: { __html: svg },
  })
}
