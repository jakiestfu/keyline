import { isTrigger } from './bindings/triggers.js'
import {
  actionName,
  messages,
  rebindMessages,
  type ControlsDescription,
  type InputDescription,
} from './accessibility.js'
import type { Options, Rotation, Source } from './model.js'
import type { InputSource, InputState } from './runtime/input.js'
import { esc, renderInlineFrame } from './svg.js'

export type ControlInput = {
  id: string
  gesture: InputDescription['gesture']
  actions: string[]
  value: number
  x: number
  y: number
  source: InputSource | 'preview'
}

const buttonStyle = 'style="min-width:32px;min-height:32px" type="button"'
const commands = ['left', 'up', 'reset', 'down', 'right'] as const
export function cameraMarkup(options: Options) {
  const a = options.accessibility
  if (options.mode === 'list' || !options.rotatable || a?.decorative || a?.rotationControls === false)
    return ''
  const m = messages(options)
  const buttons = commands.map((cmd, i) => {
    const label = cmd === 'reset' ? m.reset : m.rotate + ' ' + m[cmd]
    return (
      '<button ' +
      buttonStyle +
      ' data-turn="' +
      cmd +
      '" aria-label="' +
      esc(label) +
      '" title="' +
      esc(label) +
      '">' +
      ['←', '↑', '↺', '↓', '→'][i] +
      '</button>'
    )
  })
  return (
    '<div data-camera="" role="group" aria-label="' + esc(m.camera) + '">' + buttons.join('') + '</div>'
  )
}
export function companionMarkup(description: ControlsDescription, options: Options) {
  const a = options.accessibility
  if (!a || a.decorative || !(a.text || a.tester)) return ''
  const m = messages(options)
  let html =
    '<div data-instructions=""><div data-list="" tabindex="0" role="region" aria-label="' +
    esc(description.device) +
    '">'
  html += '<strong aria-hidden="true">' + esc(description.device) + '</strong>'
  html +=
    '<ul role="list">' +
    description.actions
      .map((action, i) => {
        const label = esc(actionName(action))
        const choices =
          a.tester && action.available
            ? action.inputs
                .map((input, j) => {
                  if (!input.available || (action.kind === 'chord' && j !== 0)) return ''
                  const name = action.kind === 'chord' ? action.instruction : input.name
                  const multiple = action.inputs.length > 1 && action.kind !== 'chord'
                  const visible = esc(m.try) + (multiple ? ' ' + esc(name) : '')
                  return (
                    '<button ' +
                    buttonStyle +
                    ' data-preview="' +
                    i +
                    '-' +
                    j +
                    '" aria-label="' +
                    visible +
                    ', ' +
                    label +
                    (multiple ? '' : ', ' + esc(name)) +
                    '">' +
                    visible +
                    '</button>'
                  )
                })
                .join(' ')
            : ''
        return (
          '<li>' +
          (options.rebind
            ? `<button ${buttonStyle} data-rebind="${esc(action.id)}" aria-pressed="false" aria-label="${esc(rebindMessages(options).rebind)} ${label}, ${esc(action.instruction)}">${label}</button>`
            : '<b>' + label + '</b>') +
          ' — ' +
          esc(action.instruction) +
          (choices ? ' ' + choices : '') +
          '</li>'
        )
      })
      .join('') +
    '</ul>'
  if (!description.actions.length) html += esc(description.summary)
  html += '</div>'
  if (a.tester) {
    html += '<div data-feedback="">'
    const seen = new Set<string>()
    for (const action of description.actions)
      for (const input of action.inputs) {
        if (input.gesture !== 'trigger' || !input.available || seen.has(input.id)) continue
        seen.add(input.id)
        html +=
          '<label>' +
          esc(input.name) +
          ' <meter data-pressure="' +
          input.id +
          '" value="' +
          (input.travel || 0) +
          '" min="0" max="1"></meter> <span>' +
          Math.round((input.travel || 0) * 100) +
          '%</span></label>'
      }
    html += '<div data-readout="">' + esc(m.ready) + '</div></div>'
  }
  return html + '</div>'
}
export function renderViewer(controls: Source, options: Options = {}) {
  const { svg, description } = renderInlineFrame(controls, options)
  return svg + cameraMarkup(options) + companionMarkup(description, options)
}

// Keep controls and live feedback stable while the SVG is replaced on each orbit frame.
export function companion(
  root: HTMLElement,
  turn: (cmd: string) => void,
  preview: (inputs: InputDescription[]) => void,
) {
  const win = root.ownerDocument.defaultView!
  let data: ControlsDescription
  let options: Options
  let camera = '',
    panel = '',
    key = ''
  let status: HTMLElement | undefined
  let speech = 0
  const peaks = new Map<string, number>()
  const matches = new Map<string, { input: InputDescription; actions: string[] }>()
  function say(message: string) {
    if (!status || options.accessibility?.announcements !== 'actions') return
    win.clearTimeout(speech)
    status.textContent = ''
    speech = win.setTimeout(() => {
      if (status) status.textContent = message
    }, 60)
  }
  function showPressure(id: string, value: number) {
    const meter = root.querySelector<HTMLMeterElement>('[data-pressure="' + id + '"]')
    if (!meter) return
    meter.value = value
    meter.nextElementSibling!.textContent = Math.round(value * 100) + '%'
  }
  function sync(next: ControlsDescription, config: Options, held: InputState['held']) {
    options = config
    const a = options.accessibility
    const enabled = !a?.decorative
    const nextCamera = enabled ? cameraMarkup(options) : ''
    if (camera !== nextCamera) {
      camera = nextCamera
      root.querySelector(':scope > [data-camera]')?.remove()
      if (camera) root.querySelector(':scope > svg')!.insertAdjacentHTML('afterend', camera)
    }
    if (enabled && (camera || a?.announcements === 'actions')) {
      if (!status) {
        status = root.ownerDocument.createElement('span')
        status.setAttribute('role', 'status')
        status.style.cssText =
          'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap'
        root.append(status)
      }
    } else {
      status?.remove()
      status = undefined
    }
    const stamp = JSON.stringify([next, a, enabled, config.rebind])
    if (stamp === key) return
    key = stamp
    win.clearTimeout(speech)
    if (status) status.textContent = ''
    const changed = data && data.device !== next.device
    data = next
    matches.clear()
    if (enabled)
      for (const action of data.actions)
        for (const input of action.inputs) {
          if (!input.available) continue
          const k = input.id + (input.gesture === 'move' ? '.move' : '')
          const entry = matches.get(k) ?? { input, actions: [] }
          entry.actions.push(action.id)
          matches.set(k, entry)
        }
    const nextPanel = enabled ? companionMarkup(next, options) : ''
    if (panel !== nextPanel) {
      panel = nextPanel
      const prev = root.querySelector<HTMLElement>(':scope > [data-instructions]')
      const focus = root.ownerDocument.activeElement as HTMLElement | null
      const selected = focus && prev?.contains(focus) ? focus.dataset.preview : null
      const reading = !!prev && focus?.hasAttribute('data-list') && prev.contains(focus)
      prev?.remove()
      if (panel) root.insertAdjacentHTML('beforeend', panel)
      if (reading) root.querySelector<HTMLElement>('[data-list]')?.focus({ preventScroll: true })
      if (selected)
        Array.from(root.querySelectorAll<HTMLElement>('[data-preview]'))
          .find((b) => b.dataset.preview === selected)
          ?.focus({ preventScroll: true })
    }
    // A mode or profile change may rebuild the meter mid-squeeze.
    for (const k of peaks.keys()) if (!matches.has(k)) peaks.delete(k)
    for (const [id, state] of held) {
      if (state.value && matches.has(id)) peaks.set(id, Math.max(state.value, peaks.get(id) ?? 0))
      if ((state.x || state.y) && matches.has(id + '.move')) peaks.set(id + '.move', 1)
      if (a?.tester && isTrigger(id)) showPressure(id, state.value)
    }
    if (changed) say(data.device)
    root.dispatchEvent(new win.CustomEvent('controls-description', { bubbles: true, detail: data }))
  }
  function feedback(
    id: string,
    value: number,
    source: ControlInput['source'],
    x = 0,
    y = 0,
    moving = false,
  ) {
    const k = id + (moving ? '.move' : '')
    const match = matches.get(k)
    if (!match) return
    const { input } = match
    const peak = peaks.get(k) ?? 0
    // Only count a chord on the last press or the first release.
    const bound = data.actions.filter(
      (action) =>
        match.actions.includes(action.id) &&
        action.available &&
        (action.kind !== 'chord' ||
          action.inputs.every((other) => other.id === id || peaks.has(other.id))),
    )
    const actions = bound.map((a) => a.id)
    if (value) peaks.set(k, Math.max(peak, value))
    else peaks.delete(k)
    const detail: ControlInput = { id, gesture: input.gesture, actions, value, x, y, source }
    root.dispatchEvent(new win.CustomEvent('controls-input', { bubbles: true, detail }))
    const a = options.accessibility
    if (!a?.tester && a?.announcements !== 'actions') return
    const analog = input.gesture === 'trigger'
    if (analog && a?.tester) showPressure(id, value || input.travel || 0)
    if (!!peak === !!value) return
    const m = messages(options)
    const label = bound.map(actionName).join(', ')
    const inputName = a?.names?.[k] ? input.name : input.name.replace(/^(Tilt|Squeeze|Press) /, '')
    const message =
      (source === 'preview' || source === 'manual' ? m.simulated + ' · ' : '') +
      (label ? label + ' — ' : '') +
      inputName +
      ' ' +
      (moving ? (value ? m.moving : m.centered) : value ? m.pressed : m.released) +
      (!value && analog ? ', ' + m.peak + ' ' + Math.round(peak * 100) + '%' : '')
    const readout = root.querySelector('[data-readout]')
    if (readout) readout.textContent = message
    say(message)
  }
  function position({ yaw, pitch }: Rotation) {
    if (!camera || !status) return
    const m = messages(options)
    status.textContent = m.yaw + ' ' + Math.round(yaw) + '°, ' + m.pitch + ' ' + Math.round(pitch) + '°'
  }
  function keydown(e: KeyboardEvent) {
    const el = e.target as HTMLElement
    if (!el.closest('[data-camera]') || e.altKey || e.ctrlKey || e.metaKey) return
    const cmd = (
      {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
        Home: 'reset',
      } as Record<string, string>
    )[e.key]
    if (e.key === 'Escape') el.blur()
    else if (typeof cmd === 'string') {
      e.preventDefault()
      turn(cmd)
    }
  }
  function click(e: MouseEvent) {
    const button = (e.target as HTMLElement).closest('button')
    if (button?.dataset.turn) turn(button.dataset.turn)
    const test = button?.dataset.preview
    if (test) {
      const [i, j] = test.split('-').map(Number),
        action = data.actions[i]
      if (action?.available) preview(action.kind === 'chord' ? action.inputs : [action.inputs[j]])
    }
  }
  root.addEventListener('keydown', keydown)
  root.addEventListener('click', click)
  return {
    sync,
    feedback,
    position,
    description: () => data,
    destroy() {
      win.clearTimeout(speech)
      root.removeEventListener('keydown', keydown)
      root.removeEventListener('click', click)
    },
  }
}
