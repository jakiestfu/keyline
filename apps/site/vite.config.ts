import { defineConfig } from 'vite'
import tailwind from '@tailwindcss/vite'
import project from '../../project.json'
export default defineConfig({
  base: './',
  plugins: [
    tailwind(),
    {
      name: 'project',
      transformIndexHtml(html) {
        return html.replace(
          '%PROJECT%',
          project.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + ' · Playground',
        )
      },
    },
  ],
})
