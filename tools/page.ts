// Builds the page, or serves it to somebody who works on it.
//
//   node tools/page.ts build              writes dist/, which any web server can hand out. The player chooses the game's folder on their own disk
//   node tools/page.ts serve [PORT] [FOLDER]   serves it on this machine (http://localhost:8000/), and builds it anew at each load
//                                         With a folder in which both games lie the page has them already, and one click on Play begins, with sound. With #{} behind the address it begins
//                                         without a click and without sound; what may stand there is Start in worker.ts

import { build, type BuildOptions } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { cpSync, createReadStream, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const page = join(root, 'src/browser/page')
const NOTICE = `/* The engine of Command & Conquer Generals Zero Hour(tm), Copyright 2025 Electronic Arts Inc., translated to TypeScript and changed.
   GNU General Public License v3 with additional terms: see LICENSE.md. Not made or supported by Electronic Arts.
   The films are decoded after FFmpeg's Bink decoder, Copyright (c) 2007-2011 Peter Ross, 2009 Konstantin Shishkov, 2009 Daniel Verkamp, GNU Lesser General Public License v2.1 or later, changed.
   Mathematics: Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved. Developed at SunPro, a Sun Microsystems, Inc. business. Permission to use, copy, modify, and distribute this
   software is freely granted, provided that this notice is preserved. */`

/** The commit that the page is built from, for the files of src/browser/page/fault.ts. */
function commit(): string {
  const git = (...words: string[]): string => spawnSync('git', ['-C', root, ...words], { encoding: 'utf8' }).stdout?.trim() ?? ''
  return `${git('rev-parse', 'HEAD') || 'unknown'}${git('status', '--porcelain', '--untracked-files=no') && ' and changes'}`
}

const settings = (isDevelopment: boolean): BuildOptions => ({
  entryPoints: { page: join(page, 'main.ts'), worker: join(page, 'worker.ts') }, bundle: true, format: 'esm', target: 'es2023', legalComments: 'none', banner: { js: NOTICE },
  define: { DEVELOPMENT: String(isDevelopment), COMMIT: JSON.stringify(commit()) }, keepNames: false, logLevel: 'warning', loader: { '.woff2': 'file' },
})

/** The whole file, or the part of it that the request asks for. */
function sendFile(file: string, request: IncomingMessage, response: ServerResponse): void {
  const { size } = statSync(file)
  const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? '')
  const start = range ? Number(range[1]) : 0
  const end = range ? Math.min(Number(range[2]) + 1, size) : size
  if (start >= end) return void response.writeHead(416).end()
  response.writeHead(range ? 206 : 200, { 'content-type': 'application/octet-stream', 'content-length': end - start, ...(range && { 'content-range': `bytes ${start}-${end - 1}/${size}` }) })
  pipeline(createReadStream(file, { start, end: end - 1 }), response, () => {}) // A browser may turn away before the end.
}

/** Hands out the page on this machine alone, and below games/ the files of `games` as if the player had chosen that folder. With port 0 it takes a free one. */
export async function serve(port: number, games: string | null = null): Promise<{ address: string; server: Server }> {
  let made: Map<string, Uint8Array> | null = null
  const names = new Map<string, { path: string; size: number; time: number }>()
  if (games !== null) {
    for (const name of readdirSync(games, { recursive: true, encoding: 'utf8' })) {
      const stats = statSync(join(games, name), { throwIfNoEntry: false })
      if (stats?.isFile()) names.set(name.replaceAll(sep, '/'), { path: name.replaceAll(sep, '/'), size: stats.size, time: stats.mtimeMs })
    }
  }
  const server = createServer(async (request, response) => {
    const send = (type: string, body: string | Uint8Array): void => void response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname).slice(1)
    if (path === '') {
      const { outputFiles } = await build({ ...settings(true), write: false, outdir: root, sourcemap: 'inline' })
      made = new Map(outputFiles!.map(file => [file.path.slice(root.length), file.contents]))
      return send('text/html', readFileSync(join(page, 'index.html')))
    }
    if (path === 'LICENSE.md') return send('text/plain', readFileSync(join(root, 'LICENSE.md')))
    if (made?.has(path)) return send(path.endsWith('.woff2') ? 'font/woff2' : 'text/javascript', made.get(path)!)
    if (path === 'games/index.json') return send('application/json', JSON.stringify([...names.values()]))
    if (path.startsWith('games/') && names.has(path.slice(6))) return sendFile(join(games!, path.slice(6)), request, response)
    response.writeHead(404).end()
  })
  await new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve))
  return { address: `http://localhost:${(server.address() as AddressInfo).port}/`, server }
}

async function writeDist(): Promise<void> {
  const dist = join(root, 'dist')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  await build({ ...settings(false), minify: true, outdir: dist })
  cpSync(join(page, 'index.html'), join(dist, 'index.html'))
  cpSync(join(root, 'LICENSE.md'), join(dist, 'LICENSE.md'))
  for (const font of ['arimo', 'cousine', 'tinos']) cpSync(join(root, 'node_modules/@fontsource', font, 'LICENSE'), join(dist, `LICENSE-${font}.txt`))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, port = '8000', games] = process.argv.slice(2)
  if (command === 'build') await writeDist()
  else if (command === 'serve') console.log((await serve(Number(port), games)).address)
  else throw new Error('usage: node tools/page.ts build | serve [PORT] [FOLDER]')
}
