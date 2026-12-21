import { mount } from '@keyline/core'
import { devices } from './devices'

function preloadControllers() {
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
  // Only suppress wheel scrolling for the duration of a captured model drag.
  const preventScroll = (event: WheelEvent) => {
    if (!event.ctrlKey) event.preventDefault()
  }
  document.addEventListener(
    'gotpointercapture',
    (event) => {
      const root = event.target
      if (!(root instanceof HTMLElement) || !root.matches('.sway, .sample')) return
      window.addEventListener('wheel', preventScroll, { passive: false, signal })
      root.addEventListener(
        'lostpointercapture',
        () => window.removeEventListener('wheel', preventScroll),
        {
          once: true,
          signal,
        },
      )
    },
    { signal },
  )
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
    if (options.device === 'keyboard' || preload || navigator.maxTouchPoints) void activate()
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
