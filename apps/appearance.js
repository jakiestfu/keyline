// Inlined in both static builds so the first paint and Astro's next document
// use the same palette, including when storage is unavailable.
;(() => {
  const system = matchMedia('(prefers-color-scheme: dark)')
  const read = () => {
    try {
      return localStorage.getItem('appearance')
    } catch {
      return null
    }
  }
  let choice = read()
  function apply(page = document) {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches)
    page.documentElement.classList.toggle('dark', dark)
    const toggle = page.querySelector('.theme-toggle')
    if (toggle) {
      toggle.hidden = false
      toggle.setAttribute('aria-pressed', String(dark))
    }
    if (page === document) document.dispatchEvent(new Event('appearancechange'))
  }
  apply()
  document.addEventListener('DOMContentLoaded', () => apply())
  document.addEventListener('astro:before-swap', (event) => apply(event.newDocument))
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-appearance]')) return
    choice = document.documentElement.classList.contains('dark') ? 'light' : 'dark'
    try {
      localStorage.setItem('appearance', choice)
    } catch {
      // The choice still applies for this navigation session.
    }
    apply()
  })
  system.addEventListener('change', () => apply())
  function sync() {
    choice = read()
    apply()
  }
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key === 'appearance') sync()
  })
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) sync()
  })
})()
