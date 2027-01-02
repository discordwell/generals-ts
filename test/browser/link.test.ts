// The link of a room (src/browser/page/room.ts) in the page of somebody who films his screen: it stands nowhere, and is there all the same.

import { deepEqual } from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { startOrSkip } from './start.ts'

const { chromium } = await import('playwright')
const room = fileURLToPath(new URL('../../src/browser/page/room.ts', import.meta.url))

test('a hidden link is still the one of the room when the battle of "Are you ready?" is over', async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  context.after(() => browser.close())
  const { outputFiles } = await build({ stdin: { contents: `export * from ${JSON.stringify(room)}`, resolveDir: '.' }, bundle: true, write: false, format: 'iife', globalName: 'Room', target: 'esnext', define: { RELAY: 'true', 'import.meta.url': '"http://room.test/page.js"' } })
  const page = await browser.newPage()
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<canvas></canvas>' }))
  await page.goto('http://room.test/goabcde#ready')
  await page.addScriptTag({ content: outputFiles[0]!.text })
  deepEqual(await page.evaluate(async () => {
    const { codeOfLink, hideLink, holdLink, linkForOthers, watchRoom } = (window as unknown as { Room: typeof import('../../src/browser/page/room.ts') }).Room, canvas = document.querySelector('canvas')!, corner = document.createElement('div')
    corner.append(document.createElement('div'))
    localStorage.setItem('hide link', 'yes')
    hideLink()
    const before = location.pathname, putBack = holdLink()
    const rules = { now: null, canChange: false, choose() {}, redraw() {}, onChange() {} }, more = { plate: document.createElement('div'), say() {}, open() {} }
    watchRoom({ send() {}, on() {} }, canvas, corner, more, rules, false, () => {}).end(false)
    putBack()
    return [before, location.pathname, codeOfLink(), await linkForOthers()]
  }), ['/', '/', 'goabcde', 'http://room.test/goabcde#ready'])
})
