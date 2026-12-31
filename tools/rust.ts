// Runs a program of rust/ as WebAssembly, after `rust/x wasm CRATE` has built it. `rust/x node` and `rust/x page` do both.
//
//   node tools/rust.ts node CRATE [WORDS...]     in Node
//   node tools/rust.ts page CRATE [WORDS...]     in a worker of a page, in a browser without a window
//   node tools/rust.ts file FILE [WORDS...]      in Node, wherever it lies: for the tests that cargo builds
//
// THREADS=4        so many threads. Without it one, and the program that is built for one
// BROWSER=firefox  or webkit. Without it Chromium
// ALONE=no         the page is handed out as by a server that knows nothing of shared memory: the program for several threads then runs on one

import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'
import { isThreaded, load, main, type FromHelper, type Helper } from '../src/rust/program.ts'
import type { Order, Said } from './rust/page-worker.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const print = (line: string, isError: boolean): void => (isError ? console.error : console.log)(line)
/** Of one's own page: nobody else has a part in it, so it may share memory between its workers. */
export const ALONE = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' }

function nodeHelper(): Helper {
  const worker = new NodeWorker(new URL('rust/node-thread.ts', import.meta.url))
  let idle = (): void => {}
  let failed = (error: string): void => console.error(error)
  worker.on('message', (message: FromHelper) => {
    if (message.kind === 'idle') idle()
    else if (message.kind === 'print') print(message.line, message.isError)
    else failed(message.error)
  })
  worker.on('error', error => failed(String(error)))
  return { send: message => worker.postMessage(message), onIdle: hear => void (idle = hear), onFailed: hear => void (failed = hear), end: () => void worker.terminate() }
}

export async function inNode(file: string, words: string[], threads: number): Promise<number> {
  const module = new WebAssembly.Module(readFileSync(file))
  const program = await load(module, { words, environment: [`THREADS=${threads}`], print }, isThreaded(module) ? Array.from({ length: threads - 1 }, nodeHelper) : [])
  const code = main(program)
  program.end()
  return code
}

export async function inPage(file: string, words: string[], threads: number, name: 'chromium' | 'firefox' | 'webkit', isAlone: boolean): Promise<number> {
  const { outputFiles } = await build({
    entryPoints: { worker: join(root, 'tools/rust/page-worker.ts'), thread: join(root, 'src/rust/worker.ts') }, outdir: root, bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning',
  })
  const answers = new Map<string, [string, string | Uint8Array]>(outputFiles.map(({ path, contents }) => [path.slice(root.length - 1), ['text/javascript', contents]]))
  answers.set('/', ['text/html', '<!doctype html>']).set('/program.wasm', ['application/wasm', readFileSync(file)])
  const server = createServer(({ url }, response) => {
    const [type, body] = answers.get(url!) ?? []
    response.writeHead(type ? 200 : 404, { 'content-type': type ?? 'text/plain', ...(isAlone && ALONE) }).end(body)
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const browser = await (await import('playwright'))[name].launch()
  try {
    const page = await browser.newPage()
    page.on('console', message => console.error(message.text()))
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`)
    return await new Promise<number>((resolve, reject) => void (async () => {
      await page.exposeFunction('hear', (said: Said) => {
        if ('line' in said) print(said.line, said.isError)
        else if ('code' in said) resolve(said.code)
        else reject(new Error(said.error))
      })
      await page.evaluate(order => {
        const worker = new Worker('worker.js', { type: 'module' })
        const { hear } = window as unknown as { hear(said: unknown): void }
        worker.onerror = event => hear({ error: event.message })
        worker.onmessage = ({ data }) => hear(data)
        worker.postMessage(order)
      }, { program: 'program.wasm', words, threads } satisfies Order)
    })().catch(reject))
  } finally {
    await browser.close()
    server.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [where, crate, ...words] = process.argv.slice(2)
  if (!crate || !['node', 'page', 'file'].includes(where!)) throw new Error('usage: node tools/rust.ts node | page | file CRATE [WORDS...]')
  const { THREADS = '1', BROWSER = 'chromium', ALONE } = process.env
  const threads = Number(THREADS)
  const file = where === 'file' ? crate : join(root, `build/rust/${crate}${threads > 1 ? '-threads' : ''}.wasm`)
  process.exitCode = where !== 'page' ? await inNode(file, [crate, ...words], threads) : await inPage(file, [crate, ...words], threads, BROWSER as 'chromium', ALONE !== 'no')
}
