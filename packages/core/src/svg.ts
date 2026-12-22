import { esc } from './renderers/xml.js'
import { describeView, rebindMessages, type ControlsDescription } from './accessibility.js'
import { bounds } from './layout/callouts.js'
import { compose } from './layout/scene.js'
import { resolveView, type Source, type Options } from './model.js'
import { orbit } from './orbit.js'
import { createPaint } from './renderers/input.js'
import { svgDocument } from './renderers/svg.js'

export { esc } from './renderers/xml.js'

export function renderSvg(controls: Source, options: Options = {}): string {
  return renderFrame(controls, options.rebind ? { ...options, rebind: false } : options).svg
}

// The companion list replaces the image for assistive technology in an embed.
// Standalone SVG downloads always retain their own accessible name.
export function renderInlineFrame(controls: Source, options: Options = {}, semanticOptions = options) {
  const a = options.accessibility
  const hidden = !!(a?.text || a?.tester)
  const buttons = options.rebind && !a?.decorative && (options.labels !== false || hidden)
  const config = buttons || !options.rebind ? options : { ...options, rebind: false }
  const decorate = (description: ControlsDescription) => {
    const actions = new Map(description.actions.map((a) => [a.id, a]))
    const verb = rebindMessages(options).rebind
    return (svg: string, id?: string) => {
      if (!id) return svg
      const action = actions.get(id)!
      const name = verb + ' ' + action.label + ', ' + action.instruction
      const semantics = hidden
        ? ''
        : ` role="button" tabindex="0" aria-pressed="false" aria-label="${esc(name)}"`
      return `<g data-rebind="${esc(id)}" style="cursor:pointer;user-select:none"${semantics}>${svg}</g>`
    }
  }
  return renderFrame(controls, config, semanticOptions, hidden, buttons ? decorate : undefined)
}

function renderFrame(
  controls: Source,
  options: Options,
  semanticOptions = options,
  hideImage = false,
  decorate?: (description: ControlsDescription) => (svg: string, id?: string) => string,
) {
  const view = resolveView(controls, options)
  const description = describeView(view, semanticOptions)
  const paint = createPaint(options, decorate?.(description))
  const caps = view.single && !view.device.pad
  const projection =
    (!view.single && !view.isolated && view.mode !== 'list') ||
    (view.rotating && (!caps || view.selected.length))
      ? orbit(view.device, options, paint, caps ? bounds(view.selected) : undefined)
      : undefined
  const scene = compose(view, description, options, projection)
  return { svg: svgDocument(scene, view, options, paint, description.alt, hideImage), description }
}
