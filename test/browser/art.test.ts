// The enlarged pictures come from another machine than the page: src/browser/page/art.ts and artpoints.ts in real browsers, with a server that says who asked and how.

import { deepEqual, equal, ok } from 'node:assert/strict'
import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { INDEX, Large, nameOf, pathOf, writeIndex, writePack } from '../../src/browser/artform.ts'
import { checksum } from '../../src/browser/checksum.ts'
import { startOrSkip } from './start.ts'

const { build } = await import('esbuild')
const playwright = await import('playwright')
const source = (name: string): string => JSON.stringify(fileURLToPath(new URL(`../../src/browser/${name}`, import.meta.url)))

/** An invented picture of 32 by 16 points, from (208, 32, 16) above to (32, 64, 200) below, and a circle through which one cannot see. */
const COLOUR = 'AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAALAAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0ABoAAAAAMYXYxQ4EgAgAAAAAUaXNwZQAAAAAAAAAgAAAAEAAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAADRtZGF0EgAKCDgQ/+ygIaDSMh4WQAAAQAACpGxUos9UEcYQRjlTQG9DkiEfgDcyuUg='
const COVER = 'AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAAaQAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0ABoAAAAAMYXYxQ4EADAAAAAAUaXNwZQAAAAAAAAAgAAAAEAAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAAHFtZGF0EgAKCRgQ/+yQENBoQDJaFkAEEAAEBO0zbGxCpijMcuNyHtJJ60S3jVZdLcSe8yfPI9HhoYXi6YlezW8g/LRtihTjFNDmV2AhovWn/DPKcmUQNhvqotP7Cabl8kheogZOiWGwAdIUeiGA'

/** What stands between the art worker and the card, without the card. */
const asker = `
  import { linkTo } from ${source('link.ts')}
  import { pointsOf } from ${source('artpoints.ts')}
  let ask
  onmessage = async ({ data: { open, sum, large } }) => {
    if (open) {
      const { port1, port2 } = new MessageChannel(), worker = linkTo(new Worker('/art.js', { type: 'module' })), link = linkTo(port1), waiting = new Map()
      worker.send('open', open)
      worker.send('port', port2, [port2])
      link.on('picture', ({ id, picture }) => waiting.get(id)(picture))
      port1.start()
      ask = (sum, large) => new Promise(resolve => { waiting.set(waiting.size, resolve); link.send('ask', { id: waiting.size - 1, sum, large }) })
      return postMessage(null)
    }
    try {
      const picture = await ask(sum, large)
      postMessage(picture && { width: picture.width, height: picture.height, points: [...await pointsOf(picture)] })
    } catch (error) { postMessage(String(error)) }
  }`

const listen = async (answer: RequestListener): Promise<{ server: Server; address: string }> => {
  const server = createServer(answer)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  return { server, address: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` }
}

for (const name of ['chromium', 'firefox', 'webkit'] as const) {
  test(`pictures from the net in ${name}`, { timeout: 180_000 }, async context => {
    const bundled = async (contents: string): Promise<string> => (await build({ stdin: { contents, resolveDir: '/' }, bundle: true, format: 'esm', target: 'es2023', write: false })).outputFiles[0]!.text
    const scripts = { '/asker.js': await bundled(asker), '/art.js': await bundled(`import ${source('page/art.ts')}`) }
    const picture = { sum: [1, 2] as const, width: 32, height: 16, colour: new Uint8Array(Buffer.from(COLOUR, 'base64')), cover: new Uint8Array(Buffer.from(COVER, 'base64')) }
    const [pack, late] = [writePack([picture]), writePack([{ ...picture, sum: [3, 4] }])], packs = [pack, late].map(content => ({ sum: checksum(content), bytes: content.length }))
    const files = new Map([[`/${INDEX}`, writeIndex(packs, [{ sum: [1, 2], packs: [0, null] }, { sum: [3, 4], packs: [1, null] }])], [`/${pathOf(nameOf(packs[0]!.sum))}`, pack]])
    const heard: IncomingHttpHeaders[] = []
    let isOpen = true
    const art = await listen((request, response) => {
      heard.push(request.headers)
      const file = files.get(request.url!)
      if (!isOpen) return void response.destroy()
      response.writeHead(file ? 200 : 206, { 'access-control-allow-origin': '*' })
      if (file) response.end(file)
      else response.write(late.subarray(0, 100)) // And nothing more
    })
    const nobody = art.address.replace(/\d+\/$/, '1/')
    // As the page is handed out: isolated from all others, and with leave for these addresses alone.
    const alone = { 'content-security-policy': `default-src 'none'; script-src 'self'; worker-src 'self' data:; connect-src 'self' ${art.address.slice(0, -1)} ${nobody.slice(0, -1)}`, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' }
    const page = await listen((request, response) => {
      const script = scripts[request.url as keyof typeof scripts]
      response.writeHead(200, { 'content-type': script ? 'text/javascript' : 'text/html', 'set-cookie': 'whose=mine; path=/', ...alone }).end(script ?? '<!doctype html><title>Pictures</title>')
    })
    const browser = await startOrSkip(context, name, () => playwright[name].launch())
    try {
      if (!browser) return
      const tab = await browser.newPage()
      const visit = async (): Promise<(message: object) => Promise<unknown>> => {
        await tab.goto(page.address)
        const worker = await tab.evaluateHandle(() => new Worker('/asker.js', { type: 'module' }))
        const tell = (message: object): Promise<unknown> => tab.evaluate(([worker, message]) => new Promise((resolve, reject) => {
          worker!.onmessage = ({ data }) => resolve(data)
          worker!.onerror = ({ message }) => reject(new Error(message))
          worker!.postMessage(message)
        }), [worker, message] as const)
        await tell({ open: { addresses: [nobody, art.address], still: 1000 } })
        return tell
      }
      const tell = await visit()
      const { points, ...size } = await tell({ sum: [1, 2], large: Large.FULL }) as { points: number[]; width: number; height: number }
      deepEqual(size, { width: 32, height: 16 })
      const at = (x: number, y: number): number[] => points.slice(4 * (32 * y + x), 4 * (32 * y + x) + 4)
      for (const [is, wanted] of [[at(0, 0), [208, 32, 16, 0]], [at(16, 8), [114, 49, 114, 255]], [at(31, 15), [32, 64, 200, 0]]] as const) {
        is.forEach((part, c) => ok(Math.abs(part - wanted[c]!) <= 6, `${is} and not ${wanted}`))
      }
      ok(heard.length >= 2)
      for (const { origin, referer, cookie, 'accept-language': language } of heard) deepEqual({ origin, referer, cookie, language }, { origin: 'null', referer: undefined, cookie: undefined, language: '*' })

      const begun = performance.now()
      equal(await tell({ sum: [3, 4], large: Large.FULL }), null)
      ok(performance.now() - begun < 10_000, 'nobody waits for ever')

      isOpen = false
      const again = await visit()
      equal((await again({ sum: [1, 2], large: Large.FULL }) as { width: number }).width, 32)
      equal(await again({ sum: [9, 9], large: Large.FULL }), null)
    } finally {
      await browser?.close()
      for (const { server } of [page, art]) {
        server.closeAllConnections()
        server.close()
      }
    }
  })
}
