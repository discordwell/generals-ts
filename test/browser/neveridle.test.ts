// Firefox clears all memory of a worker five seconds after the worker had nothing to do for the first time, and after each call in which it waits, and the game stands meanwhile. src/browser/page/neveridle.ts and src/browser/waits.ts keep that away as
// long as a game can be seen.

import { deepEqual } from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import type { Page } from 'playwright'
import { ALONE } from '../../tools/relay/server.ts'
import { startOrSkip } from './start.ts'

const { firefox } = await import('playwright')
const source = (name: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/browser/${name}`, import.meta.url)))
const DATA = Uint8Array.from({ length: 2_500_000 }, (_, i) => i * 7 + (i >> 9))

/** A page with this worker, which answers each message with one. */
async function open(context: TestContext, script: string): Promise<Page | null> {
  const folder = mkdtempSync(join(tmpdir(), 'neveridle-'))
  const browser = await startOrSkip(context, 'firefox', () => firefox.launchPersistentContext(folder))
  if (!browser) return null
  const built = async (contents: string): Promise<string> => (await build({ stdin: { contents, resolveDir: '.', loader: 'ts' }, bundle: true, write: false, format: 'esm' })).outputFiles[0]!.text
  const scripts = new Map([['/worker.js', await built(script)], ['/waits.js', await built(`import ${source('page/waitsworker.ts')}`)]])
  const server = createServer(({ url = '' }, response) => {
    const isScript = scripts.has(url)
    response.writeHead(200, { ...ALONE, 'content-type': isScript ? 'text/javascript' : url === '/data' ? 'application/octet-stream' : 'text/html' }).end(isScript ? scripts.get(url) : url === '/data' ? DATA : '<!doctype html>')
  }).listen(0, '127.0.0.1')
  await new Promise(done => server.once('listening', done))
  context.after(async () => {
    await browser.close()
    server.close()
    rmSync(folder, { recursive: true, force: true })
  })
  const page = await browser.newPage()
  await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`)
  await page.evaluate(() => {
    const worker = new Worker('worker.js', { type: 'module' })
    Object.assign(window, { say: (words: unknown) => new Promise((done, failed) => {
      worker.onmessage = ({ data }) => done(data)
      worker.onerror = ({ message }) => failed(new Error(message))
      worker.postMessage(words)
    }) })
  })
  return page
}
const say = <T>(page: Page, words: unknown): Promise<T> => page.evaluate(words => (window as unknown as { say(words: unknown): Promise<T> }).say(words), words)

test('in Firefox nothing of the worker is cleared while a game is played, also when it reads and writes, and everything once it is over', async context => {
  // What nobody holds any more is there until the collector comes, and no clock has to say so.
  const page = await open(context, `
    import { neverIdle } from ${source('page/neveridle.ts')}
    import { letWait, openNow, playsNow, waitsForReads } from ${source('waits.ts')}
    let isPlayed = false, lost = [], file = null
    letWait(new URL('waits.js', self.location.href))
    neverIdle(() => isPlayed, playsNow)
    setInterval(() => {
      if (!isPlayed) return
      waitsForReads()?.read(new Blob(['something']))
      file?.write(new Uint8Array(100), { at: 0 })
    }, 300)
    setTimeout(async () => { file = await openNow(await (await navigator.storage.getDirectory()).getFileHandle('game', { create: true })) }, 2000)
    onmessage = ({ data }) => {
      const isThere = lost.some(one => one.deref() !== undefined)
      isPlayed = data
      lost = Array.from({ length: 100 }, () => new WeakRef({}))
      postMessage(isThere)
    }`)
  if (!page) return
  const pause = (seconds: number): Promise<void> => new Promise(done => setTimeout(done, seconds * 1000)), seen: boolean[] = []
  await say(page, true)
  await pause(9) // It looks each second whether a game can be seen, and once more the collector comes that was on its way.
  for (const isPlayed of [true, false, false]) {
    await say(page, isPlayed)
    await pause(13)
    seen.push(await say<boolean>(page, isPlayed))
  }
  deepEqual(seen, [true, false, false])
})

test('what the worker beside the engine reads and writes for it is what the engine would have read and written', async context => {
  const page = await open(context, `
    import { letWait, openNow, playsNow, waitsForReads } from ${source('waits.ts')}
    letWait(new URL('waits.js', self.location.href))
    playsNow(true)
    const same = (a, b) => a.length === b.length && a.every((byte, i) => byte === b[i])
    onmessage = async () => {
      while (!waitsForReads()) await new Promise(done => setTimeout(done, 20))
      const data = new Uint8Array(await (await fetch('data')).arrayBuffer()), waits = waitsForReads(), said = []
      said.push(same(waits.read(new Blob([data])), data), waits.read(new Blob([])).length)
      const found = waits.get(new URL('data', self.location.href).href), nobody = waits.get('http://127.0.0.1:1/')
      said.push(found.status, same(found.bytes, data), nobody.status)
      const folder = await navigator.storage.getDirectory(), handle = await folder.getFileHandle('game', { create: true }), file = await openNow(handle)
      said.push(await openNow(handle).catch(error => error.name))
      said.push(file.write(data, { at: 0 }), file.write(data.subarray(0, 10), { at: 100 }))
      file.truncate(2_000_000)
      file.flush()
      file.close()
      const now = new Uint8Array(await (await handle.getFile()).arrayBuffer()), wanted = data.slice(0, 2_000_000)
      wanted.set(data.subarray(0, 10), 100)
      said.push(same(now, wanted))
      postMessage(said)
    }`)
  if (!page) return
  deepEqual(await say(page, null), [true, 0, 200, true, 0, 'NoModificationAllowedError', DATA.length, 10, true])
})
