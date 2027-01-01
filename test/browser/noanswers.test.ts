// What our tools say of a page's memory is the page's: tools/noanswers.ts in a real browser.

import { ok } from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { chromium, type Browser } from 'playwright'
import { below, megabytesOf } from '../../tools/laptop/processes.ts'
import { keepNoAnswers } from '../../tools/noanswers.ts'
import { startOrSkip } from './start.ts'

/** A worker reads a file in pieces, as the engine's does, and keeps nothing of it. */
const worker = `
  for (let i = 0; i < 120; i++) {
    const request = new XMLHttpRequest()
    request.open('GET', '/piece?' + i, false)
    request.responseType = 'arraybuffer'
    request.send()
  }
  try { new ArrayBuffer(2 ** 34) } catch {} // Before it says no the browser looks for what nobody needs any more.
  postMessage('read')
`
const memoryOf = (browser: Browser): number => (ok(browser.isConnected()), below(process.pid).filter(({ kind }) => kind === 'renderer').reduce((sum, { id }) => sum + megabytesOf(id), 0))

test('files that a page has read and let go are not in its memory because a tool looks on', { skip: process.platform !== 'linux' && 'only Linux says what a process has' }, async context => {
  const browser = await startOrSkip(context, 'chromium', () => chromium.launch())
  if (!browser) return
  const piece = new Uint8Array(1 << 20).fill(7)
  const server = createServer(({ url }, response) => void (url!.startsWith('/piece') ? response.end(piece) : response.writeHead(200, { 'content-type': url === '/worker.js' ? 'text/javascript' : 'text/html' }).end(url === '/worker.js' ? worker : '<p>')))
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  try {
    const page = await browser.newPage()
    await keepNoAnswers(page)
    await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
    const before = memoryOf(browser)
    await page.evaluate(() => new Promise(done => void ((self as unknown as { reader: Worker }).reader = new Worker('/worker.js')).addEventListener('message', done)))
    await new Promise(done => setTimeout(done, 1000))
    const more = memoryOf(browser) - before
    ok(more < 60, `${more.toFixed(0)} MB more after 120 were read`)
  } finally {
    await browser.close()
    server.close()
  }
})
