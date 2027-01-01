// Pages of a browser with nothing in them but judge/worker.ts: the engine without a screen.

import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import type { Answer, InRoom, Recording } from '../judge/worker.ts'
import { ALONE } from './relay/server.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

export type BrowserName = 'chromium' | 'firefox' | 'webkit'
/** What the worker shall do. The files come from the page. */
export type Order = (Omit<Recording, 'files' | 'recording'> & { recording: string }) | Omit<InRoom, 'files'>

export interface WorkerPage {
  /** `hear` gets the answers one after the other. */
  run(order: Order, hear: (answer: Answer) => void): Promise<void>
  close(): Promise<void>
}

/** Lets a server hand out the page and its worker. */
async function handOutPage(server: Server): Promise<void> {
  const { outputFiles } = await build({ entryPoints: [join(root, 'judge/worker.ts')], bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning' })
  // For players with the engine in Rust, after rust/x wasm web. What it says of itself in a room is the same as in Node (tools/rust/node-logic.ts).
  const program = join(root, 'build/rust/web.wasm'), rust = existsSync(program) ? readFileSync(program) : null
  server.on('request', (request, response) => {
    if (request.url === '/web.wasm' && rust) response.writeHead(200, { 'content-type': 'application/wasm' }).end(rust)
    else if (request.url === '/web.build' && rust) response.writeHead(200, { 'content-type': 'text/plain' }).end(createHash('sha256').update(rust).digest('hex').slice(0, 8).toUpperCase())
    else if (request.url?.startsWith('/worker.js')) response.writeHead(200, { ...ALONE, 'content-type': 'text/javascript' }).end(outputFiles[0]!.contents)
    else response.writeHead(200, { ...ALONE, 'content-type': 'text/html' }).end('<!doctype html><input type="file" id="folder" webkitdirectory><input type="file" id="maps" webkitdirectory><input type="file" id="recording">')
  })
}

export class WorkerPages {
  private readonly server = createServer()
  private served: Promise<string> | null = null

  private address(): Promise<string> {
    return this.served ??= (async () => {
      await handOutPage(this.server)
      await new Promise<void>(done => this.server.listen(0, '127.0.0.1', done))
      return `http://localhost:${(this.server.address() as AddressInfo).port}/`
    })()
  }

  /** A browser of its own, with the player's folder chosen. */
  async open(name: BrowserName, folder: string): Promise<WorkerPage> {
    const address = await this.address()
    const browser = await { chromium, firefox, webkit }[name].launch()
    try {
      const page = await browser.newPage()
      await page.goto(address)
      await page.locator('#folder').setInputFiles(folder)
      return {
        async run(order, hear) {
          await page.exposeFunction('hear', hear)
          if ('hasOurMaps' in order && order.hasOurMaps) await page.locator('#maps').setInputFiles(join(root, 'maps'))
          if ('recording' in order) await page.locator('#recording').setInputFiles(order.recording)
          await page.evaluate(order => {
            const filesOf = (id: string): File[] => [...(document.getElementById(id) as HTMLInputElement).files!]
            const inFolder = (id: string, as: string) => filesOf(id).map(source => ({ path: as + source.webkitRelativePath.split('/').slice(1).join('/'), size: source.size, time: source.lastModified, source }))
            const files = [...inFolder('folder', ''), ...inFolder('maps', 'Maps/')]
            const worker = new Worker(`worker.js${'isForMany' in order && order.isForMany ? '?many' : ''}`, { type: 'module' })
            const { hear } = window as unknown as { hear(answer: unknown): Promise<void> }
            let heard = Promise.resolve()
            const pass = (answer: unknown): void => void (heard = heard.then(() => hear(answer)))
            worker.onerror = event => pass({ error: event.message })
            worker.onmessage = ({ data }) => pass(data)
            worker.postMessage({ ...order, files, recording: filesOf('recording')[0] })
          }, order)
        },
        close: () => browser.close(),
      }
    } catch (error) {
      await browser.close()
      throw error
    }
  }
  close(): void {
    this.server.close()
  }
}
