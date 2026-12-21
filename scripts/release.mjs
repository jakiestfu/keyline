import { appendFileSync } from 'node:fs'
import semver from 'semver'
import manifest from '../package.json' with { type: 'json' }

export async function releaseTag({ name, version }, request = fetch) {
  if (semver.valid(version) !== version) throw Error('Invalid package version')
  const response = await request('https://registry.npmjs.org/' + encodeURIComponent(name), {
    signal: AbortSignal.timeout(15000),
  })
  // The maintainer publishes the first version and then connects npm to Actions.
  if (response.status === 404) return null
  if (!response.ok) throw Error('Registry lookup failed with HTTP ' + response.status)
  const metadata = await response.json()
  const latest = metadata['dist-tags']?.latest
  if (metadata.name !== name || !metadata.versions || !semver.valid(latest))
    throw Error('Unexpected npm metadata for ' + name)
  // A newly staged package is public before its first real version is approved.
  if (latest === '0.0.0-stage') return null
  if (Object.hasOwn(metadata.versions, version) || semver.lte(version, latest)) return null
  if (!semver.prerelease(version)) return 'latest'
  const next = metadata['dist-tags'].next
  return next && semver.lte(version, next) ? null : 'next'
}

if (import.meta.main) {
  const tag = await releaseTag(manifest)
  console.log(manifest.name + '@' + manifest.version, tag ? 'Publish to ' + tag : 'No release pending')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'tag=' + (tag ?? '') + '\n')
}
