// A page whose address has died is loaded anew from another one: a second relay, or the relay's own address where the page has come by a name. tools/relay/keeper.js.

import { deepEqual, equal } from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { type AddressInfo, connect, createServer, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { type Addresses, Page, relayServer, type ServerOptions } from '../../tools/relay/server.ts'
import { startOrSkip } from './start.ts'

const playwright = await import('playwright')

/** The worker is asked for only when the first relay is dead, and so is what it reads. */
const FILES = {
  'index.html': '<!doctype html><meta charset="utf-8"><title>page</title><script type="module" src="page-AAAAAAAA.js"></script>',
  'page-AAAAAAAA.js': `
    window.ask = (name, second) => new Promise(resolve => {
      const worker = new Worker(new URL(name, document.baseURI), { type: 'module' })
      worker.onmessage = ({ data }) => resolve(data)
      worker.onerror = () => resolve('no worker')
      worker.postMessage(second)
    })
    document.title = 'loaded'`,
  'worker-BBBBBBBB.js': `
    onmessage = async ({ data }) => {
      const map = await (await fetch(new URL('map-CCCCCCCC.map', location.href))).text()
      const line = new WebSocket(data)
      line.onopen = () => postMessage([map, 'a line'])
      line.onerror = () => postMessage([map, 'no line'])
    }`,
  'map-CCCCCCCC.map': 'a map',
}

async function start(context: TestContext, options: Partial<ServerOptions>, addresses: Addresses = {}, port = 0): Promise<{ port: number; kill(): void }> {
  const dist = mkdtempSync(join(tmpdir(), 'dist-')), lines = new Set<Socket>()
  for (const [name, content] of Object.entries(FILES)) writeFileSync(join(dist, name), content)
  const { server } = relayServer(new Page(dist, 'go', '', '', addresses), { sign: 'go', isProxied: false, hasList: false, ...options })
  context.after(() => rmSync(dist, { recursive: true }))
  server.on('connection', line => lines.add(line))
  await new Promise<void>(resolve => server.listen(port, resolve))
  const kill = (): void => {
    server.close()
    for (const line of lines) line.destroy()
  }
  context.after(kill)
  return { port: (server.address() as AddressInfo).port, kill }
}

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`${name}: with its relay dead the page is loaded anew at its old address, and has from the second one what it lacks`, async context => {
    const browser = await startOrSkip(context, name, () => playwright[name].launch())
    if (!browser) return
    context.after(() => browser.close())
    // Each has to know the other before it starts.
    const free = await start(context, {})
    free.kill()
    const second = await start(context, { pages: [`http://localhost:${free.port}`] }), first = await start(context, {}, { second: `http://127.0.0.1:${second.port}` }, free.port)
    const page = await browser.newPage(), address = `http://localhost:${first.port}/gocode?engine=rust#generals`
    await page.goto(address)
    await page.evaluate(async () => {
      localStorage.setItem('seat', 'mine')
      await navigator.serviceWorker.ready
      while (!navigator.serviceWorker.controller) await new Promise(done => setTimeout(done, 20))
    })
    first.kill()
    await page.reload()
    await page.waitForFunction(() => document.title === 'loaded')
    deepEqual(await page.evaluate(() => [location.href, localStorage.getItem('seat'), crossOriginIsolated]), [address, 'mine', true])
    deepEqual(await page.evaluate(second => (window as unknown as { ask(name: string, second: string): Promise<unknown> }).ask('worker-BBBBBBBB.js', second), `ws://127.0.0.1:${second.port}/go/line`), ['a map', 'a line'])
    // Without a second one the page is as ever, and nothing of this stays behind.
    await start(context, {}, {}, free.port)
    await page.goto(address)
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistrations()).length === 0 && !(await caches.has('start page')))
    // A page of anybody else gets nothing there that it may read.
    const other = await browser.newPage()
    await other.route('http://other.test/', route => route.fulfill({ contentType: 'text/html', body: '' }))
    await other.goto('http://other.test/')
    equal(await other.evaluate(address => fetch(address).then(() => 'read', () => 'nothing'), `http://127.0.0.1:${second.port}/go/map-CCCCCCCC.map`), 'nothing')
  })

  test(`${name}: a page that has come by a name has its lines at the relay's own address, and is loaded anew when the server of the name is dead`, async context => {
    const browser = await startOrSkip(context, name, () => playwright[name].launch())
    if (!browser) return
    context.after(() => browser.close())
    const lines = new Set<Socket>(), leads = createServer(line => {
      const on = connect(free.port, '127.0.0.1')
      for (const each of [line, on]) lines.add(each.on('error', () => {}))
      line.pipe(on).pipe(line)
    })
    await new Promise<void>(resolve => leads.listen(0, '127.0.0.1', resolve))
    context.after(() => leads.close())
    const free = await start(context, {}), known = `http://localhost:${(leads.address() as AddressInfo).port}`, own = `http://127.0.0.1:${free.port}`
    free.kill()
    await start(context, { pages: [known] }, { own, name: known }, free.port)
    const page = await browser.newPage(), address = `${known}/gocode`, line = `${own.replace('http', 'ws')}/go/line`
    await page.goto(address)
    deepEqual(await page.evaluate(() => [...document.querySelectorAll('meta[content^=http]')].map(meta => [meta.getAttribute('name'), meta.getAttribute('content')])), [['own', own], ['name', known]])
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready
      while (!navigator.serviceWorker.controller) await new Promise(done => setTimeout(done, 20))
    })
    leads.close()
    for (const line of lines) line.destroy()
    await page.reload()
    await page.waitForFunction(() => document.title === 'loaded')
    deepEqual(await page.evaluate(line => (window as unknown as { ask(name: string, line: string): Promise<unknown> }).ask('worker-BBBBBBBB.js', line), line), ['a map', 'a line'])
    // Who loads it from there has all at one address, and needs no keeper.
    await page.goto(`${own}/gocode`)
    await page.waitForFunction(() => document.title === 'loaded')
    equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
  })
}
