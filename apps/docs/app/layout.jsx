import project from '../../../project.json'
import '@fontsource-variable/inter'
import '@fontsource-variable/geist-mono'
import './docs.css'

export const metadata = {
  title: project.name + ' · Documentation',
  icons: { icon: '../mark.svg' },
}

export default function Layout({ children }) {
  return (
    <html lang="en">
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
            <a href={project.repository}>GitHub</a>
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
