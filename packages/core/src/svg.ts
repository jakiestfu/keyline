import { describeView } from './accessibility.js'
import { bounds } from './layout/callouts.js'
import { compose } from './layout/scene.js'
import { resolveView, type Source, type Options } from './model.js'
import { orbit } from './orbit.js'
import { createPaint } from './renderers/input.js'
import { svgDocument } from './renderers/svg.js'

export { esc } from './renderers/xml.js'

export function renderSvg(controls: Source, options: Options = {}): string {
  return renderFrame(controls, options).svg
}

// The companion list replaces the image for assistive technology in an embed.
// Standalone SVG downloads always retain their own accessible name.
export function renderInlineFrame(controls: Source, options: Options = {}, semanticOptions = options) {
  const a = options.accessibility
  return renderFrame(controls, options, semanticOptions, !!(a?.text || a?.tester))
}

export function renderFrame(
  controls: Source,
  options: Options = {},
  semanticOptions = options,
  hideImage = false,
) {
  const view = resolveView(controls, options)
  const description = describeView(view, semanticOptions)
  const paint = createPaint(options)
  const caps = view.single && !view.device.pad
  const projection =
    (!view.single && !view.isolated && view.mode !== 'list') ||
    (view.rotating && (!caps || view.selected.length))
      ? orbit(view.device, options, paint, caps ? bounds(view.selected) : undefined)
      : undefined
  const scene = compose(view, description, options, projection)
  return { svg: svgDocument(scene, view, options, paint, description.alt, hideImage), description }
}
