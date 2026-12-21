import test from 'node:test'
import assert from 'node:assert/strict'
import manifest from '../package.json' with { type: 'json' }
import { releaseTag } from '../scripts/release.mjs'

const registry = {
  name: manifest.name,
  versions: { '0.1.0': {}, '0.1.2': {}, '0.2.0-beta.2': {} },
  'dist-tags': { latest: '0.1.0', next: '0.2.0-beta.2' },
}
const check = (version, response = Response.json(registry)) =>
  releaseTag({ name: registry.name, version }, () => response)

test('npm automation waits for bootstrap, skips existing versions and prevents rollbacks', async () => {
  assert.equal(await check('0.1.0', new Response(null, { status: 404 })), null)
  const placeholder = {
    name: manifest.name,
    versions: { '0.0.0-stage': {} },
    'dist-tags': { latest: '0.0.0-stage' },
  }
  assert.equal(await check('0.1.0', Response.json(placeholder)), null)
  for (const v of ['0.0.9', '0.1.0', '0.1.2', '0.2.0-beta.1', '0.2.0-beta.2'])
    assert.equal(await check(v), null)
  assert.equal(await check('0.1.1'), 'latest')
  assert.equal(await check('0.2.0-beta.3'), 'next')
  assert.equal(await check('0.2.0'), 'latest')
})

test('invalid versions, registry errors and malformed metadata fail the release', async () => {
  await assert.rejects(check('invalid'), /Invalid package version/)
  await assert.rejects(check('0.2.0', new Response(null, { status: 503 })), /503/)
  await assert.rejects(check('0.2.0', Response.json({})), /metadata/)
})
