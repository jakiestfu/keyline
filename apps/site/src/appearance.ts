import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  document.addEventListener('appearancechange', listener)
  return () => document.removeEventListener('appearancechange', listener)
}

export function useDark() {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains('dark'),
    () => false,
  )
}
