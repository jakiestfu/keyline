export function prefersDark() {
  try {
    const saved = localStorage.getItem('appearance')
    if (saved === 'dark' || saved === 'light') return saved === 'dark'
  } catch {
    // Storage can be disabled in embedded or private browsing contexts.
  }
  return matchMedia('(prefers-color-scheme: dark)').matches
}

export function saveAppearance(dark: boolean) {
  try {
    localStorage.setItem('appearance', dark ? 'dark' : 'light')
  } catch {
    // The choice still applies for this page.
  }
}
