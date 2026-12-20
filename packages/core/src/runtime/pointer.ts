import type { Options, Rotation } from '../bindings/options.js'
import type { InputState } from './input.js'

const controls = '[data-camera],[data-instructions]'
const origin = { yaw: 0, pitch: 0 }
const degrees = (v: number) => (Math.round(v * 100) / 100) % 360

type Drag = {
  id: number
  x: number
  y: number
  start: Rotation
  moving: boolean
  scale: number
}

export function pointerInput(
  root: HTMLElement,
  input: InputState,
  rotation: () => Rotation | undefined,
  render: (pose: Rotation, dragging: boolean) => void,
  commit: () => void,
) {
  const pointers = new Map<number, string>()
  let drag: Drag | undefined
  let interactive = false
  let rotatable = false

  function turn(cmd: string) {
    if (!rotatable) return
    const { yaw, pitch } = rotation() ?? origin
    render(
      cmd === 'reset'
        ? { ...origin }
        : {
            yaw: degrees(yaw + (cmd === 'right' ? 15 : cmd === 'left' ? -15 : 0)),
            pitch: degrees(pitch + (cmd === 'down' ? 15 : cmd === 'up' ? -15 : 0)),
          },
      false,
    )
    commit()
  }
  function down(e: PointerEvent) {
    const el = e.target as Element
    if (el.closest(controls)) return
    if (rotatable && e.button === 0 && !drag) {
      const { width, height } = root.getBoundingClientRect()
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: rotation() ?? origin,
        moving: false,
        scale: 210 / Math.max(160, Math.min(width, height)),
      }
      root.setPointerCapture(e.pointerId)
    }
    if (!interactive) return
    const id = el.closest<SVGGElement>('[data-input]')?.dataset.input
    if (!id) return
    pointers.set(e.pointerId, id)
    input.press(id, 1, 'pointer')
  }
  function release(pointer: number) {
    const id = pointers.get(pointer)
    if (!id) return
    pointers.delete(pointer)
    for (const other of pointers.values()) if (other === id) return
    input.release(id, 'pointer')
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (!drag.moving && Math.hypot(dx, dy) < 4) return
    if (!drag.moving) release(e.pointerId)
    drag.moving = true
    render(
      {
        yaw: degrees(drag.start.yaw + dx * drag.scale),
        pitch: degrees(drag.start.pitch + dy * drag.scale),
      },
      true,
    )
  }
  function stopDrag() {
    if (drag && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id)
    drag = undefined
  }
  function up(e: PointerEvent) {
    if (drag?.id === e.pointerId) {
      const moving = drag.moving
      stopDrag()
      if (moving) commit()
    }
    release(e.pointerId)
  }
  function listen(options: Options, signal: AbortSignal) {
    const win = root.ownerDocument.defaultView!
    interactive = options.input !== 'manual' && !!options.interactive
    rotatable = !!options.rotatable
    if (rotatable) {
      root.addEventListener('pointermove', move, { signal })
      root.addEventListener('lostpointercapture', up, { signal })
      root.addEventListener(
        'dblclick',
        (e) => {
          if (!(e.target as Element).closest(controls)) turn('reset')
        },
        { signal },
      )
    }
    if (interactive || rotatable) {
      root.addEventListener('pointerdown', down, { signal })
      win.addEventListener('pointerup', up, { signal })
      win.addEventListener('pointercancel', up, { signal })
    }
  }
  function clear() {
    stopDrag()
    pointers.clear()
    input.clear('pointer')
  }
  return { listen, turn, clear }
}
