import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs'
import { resolve } from 'node:path'

export const cache = 'artifacts/cli/build'
export const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' })
export const read = (file) => readFileSync(file, 'utf8')

function extract(url, sha, dest) {
  const archive = cache + '/' + url.split('/').at(-1)
  const source = existsSync(archive) ? archive : archive + '.part'
  if (source !== archive) run('curl', ['-fLsS', '--retry', '2', url, '-o', source])
  if (createHash('sha256').update(readFileSync(source)).digest('hex') !== sha)
    throw Error('Source checksum mismatch in ' + source)
  if (source !== archive) renameSync(source, archive)
  run('tar', ['-xf', archive, '-C', dest])
}

export const date = '2026-06-04'
export function sources(work) {
  extract(
    'https://bellard.org/quickjs/quickjs-' + date + '.tar.xz',
    'b376e839b322978313d929fd20663b11ba58b75df5a46c126dd19ea2fa70ad2a',
    work,
  )
  extract(
    'https://zlib.net/fossils/zlib-1.3.1.tar.gz',
    '9a93b2b7dfdac77ceba5a558a580e74667dd6fede4585b91eefb60f03b72df23',
    work,
  )
  return { js: work + '/quickjs-' + date, puff: work + '/zlib-1.3.1/contrib/puff' }
}

// Host toolchain checksums from https://ziglang.org/download/index.json
const checksums = {
  'x86_64-macos': '375b6909fc1495d16fc2c7db9538f707456bfc3373b14ee83fdd3e22b3d43f7f',
  'aarch64-macos': '3cc2bab367e185cdfb27501c4b30b1b0653c28d9f73df8dc91488e66ece5fa6b',
  'aarch64-linux': '958ed7d1e00d0ea76590d27666efbf7a932281b3d7ba0c6b01b0ff26498f667f',
  'x86_64-linux': '02aa270f183da276e5b5920b1dac44a63f1a49e55050ebde3aecc9eb82f93239',
  'aarch64-windows': 'b926465f8872bf983422257cd9ec248bb2b270996fbe8d57872cca13b56fc370',
  'x86_64-windows': '3a0ed1e8799a2f8ce2a6e6290a9ff22e6906f8227865911fb7ddedc3cc14cb0c',
}
export const cpu = { x64: 'x86_64', arm64: 'aarch64' }
export function zigToolchain() {
  const os = { darwin: 'macos', win32: 'windows', linux: 'linux' }[process.platform]
  const host = cpu[process.arch] + '-' + os
  if (!checksums[host]) throw Error('Unsupported build host ' + host)
  const base = 'zig-' + host + '-0.15.2'
  const root = resolve(cache, base)
  const zig = root + (os === 'windows' ? '/zig.exe' : '/zig')
  mkdirSync(cache, { recursive: true })
  if (!existsSync(zig)) {
    const suffix = os === 'windows' ? '.zip' : '.tar.xz'
    extract('https://ziglang.org/download/0.15.2/' + base + suffix, checksums[host], cache)
  }
  process.env.ZIG_LOCAL_CACHE_DIR = resolve(cache, 'zig-local')
  process.env.ZIG_GLOBAL_CACHE_DIR = resolve(cache, 'zig-global')
  return { zig, root }
}
