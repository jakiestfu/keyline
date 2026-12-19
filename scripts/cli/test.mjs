import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
const pages = process.argv[3] === '--pages'
if (!pages) await import('../../packages/core/dist/meshes.js')
const { renderSvg } = pages
  ? await import('../../apps/site/dist/downloads/core-3d.js')
  : await import('../../packages/core/dist/index.js')

const dir = mkdtempSync(join(tmpdir(), 'controls-cli-'))
const inputPath = join(dir, 'manette 🎮.json')
const outputPath = join(dir, 'résultat 出力.svg')
const example = readFileSync('scripts/cli/example.json', 'utf8')
const { controls, options } = JSON.parse(example)
const { command } = JSON.parse(readFileSync('project.json'))
const { version } = JSON.parse(readFileSync('packages/core/package.json', 'utf8'))
try {
  const exe = resolve(process.argv[2])
  function invoke(args, input = '', success = true) {
    // No workspace, dependencies, Node, Bun or shell on the lookup path.
    const result = spawnSync(exe, args, {
      cwd: dir,
      env: { PATH: '', SystemRoot: process.env.SystemRoot },
      input,
      encoding: 'utf8',
      timeout: 15000,
    })
    assert.ifError(result.error)
    if (success) {
      assert.equal(result.status, 0, result.stderr)
      assert.equal(result.stderr, '')
    } else {
      assert([1, 2].includes(result.status))
      assert.equal(result.stdout, '')
      assert(result.stderr)
    }
    return result.stdout
  }
  assert(invoke(['--version']).startsWith(command + ' ' + version + ' '))
  assert.match(invoke(['--help']), /Usage/)
  assert.match(invoke(['--licenses']), /Larf/)
  const bindings = [{ key: 'e', label: 'Équip 🎮 <test> & "jump"' }]
  assert.equal(invoke([], JSON.stringify(bindings)), renderSvg(bindings))
  writeFileSync(inputPath, '\uFEFF' + example)
  assert.equal(invoke([inputPath, '-o', outputPath]), '')
  const expected = renderSvg(controls, options)
  assert.match(expected, /<radialGradient/)
  assert.doesNotMatch(expected, /data-yaw/)
  const posed = { ...options, controller: 'switch', rotation: { yaw: 32, pitch: 22 } }
  assert.equal(invoke([], JSON.stringify({ controls, options: posed })), renderSvg(controls, posed))
  assert.equal(readFileSync(outputPath, 'utf8'), expected)
  assert.equal(invoke(['-', '--output', '-'], example), expected)
  for (const invalid of ['{', '{}', '[]', 'null', '{"controls":[42]}', '[{"key":"e"}]', '[]\0[]']) {
    invoke(['-o', outputPath], invalid, false)
    assert.equal(readFileSync(outputPath, 'utf8'), expected)
  }
  for (const args of [['--unknown'], ['-o'], ['missing.json'], ['-', '-'], ['-o', dir]])
    invoke(args, example, false)
  console.log('CLI checks passed', exe, statSync(exe).size, 'bytes')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
