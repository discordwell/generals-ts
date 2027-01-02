// What a page fetches: the engine in TypeScript lies in one script, that of its own worker, and in no other.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'
import { ENTRIES, RUST_ENTRIES } from '../tools/page.ts'

test('only the worker with the client has the engine in TypeScript in its script, and neither the page nor those who draw, paint or calculate', async () => {
  const { worker, ...others } = ENTRIES
  const { metafile } = await build({ entryPoints: { ...others, ...RUST_ENTRIES }, bundle: true, format: 'esm', write: false, outdir: 'nowhere', metafile: true, loader: { '.woff2': 'file' }, logLevel: 'silent' })
  for (const [name, { inputs, entryPoint }] of Object.entries(metafile.outputs)) if (entryPoint) assert.ok(!Object.keys(inputs).some(path => path.endsWith('src/engine/all.ts')), `${name} has the whole engine in it: one of its files asks for src/engine/all.ts, or for a file that does`)
})
