// What the browser keeps of the game's files, whatever happens to the tab: src/browser/stored.ts and storage.ts in a real browser.

import { deepEqual, match } from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')

const REPLAY = 'C:\\Documents\\Data\\Replays\\last.rep'
const SAVE = 'C:\\Documents\\Data\\Save\\1.sav'

/** A tab of the game without the game. A file is a letter and how often it stands there. */
const worker = `
  import { KeptFiles } from ${JSON.stringify(fileURLToPath(new URL('../../src/browser/stored.ts', import.meta.url)))}
  const kept = new KeptFiles()
  const lost = []
  kept.onLost = (name, content, reason) => lost.push(reason.name)
  const bytes = (letter, count) => new Uint8Array(count).fill(letter.charCodeAt(0))
  const does = {
    open: () => kept.open(),
    set: async (name, letter, count) => { kept.set(name, bytes(letter, count)); await kept.settled(); return lost.splice(0) },
    grow: (name, letter, count) => kept.grow(name, bytes(letter, count), 0),
    running: async () => { let size = 0; for await (const file of kept.storage.running.values()) size += (await file.getFile()).size; return size },
    delete: async name => { kept.delete(name); await kept.settled() },
    look: name => { const content = kept.get(name); return content === undefined ? null : String.fromCharCode(content[0]) + content.length },
  }
  onmessage = async ({ data: [does_, ...more] }) => postMessage((await does[does_](...more)) ?? null)`

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`what is kept in ${name}`, { timeout: 180_000 }, async context => {
    const { outputFiles } = await build({ stdin: { contents: worker, resolveDir: '/' }, bundle: true, format: 'esm', target: 'es2023', write: false })
    const server = createServer((request, response) =>
      void (request.url === '/' ? response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>Files</title>') : response.writeHead(200, { 'content-type': 'text/javascript' }).end(outputFiles[0]!.contents)))
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    // Playwright's WebKit keeps nothing in a window without a folder of its own.
    const folder = mkdtempSync(join(tmpdir(), 'stored-'))
    const browser = await startOrSkip(context, name, () => playwright[name].launchPersistentContext(folder))
    try {
      if (!browser) return
      const page = await browser.newPage()
      const address = `http://localhost:${(server.address() as AddressInfo).port}/`
      await page.goto(address)
      const tabs = await page.evaluateHandle(() => new Map<string, Worker>())
      const ask = (tab: string, ...what: (string | number)[]): Promise<unknown> =>
        page.evaluate(([tabs, tab, what]) => new Promise(resolve => {
          const worker = tabs.get(tab) ?? new Worker('worker.js', { type: 'module' })
          tabs.set(tab, worker)
          worker.onmessage = ({ data }) => resolve(data)
          worker.postMessage(what)
        }), [tabs, tab, what] as const)
      const crash = (tab: string): Promise<void> => page.evaluate(([tabs, tab]) => tabs.get(tab)!.terminate(), [tabs, tab] as const)
      /** What comes from elsewhere takes its time, on a busy machine a lot of it. */
      const becomes = async (now: () => Promise<unknown>, expected: unknown): Promise<void> => {
        for (let i = 0; i < 200 && (await now()) !== expected; i++) await page.waitForTimeout(100)
        deepEqual(await now(), expected)
      }

      await context.test('a recording is there up to its last second when the tab goes in the middle of a game', async () => {
        await ask('a', 'open')
        await ask('a', 'set', REPLAY, 'o', 10)
        await ask('a', 'set', REPLAY, 'n', 0) // The engine opens it anew.
        await ask('a', 'grow', REPLAY, 'n', 20)
        await becomes(async () => {
          await ask('a', 'grow', REPLAY, 'n', 30)
          return ask('a', 'running')
        }, 30)
        await ask('b', 'open')
        deepEqual(await ask('b', 'look', REPLAY), 'o10') // The one before, while the other tab still plays.
        await crash('a')
        await becomes(() => page.evaluate(async () => (await navigator.locks.query()).held!.length), 1) // that of b
        await ask('c', 'open')
        deepEqual(await ask('c', 'look', REPLAY), 'n30')
      })

      await context.test('a tab sees what another one saves and deletes', async () => {
        await ask('b', 'set', SAVE, 's', 1000)
        await becomes(() => ask('c', 'look', SAVE), 's1000')
        await ask('c', 'delete', SAVE)
        await becomes(() => ask('b', 'look', SAVE), null)
      })

      await context.test('a map is kept whatever the alphabet of its name', async () => {
        const map = `C:\\Documents\\Command and Conquer Generals Zero Hour Data\\Maps\\${'Песчаная буря'}\\${'Песчаная буря'}.map`
        deepEqual(await ask('b', 'set', map, 'm', 100), [])
        await ask('e', 'open')
        deepEqual(await ask('e', 'look', map), 'm100')
      })

      await context.test('a saved game for which there is no room leaves the one before', { skip: name !== 'chromium' && 'only chromium can be told how much room there is' }, async () => {
        await ask('b', 'set', SAVE, 's', 1000)
        const session = await page.context().newCDPSession(page)
        await session.send('Storage.overrideQuotaForOrigin', { origin: address.slice(0, -1), quotaSize: 100_000 })
        match(String(await ask('b', 'set', SAVE, 't', 1_000_000)), /^QuotaExceededError$/)
        deepEqual(await ask('b', 'look', SAVE), 't1000000') // As long as the tab is there.
        await session.send('Storage.overrideQuotaForOrigin', { origin: address.slice(0, -1) })
        await ask('d', 'open')
        deepEqual(await ask('d', 'look', SAVE), 's1000')
      })
    } finally {
      await browser?.close()
      server.close()
      rmSync(folder, { recursive: true, force: true, maxRetries: 10 }) // Windows lets go of its files a little later.
    }
  })
}
