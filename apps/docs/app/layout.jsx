import { readFileSync } from 'node:fs'
import { Moon, Sun } from 'lucide-react'
import '../../appearance.css'
import project from '../../../project.json'
import { socialImageFor } from '../../social'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './docs.css'

const appearance = readFileSync('../appearance.js', 'utf8')
const socialImage = socialImageFor(project)

export const metadata = {
  title: project.name + ' · Documentation',
  description: project.tagline,
  openGraph: {
    type: 'website',
    siteName: project.name,
    url: project.homepage + 'docs/',
    images: [socialImage],
  },
  twitter: { card: 'summary_large_image', images: [socialImage] },
  icons: { icon: '../mark.svg' },
}

export default function Layout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearance }} />
      </head>
      <body>
        <a className="skip" href="#guide">
          Skip to documentation
        </a>
        <header>
          <div>
            <a className="brand" href="../">
              <img src="../mark.svg" alt="" width="26" height="26" />
              {project.name}
            </a>
            <button
              type="button"
              data-appearance=""
              className="appearance"
              aria-label="Toggle dark mode"
            >
              <Moon aria-hidden="true" size={19} />
              <Sun aria-hidden="true" size={19} />
            </button>
            <a href="../examples/">Examples</a>
            <a className="github" href={project.repository}>
              GitHub
            </a>
            <a className="editor" href="../editor/">
              Open editor
            </a>
          </div>
        </header>
        {children}
      </body>
    </html>
  )
}
