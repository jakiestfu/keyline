import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createRequire } from 'node:module'
import project from '../project.json' with { type: 'json' }

// Exercise the production build under the same base path as GitHub Pages.
const { preview } = createRequire(new URL('../apps/site/package.json', import.meta.url))('astro')
const host = '127.0.0.1'
const server = await preview({ root: 'apps/site', server: { host, port: 0 } })
try {
  const url = `http://${host}:${server.port}${new URL(project.homepage).pathname}`
  const child = spawn('pnpm', ['browser'], { stdio: 'inherit', env: { ...process.env, URL: url } })
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 1
} finally {
  await server.stop()
}
