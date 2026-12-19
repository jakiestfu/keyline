// Run after pnpm snapshots:check and a CLI build. Compare the standalone
// executable against the same inputs the Node snapshot suite used.
import { execFile } from 'node:child_process'
import { accessSync, readFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { boards, pads } from '../../packages/core/dist/index.js'
import { snapshotCases } from '../snapshot-cases.mjs'
import { resolve } from 'node:path'
const { command } = JSON.parse(readFileSync('project.json'))
const engines = process.argv.slice(2)
if (!engines.length) engines.push(process.platform === 'darwin' ? 'jsc' : 'quickjs')
const work = []
const counts = {}
for (const engine of engines) {
  const exe = resolve(
    'artifacts/cli',
    [process.platform, process.arch, engine].join('-'),
    command + (process.platform === 'win32' ? '.exe' : ''),
  )
  accessSync(exe)
  counts[engine] = { exact: 0, different: 0 }
  for (const [device, profiles] of Object.entries({ keyboard: boards, gamepad: pads }))
    for (const id of Object.keys(profiles))
      for (const sample of snapshotCases(device, id)) work.push({ engine, exe, sample })
}
function run(exe, json) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      exe,
      [],
      { env: { PATH: '', SystemRoot: process.env.SystemRoot }, maxBuffer: 4 * 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    )
    child.stdin.end(json)
  })
}
async function worker() {
  while (work.length) {
    const {
      engine,
      exe,
      sample: { file, controls, options },
    } = work.pop()
    if (work.length % 300 === 0) console.log(work.length, 'remaining')
    const expected = readFileSync('snapshots/' + file, 'utf8')
    try {
      const out = await run(exe, JSON.stringify({ controls, options }))
      if (out === expected) counts[engine].exact++
      else {
        let i = 0
        while (out[i] === expected[i]) i++
        counts[engine].different++
        console.log(
          engine,
          file,
          i,
          JSON.stringify(expected.slice(i - 15, i + 42)),
          JSON.stringify(out.slice(i - 15, i + 42)),
        )
      }
    } catch (error) {
      counts[engine].different++
      console.log(engine, file, error.message.slice(0, 200))
    }
  }
}
await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, worker))
console.table(counts)
if (Object.values(counts).some((c) => c.different)) process.exitCode = 1
