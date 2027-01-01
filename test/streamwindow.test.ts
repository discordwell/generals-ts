// The window of a stream runs in the browser of a streaming program, which may be years older than that of a player: OBS has Chromium 103 from version 28 to 30.

import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'

/** What came after Chromium 103. esbuild writes new syntax in the old way, but it leaves functions as they are. */
const NEWER = /\.(?:toSorted|toReversed|toSpliced|groupBy|withResolvers|isWellFormed|toWellFormed|fromAsync|union|intersection|difference|isSubsetOf)\(|\.with\(|\.(?:values|keys|entries)\(\)\.(?:map|filter|toArray|some|every|find|reduce)\(/g

test('the window of a stream asks for nothing that a browser of 2022 does not have', async () => {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('../src/browser/stream/main.ts', import.meta.url))], bundle: true, write: false, format: 'esm', target: 'chrome103' })
  assert.deepEqual(outputFiles[0]!.text.match(NEWER) ?? [], [])
})
