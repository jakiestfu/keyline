import { readFileSync, writeFileSync, readdirSync } from 'node:fs'

const read = (file) => JSON.parse(readFileSync(file))
const { name, tagline, package: pkg, command, homepage, repository } = read('project.json')
if (
  !name.trim() ||
  !tagline.trim() ||
  !/^(?:@[a-z0-9-]+\/)?[a-z0-9-]+$/.test(pkg) ||
  !/^[a-z0-9][a-z0-9-]*$/.test(command) ||
  !/^https:\/\/[a-z0-9./-]+\/$/.test(homepage)
)
  throw Error('Invalid project identity')

const manifest = read('package.json')
const previous = manifest.name
function save(file, data) {
  const output = JSON.stringify(data, null, 2) + '\n'
  if (output !== readFileSync(file, 'utf8')) writeFileSync(file, output)
}
manifest.name = pkg
manifest.description = tagline
manifest.homepage = homepage
manifest.repository.url = 'git+' + repository + '.git'
save('package.json', manifest)

if (previous !== pkg) {
  for (const file of ['apps/site/package.json', 'apps/docs/package.json']) {
    const app = read(file)
    delete app.dependencies[previous]
    app.dependencies[pkg] = 'workspace:*'
    save(file, app)
  }
  // Only rewrite module specifiers and install snippets. Paths for the CLI
  // and the Pages deployment can share the same name as the package.
  const files = ['README.md', 'CONTRIBUTING.md', 'docs.md', 'PLAN.md']
  for (const dir of ['packages', 'apps/site/src', 'apps/docs/app']) {
    for (const file of readdirSync(dir, { recursive: true })) {
      if (/^(?!.*\b(?:dist|node_modules)\/).*\.(?:tsx?|jsx|astro|md)$/.test(file))
        files.push(dir + '/' + file)
    }
  }
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    const next = source
      .replace(/((?:from |import |import\()['"])([^'"]+)/g, (match, prefix, path) =>
        path === previous || path.startsWith(previous + '/')
          ? prefix + pkg + path.slice(previous.length)
          : match,
      )
      .replaceAll('npm install ' + previous, 'npm install ' + pkg)
      .replaceAll('npm install -D ' + previous, 'npm install -D ' + pkg)
      .replaceAll('npm/v/' + previous + '?', 'npm/v/' + pkg + '?')
      .replaceAll('npmjs.com/package/' + previous + ')', 'npmjs.com/package/' + pkg + ')')
      .replaceAll('`' + previous + '`', '`' + pkg + '`')
      .replaceAll('`' + previous + '/', '`' + pkg + '/')
    if (source !== next) writeFileSync(file, next)
  }
  console.log('Package name changed. Run pnpm install to refresh workspace links.')
}
