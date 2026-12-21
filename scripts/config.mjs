import fs from 'node:fs'
const read = (file) => JSON.parse(fs.readFileSync(file))
const { name, tagline, package: pkg, react, integrate, pack, command, homepage } = read('project.json')
const valid = /^(?:@[a-z0-9-]+\/)?[a-z0-9-]+$/
if (
  !name.trim() ||
  !tagline.trim() ||
  !valid.test(pkg) ||
  !valid.test(react) ||
  !valid.test(integrate) ||
  !valid.test(pack) ||
  new Set([pkg, react, integrate, pack]).size !== 4 ||
  !/^[a-z0-9][a-z0-9-]*$/.test(command) ||
  !/^https:\/\/[a-z0-9./-]+\/$/.test(homepage)
)
  throw Error('Invalid project identity')
const core = read('packages/core/package.json')
const adapter = read('packages/react/package.json')
const wizard = read('packages/integrate/package.json')
const names = new Map([
  [read('packages/pack/package.json').name, pack],
  [wizard.name, integrate],
  [core.name, pkg],
  [adapter.name, react],
])
const changed = [...names].some(([from, to]) => from !== to)
for (const file of [
  'package.json',
  'packages/core/package.json',
  'packages/pack/package.json',
  'packages/react/package.json',
  'packages/integrate/package.json',
  'apps/site/package.json',
  'apps/docs/package.json',
]) {
  const manifest = read(file)
  manifest.name = names.get(manifest.name) ?? manifest.name
  if (file === 'package.json' || manifest.name === pkg) manifest.description = tagline
  if (!manifest.private) {
    manifest.homepage = homepage
    manifest.publishConfig = { ...manifest.publishConfig, access: 'public' }
  }
  if (manifest.dependencies)
    manifest.dependencies = Object.fromEntries(
      Object.entries(manifest.dependencies).map(([id, v]) => [names.get(id) ?? id, v]),
    )
  const output = JSON.stringify(manifest, null, 2) + '\n'
  if (output !== fs.readFileSync(file, 'utf8')) fs.writeFileSync(file, output)
}
if (changed) {
  for (const file of [
    'packages/react/src/index.ts',
    ...['packages/pack/src', 'packages/integrate/src', 'apps/site/src/integrate'].flatMap((dir) =>
      fs
        .readdirSync(dir)
        .filter((file) => /\.tsx?$/.test(file))
        .map((file) => dir + '/' + file),
    ),
    'apps/site/src/main.tsx',
    'apps/site/src/examples/Examples.tsx',
    'apps/site/src/examples/catalog.ts',
    'apps/site/src/pages/bindings.schema.json.ts',
    'apps/site/src/playground.ts',
    'apps/site/src/use-playground.ts',
    'apps/site/src/preview.tsx',
    'apps/site/src/inspector.tsx',
    'apps/site/src/home/Orbit.astro',
    'apps/site/src/home/Features.astro',
    'apps/site/src/home/devices.ts',
    'apps/site/src/home/motion.ts',
    'apps/site/src/share.tsx',
    'apps/site/src/triggers.tsx',
    'apps/docs/app/page.jsx',
    'README.md',
    'docs.md',
    'CONTRIBUTING.md',
    'packages/core/README.md',
    'packages/react/README.md',
    'PLAN.md',
  ]) {
    const source = fs.readFileSync(file, 'utf8')
    fs.writeFileSync(
      file,
      source
        .replaceAll(core.name + '/react', react)
        .replaceAll(core.name + '/', pkg + '/')
        .replace(/(["'])([^"'\n]+)\1/g, (all, q, id) => (names.has(id) ? q + names.get(id) + q : all)),
    )
  }
  console.log('Package names changed. Run pnpm install to refresh workspace links.')
}
