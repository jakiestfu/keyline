import { mount } from '@keyline/core'
import { devices } from './devices'

// Load meshes up front on touch devices and when a pad is already connected.
// A desktop pointer can load them on approach instead.
function preloadControllers() {
  if (matchMedia('(pointer: coarse)').matches) return true
  try {
    return navigator.getGamepads?.().some(Boolean)
  } catch {
    // Embedded pages can be denied gamepad access.
    return false
  }
}

document.addEventListener('astro:page-load', () => {
  const art = document.querySelector<HTMLElement>('.art')
  if (!art) return
  const lifetime = new AbortController()
  const { signal } = lifetime
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const preload = preloadControllers()
  const views = new Set<ReturnType<typeof mount>>()
  for (const [id, { bindings, options }] of Object.entries(devices)) {
    const root = art.querySelector<HTMLElement>(`[data-view="${id}"]`)!
    const activate = async () => {
      if (options.controller === 'dualsense') await import('@keyline/core/meshes')
      if (signal.aborted || root.hasAttribute('data-live')) return
      views.add(mount(root, bindings, options))
      root.dataset.live = ''
    }
    if (options.device === 'keyboard' || preload) void activate()
    else {
      root.addEventListener('pointerenter', activate, { once: true, signal })
      window.addEventListener('gamepadconnected', activate, { once: true, signal })
    }
  }
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse' || !motion.matches) return
      art.style.setProperty('--px', (event.clientX / innerWidth - 0.5) * 30 + 'px')
      art.style.setProperty('--py', (event.clientY / innerHeight - 0.5) * 24 + 'px')
    },
    { signal },
  )
  document.addEventListener(
    'astro:before-swap',
    () => {
      lifetime.abort()
      for (const view of views) view.destroy()
    },
    { once: true },
  )
})
