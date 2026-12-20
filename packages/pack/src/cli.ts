#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import { buildPack } from './node.js'

const [file, out] = process.argv.slice(2)
if (!file || !out) {
  console.error('Usage: keyline-pack <pack.json> <output directory>')
  process.exitCode = 1
} else {
  const config = JSON.parse(await readFile(file, 'utf8'))
  console.log('Built ' + (await buildPack(config, out)))
}
