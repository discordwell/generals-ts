// Chromium looks for garbage before it says that it cannot give so much memory. Firefox and Safari gave all 16 GB that they were asked for, and where that counts as taken, as on Windows, other programs have them no more.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')

const worker = `void (async () => {
  const given = [], Own = ArrayBuffer
  globalThis.ArrayBuffer = new Proxy(Own, { construct: (_, [size]) => {
    const made = new Own(size)
    given.push(size)
    return made
  } })
  const { collectNow } = await import('GARBAGE')
  const left = (() => new WeakRef({ big: new Array(1000).fill(0) }))()
  await new Promise(resolve => setTimeout(resolve, 10))
  collectNow()
  await new Promise(resolve => setTimeout(resolve, 10))
  postMessage({ most: Math.max(0, ...given), isGone: left.deref() === undefined })
})()`

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`what ${name} is asked for so that it looks for garbage`, { timeout: 60_000 }, async context => {
    const contents = worker.replace('GARBAGE', fileURLToPath(new URL('../../src/browser/garbage.ts', import.meta.url)))
    const { outputFiles } = await build({ stdin: { contents, resolveDir: '/' }, bundle: true, format: 'iife', target: 'es2023', write: false }), browser = await startOrSkip(context, name, () => playwright[name].launch())
    try {
      if (!browser) return
      const { most, isGone } = await (await browser.newPage()).evaluate(script => new Promise<{ most: number; isGone: boolean }>(resolve => {
        new Worker(URL.createObjectURL(new Blob([script]))).onmessage = ({ data }) => resolve(data as { most: number; isGone: boolean })
      }), outputFiles[0]!.text)
      deepEqual([most <= 200 << 20, isGone || name !== 'chromium'], [true, true])
    } finally {
      await browser?.close()
    }
  })
}
