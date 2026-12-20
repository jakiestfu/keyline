import { build } from 'esbuild'
import { zipSync } from 'fflate'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { deflateRawSync, deflateSync } from 'node:zlib'
import { cache, cpu, date, read, run, sources, zigToolchain } from './toolchain.mjs'

const { version } = JSON.parse(read('packages/core/package.json'))
const { command } = JSON.parse(read('project.json'))
const dir = 'artifacts/cli'
const [requested, platform = process.platform, arch = process.arch] = process.argv.slice(2)
const platforms = { darwin: ['arm64', 'x64'], linux: ['x64', 'arm64'], win32: ['x64', 'arm64'] }
const targets =
  requested === 'all'
    ? Object.entries(platforms)
        .filter(([os]) => os !== 'darwin' || process.platform === 'darwin')
        .flatMap(([os, archs]) => archs.map((arch) => [os, arch]))
    : [[platform, arch]]
const { outputFiles } = await build({
  entryPoints: ['scripts/cli/render.ts'],
  format: 'iife',
  globalName: 'cli',
  target: 'es2022',
  bundle: true,
  write: false,
  minify: true,
  legalComments: 'none',
})
const js = Buffer.from(outputFiles[0].text + '\ncli.render;')

function compile(platform, arch) {
  const mac = platform === 'darwin'
  const windows = platform === 'win32'
  if (!Object.hasOwn(platforms, platform) || !platforms[platform].includes(arch))
    throw Error('Supported targets are darwin x64/arm64, linux x64/arm64 and win32 x64/arm64')
  if (mac && process.platform !== 'darwin') throw Error('macOS builds require the Apple SDK on macOS')
  const engine = !requested || requested === 'all' ? (mac ? 'jsc' : 'quickjs') : requested
  if (engine !== 'quickjs' && !(mac && engine === 'jsc'))
    throw Error('Choose quickjs or jsc (macOS only)')
  const id = [platform, arch, engine].join('-')
  const work = cache + '/' + id
  const out = dir + '/' + id
  for (const folder of [work, out]) mkdirSync(folder, { recursive: true })
  const file = command + (windows ? '.exe' : '')
  const binary = out + '/' + file
  let compiler = process.env.CC ?? 'cc'
  const flags = []
  let notices = read('LICENSE') + '\n' + read('packages/core/MODEL-LICENSE.txt')
  if (mac) {
    flags.push(
      '-arch',
      arch === 'x64' ? 'x86_64' : 'arm64',
      '-mmacosx-version-min=14.0',
      '-Wl,-dead_strip',
    )
  } else {
    const { zig, root } = zigToolchain()
    compiler = zig
    flags.push('cc', '-target', cpu[arch] + (windows ? '-windows-gnu' : '-linux-musl'), '-s')
    if (windows) flags.push('-municode')
    else flags.push('-static', '-Wl,--gc-sections')
    notices +=
      '\n' +
      read(root + '/LICENSE') +
      '\n' +
      read(root + '/lib/libc/' + (windows ? 'mingw/COPYING' : 'musl/COPYRIGHT'))
  }
  flags.push('-Oz', '-std=gnu11', '-I' + work, 'scripts/cli/main.c')
  if (engine === 'quickjs') {
    const { js: src, puff } = sources(work)
    notices += '\n' + read(src + '/LICENSE') + '\n' + read(puff + '/puff.h').split('*/')[0] + '*/\n'
    flags.push(
      '-flto',
      '-DNDEBUG',
      '-ffunction-sections',
      '-fdata-sections',
      '-DUSE_QUICKJS',
      '-D_GNU_SOURCE',
      '-DCONFIG_VERSION="' + date + '"',
      '-isystem',
      src,
      '-isystem',
      puff,
      puff + '/puff.c',
    )
    for (const unit of ['quickjs', 'dtoa', 'libregexp', 'libunicode', 'cutils'])
      flags.push(src + '/' + unit + '.c')
    flags.push('-lm')
  } else flags.push('-framework', 'JavaScriptCore', '-lz')

  const compressed = (engine === 'quickjs' ? deflateRawSync : deflateSync)(js, { level: 9 })
  const header = [
    '#define COMMAND ' + JSON.stringify(command),
    '#define VERSION_TEXT ' + JSON.stringify(command + ' ' + version + ' (' + engine + ')'),
    '#define NOTICES ' + JSON.stringify(notices),
    '#define SCRIPT_SIZE ' + js.length,
    'static const unsigned char bundle[] = {',
  ]
  for (let i = 0; i < compressed.length; i += 64)
    header.push(compressed.subarray(i, i + 64).join(',') + ',')
  writeFileSync(work + '/bundle.h', header.join('\n') + '\n};\n')
  console.log('Building', id)
  run(compiler, [...flags, '-o', binary])
  if (mac) {
    run('strip', [binary])
    run('codesign', ['--force', '--sign', '-', binary])
  }
  if (platform === process.platform && arch === process.arch)
    run(process.execPath, ['scripts/cli/test.mjs', binary])
  writeFileSync(out + '/LICENSES.txt', notices)
  writeFileSync(out + '/example.json', readFileSync('scripts/cli/example.json'))
  const files = [file, 'LICENSES.txt', 'example.json']
  const archive = command + '-' + id + (windows ? '.zip' : '.tar.gz')
  const path = dir + '/' + archive
  if (windows)
    writeFileSync(
      path,
      zipSync(Object.fromEntries(files.map((file) => [file, readFileSync(out + '/' + file)])), {
        level: 9,
      }),
    )
  else {
    // Keep local account names and IDs out of release archives.
    const owner =
      process.platform === 'linux' ? ['--owner=0', '--group=0'] : ['--uid', '0', '--gid', '0']
    run('tar', ['--numeric-owner', ...owner, '-czf', path, '-C', out, ...files])
  }
  console.log(binary, statSync(binary).size, 'bytes, archive', statSync(path).size, 'bytes')
  return createHash('sha256').update(readFileSync(path)).digest('hex') + '  ' + archive
}

const sums = targets.map((target) => compile(...target))
if (requested === 'all') writeFileSync(dir + '/SHA256SUMS', sums.join('\n') + '\n')
