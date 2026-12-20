import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const { command, homepage } = JSON.parse(readFileSync('project.json'))
const site = 'apps/site/dist'
const cli = 'artifacts/cli'
const target = site + '/cli'
const sums = readFileSync(cli + '/SHA256SUMS', 'utf8')
const choices = []
mkdirSync(target, { recursive: true })
for (const os of ['darwin', 'linux', 'win32']) {
  for (const arch of ['arm64', 'x64']) {
    const suffix = os === 'win32' ? 'quickjs.zip' : os === 'darwin' ? 'jsc.tar.gz' : 'quickjs.tar.gz'
    const file = [command, os, arch, suffix].join('-')
    const bytes = readFileSync(cli + '/' + file)
    const digest = createHash('sha256').update(bytes).digest('hex')
    if (!sums.split('\n').includes(digest + '  ' + file))
      throw Error('Missing or stale checksum for ' + file)
    choices.push(os + '-' + arch + ') archive=' + file + '; digest=' + digest + ' ;;')
    writeFileSync(target + '/' + file, bytes)
  }
}
const installer = readFileSync('scripts/cli/install.sh', 'utf8')
  .replace('__COMMAND__', command)
  .replace('__BASE__', homepage + 'cli')
  .replace('# __ARCHIVES__', choices.join('\n    '))
for (const operation of ['install', 'uninstall']) {
  writeFileSync(site + '/' + operation + '.sh', installer.replace('__OPERATION__', operation), {
    mode: 0o755,
  })
}
writeFileSync(target + '/SHA256SUMS', sums)
writeFileSync(target + '/example.json', readFileSync('scripts/cli/example.json'))
writeFileSync(site + '/.nojekyll', '')
