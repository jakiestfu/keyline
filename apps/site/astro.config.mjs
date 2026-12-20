import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import tailwind from '@tailwindcss/vite'
import project from '../../project.json' with { type: 'json' }

const url = new URL(project.homepage)
export default defineConfig({
  site: url.origin,
  base: process.argv.includes('dev') ? '/' : url.pathname,
  trailingSlash: 'always',
  output: 'static',
  integrations: [react()],
  devToolbar: { enabled: false },
  build: { assets: 'assets' },
  vite: {
    plugins: [tailwind()],
    server: { proxy: { '/docs': { target: 'http://localhost:5174', ws: true } } },
  },
})
