import { Moon, Sun } from 'lucide-react'

export function ThemeButton() {
  return (
    <button type="button" data-appearance="" className="appearance" aria-label="Toggle dark mode">
      <Moon aria-hidden="true" size={19} />
      <Sun aria-hidden="true" size={19} />
    </button>
  )
}
