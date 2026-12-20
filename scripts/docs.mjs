import { cpSync } from 'node:fs'

// Only the guide and its assets belong under /docs/. Pages owns the site's 404.
cpSync('apps/docs/out', 'apps/site/dist/docs', {
  recursive: true,
  filter: (source) => !/[/\\](?:404|_not-found|_global-error)(?:[./\\]|$)/.test(source),
})
