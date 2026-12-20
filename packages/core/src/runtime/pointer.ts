import type { Options, Rotation } from '../bindings/options.js'
import type { InputState } from './input.js'

const controls = '[data-camera],[data-instructions]'
const origin = { yaw: 0, pitch: 0 }
const degrees = (v: number) => (Math.round(v * 100) / 100) % 360
const decay = 155 // Exponential decay time in milliseconds.

type Drag = {
  id: number
  x: number
  y: number
  start: Rotation
  moving: boolean
  scale: number
  time: number
  dx: number
  dy: number
  vx: number
  vy: number
}

export function pointerInput(
  root: HTMLElement,
  input: InputState,
  rotation: () => Rotation | undefined,
  render: (pose: Rotation, dragging: boolean) => void,
  commit: () => void,
  schedule: () => void = () => {},
) {
  const reduced = root.ownerDocument.defaultView!.matchMedia?.('(prefers-reduced-motion: reduce)')
  const pointers = new Map<number, string>()
  let drag: Drag | undefined
  let coast: { start: Rotation; time: number; yaw: number; pitch: number } | undefined
  let interrupted = false
  let interactive = false
  let rotatable = false

  // Evaluate the damped trajectory from release, independent of refresh rate.
  function advance(time: number) {
    if (!coast) return false
    const { start, yaw, pitch } = coast
    const remaining = Math.exp(-Math.max(0, time - coast.time) / decay)
    const done = remaining * Math.hypot(yaw, pitch) < 0.5
    const fraction = done ? 1 : 1 - remaining
    if (!reduced?.matches)
      render(
        {
          yaw: degrees(start.yaw + fraction * yaw),
          pitch: degrees(start.pitch + fraction * pitch),
        },
        true,
      )
    if (!done && !reduced?.matches) return true
    coast = undefined
    commit()
    return false
  }
  function turn(cmd: string) {
    if (!rotatable) return
    cancel()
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
      interrupted = !!coast
      coast = undefined
      if (interrupted) schedule()
      const { width, height } = root.getBoundingClientRect()
      drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        start: rotation() ?? origin,
        moving: false,
        scale: 210 / Math.max(160, Math.min(width, height)),
        time: e.timeStamp,
        dx: 0,
        dy: 0,
        vx: 0,
        vy: 0,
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
    const dt = e.timeStamp - drag.time
    if (e.pointerType === 'touch' && dt > 0) {
      const weight = 1 - Math.exp(-dt / 32)
      drag.vx += weight * (((dx - drag.dx) * drag.scale) / dt - drag.vx)
      drag.vy += weight * (((dy - drag.dy) * drag.scale) / dt - drag.vy)
      drag.dx = dx
      drag.dy = dy
      drag.time = e.timeStamp
    }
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
      const { moving, time, vx, vy } = drag
      stopDrag()
      const speed = Math.hypot(vx, vy)
      if (
        moving &&
        speed > 0.035 &&
        e.timeStamp - time < 70 &&
        e.type === 'pointerup' &&
        !reduced?.matches
      ) {
        const distance = decay * Math.min(1, 0.55 / speed)
        coast = { start: rotation()!, time: e.timeStamp, yaw: vx * distance, pitch: vy * distance }
      } else if (moving || interrupted) commit()
      interrupted = false
      if (moving) schedule()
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
  function cancel() {
    if (coast || drag?.moving) schedule()
    coast = undefined
    interrupted = false
    stopDrag()
  }
  function clear() {
    cancel()
    pointers.clear()
    input.clear('pointer')
  }
  return { listen, turn, clear, cancel, advance, moving: () => !!(coast || drag?.moving) }
}
