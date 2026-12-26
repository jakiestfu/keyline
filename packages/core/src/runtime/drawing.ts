import { isTrigger } from '../bindings/triggers.js'
import { pressure, shoulder, type TriggerId } from '../shoulders.js'
import type { Pad } from '../pads.js'
import type { Options } from '../model.js'

type Press = { id: string; value: number; x?: number; y?: number }

/** Only replace artwork. HTML controls retain focus through camera and device changes. */
export function drawing(root: HTMLElement) {
  const nodes = new Map<string, SVGGElement[]>()
  let options: Options
  let shown: Pad
  // Occlusion uses the bumper pose of this frame. Release feedback must
  // still fall back to the caller's static pressed inputs immediately.
  let pose: Options['pressed']
  function replace(svg: string, controller: Pad, config: Options, pressed: Options['pressed']) {
    pose = pressed
    options = config
    shown = controller
    root.querySelector(':scope > svg')?.remove()
    root.insertAdjacentHTML('afterbegin', svg)
    nodes.clear()
    root.querySelectorAll<SVGGElement>('[data-input]').forEach((n) => {
      const id = n.dataset.input!
      const entries = nodes.get(id)
      if (entries) entries.push(n)
      else nodes.set(id, [n])
    })
  }
  function paint({ id, value, x = 0, y = 0 }: Press) {
    const targets = nodes.get(id)
    if (!targets) return
    if (x || y) value = 1
    if (isTrigger(id)) value = value || pressure(id, options.triggers, options.pressed?.includes(id))
    for (const el of targets) {
      if (isTrigger(id)) el.dataset.travel = String(value)
      const pressed = value > 0 || options.pressed?.includes(id)
      if (pressed) {
        el.setAttribute('fill', options.ink ?? '#17181a')
        el.setAttribute('color', options.paper ?? '#ffffff')
        el.setAttribute('opacity', '1')
        el.dataset.pressed = ''
      } else {
        el.removeAttribute('fill')
        el.removeAttribute('color')
        el.setAttribute('opacity', el.dataset.opacity ?? '1')
        delete el.dataset.pressed
      }
      if (options.keycaps && el.dataset.kind === 'cap') {
        const caption = el.querySelector<SVGGElement>('[data-caption-color]')
        if (caption) {
          if (pressed) caption.removeAttribute('color')
          else caption.setAttribute('color', caption.dataset.captionColor!)
        }
      }
      if (el.dataset.kind === 'lever') {
        const focus = el.closest<SVGGElement>('[data-shoulder]')!.dataset.shoulder as TriggerId
        const part = shoulder(shown, focus, options.triggers ?? {}, pose).pair.find((p) => p.id === id)!
        el.innerHTML = value ? part.lever(value) : part.idle
      }
      if (el.dataset.kind === 'stick') el.style.translate = x * 8 + 'px ' + y * 8 + 'px'
    }
  }
  return { replace, paint, clear: () => nodes.clear() }
}
