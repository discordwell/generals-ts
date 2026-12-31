// Runs a program of rust/ as WebAssembly, after `rust/x wasm CRATE` has built it. `rust/x node` and `rust/x page` do both.
//
//   node tools/rust.ts node CRATE [WORDS...]     in Node
//   node tools/rust.ts page CRATE [WORDS...]     in a worker of a page, in a browser without a window
//   node tools/rust.ts file FILE [WORDS...]      in Node, wherever it lies: for the tests that cargo builds
//   node tools/rust.ts publish [drawpage]        puts the engine built from the commit here, or that crate, onto its branch, from which others get it. It happens by itself with what lands: tools/rust/built.ts
//
// The player's folders, for a program that reads them (rust/page), are ZEROHOUR and GENERALS, as natively.
// THREADS=4        so many threads. Without it one, and the program that is built for one
// BROWSER=firefox  or webkit. Without it Chromium
// ALONE=no         the page is handed out as by a server that knows nothing of shared memory: the program for several threads then runs on one

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker as NodeWorker } from 'node:worker_threads'
import { nodeFolder } from '../judge/disk.ts'
import type { GameFile } from '../src/browser/page/folders.ts'
import { pageFunctions } from '../src/rust/functions.ts'
import { isThreaded, load, main, type Helper } from '../src/rust/program.ts'
import { ALONE } from './relay/server.ts'
import { publish } from './rust/built.ts'
import { sayInNode } from './rust/node-thread.ts'
import type { Order, Said } from './rust/page-worker.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
/** Those that nobody has said are empty. */
const folders = (): string[] => [process.env.ZEROHOUR, process.env.GENERALS].filter(folder => folder !== undefined)
const print = (line: string, isError: boolean): void => (isError ? console.error : console.log)(line)

function nodeHelper(): Helper {
  const worker = new NodeWorker(new URL('rust/node-thread.ts', import.meta.url))
  return {
    send: message => worker.postMessage(message),
    onMessage(hear) {
      worker.on('message', hear)
      worker.on('error', error => hear({ kind: 'failed', error: String(error) }))
    },
    end: () => void worker.terminate(),
  }
}

export async function inNode(file: string, words: string[], threads: number): Promise<number> {
  const module = new WebAssembly.Module(readFileSync(file))
  const share = folders()
  // One more than the program needs for work that is cut into parts, for something that goes on beside it.
  const program = await load(module, { words, environment: [`THREADS=${threads}`], print }, isThreaded(module) ? Array.from({ length: threads }, nodeHelper) : [], {
    share, functions: memory => pageFunctions(share.map(nodeFolder), memory, sayInNode),
  })
  const code = main(program)
  program.end()
  return code
}

export async function inPage(file: string, words: string[], threads: number, name: 'chromium' | 'firefox' | 'webkit', isAlone: boolean): Promise<number> {
  const { build } = await import('esbuild')
  const { outputFiles } = await build({
    entryPoints: { worker: join(root, 'tools/rust/page-worker.ts'), thread: join(root, 'src/rust/worker.ts') }, outdir: root, bundle: true, format: 'esm', target: 'es2023', write: false, logLevel: 'warning',
  })
  const answers = new Map<string, [string, string | Uint8Array]>(outputFiles.map(({ path, contents }) => [path.slice(root.length - 1), ['text/javascript', contents]]))
  answers.set('/', ['text/html', '<!doctype html>']).set('/program.wasm', ['application/wasm', readFileSync(file)])
  const { filesIn, sendFile } = await import('./page.ts')
  const share: GameFile[][] = folders().map((folder, at) => filesIn(folder).map(file => ({ ...file, source: `/${at}/${file.path.split('/').map(encodeURIComponent).join('/')}` })))
  const server = createServer((request, response) => {
    const [, at, path] = /^\/(\d)\/(.*)/.exec(request.url!) ?? []
    if (path) return sendFile(join(folders()[Number(at)]!, decodeURIComponent(path)), request, response)
    const [type, body] = answers.get(request.url!) ?? []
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
      }, { program: 'program.wasm', words, threads, share } satisfies Order)
    })().catch(reject))
  } finally {
    await browser.close()
    server.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [where, crate, ...words] = process.argv.slice(2)
  if (where === 'publish') {
    publish(crate === 'drawpage' ? crate : 'web', execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim())
    process.exit()
  }
  if (!crate || !['node', 'page', 'file'].includes(where!)) throw new Error('usage: node tools/rust.ts node | page | file CRATE [WORDS...] | publish')
  const { THREADS = '1', BROWSER = 'chromium', ALONE: isAlone } = process.env
  const threads = Number(THREADS)
  const file = where === 'file' ? crate : join(root, `build/rust/${crate}${threads > 1 ? '-threads' : ''}.wasm`)
  process.exitCode = where !== 'page' ? await inNode(file, [crate, ...words], threads) : await inPage(file, [crate, ...words], threads, BROWSER as 'chromium', isAlone !== 'no')
}
