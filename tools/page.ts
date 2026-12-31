// Builds the page, or serves it to somebody who works on it.
//
//   node tools/page.ts build              writes dist/, which any web server can hand out. The player chooses the game's folder on their own disk
//   node tools/page.ts serve [PORT] [FOLDER]   serves it on this machine (http://localhost:8000/), and builds it anew at each load
//                                         With a folder in which both games lie the page has them already, and one click on Play begins, with sound. With #{} behind the address it begins
//                                         without a click and without sound; what may stand there is Start in worker.ts

import { build, type BuildOptions } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { cpSync, createReadStream, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { dirname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const page = join(root, 'src/browser/page')
const TEXTS = ['LICENSE.md', 'NOTICES.md']

/** Of this folder's own repository, not of one around it. */
const git = (...words: string[]): string =>
  spawnSync('git', ['-C', root, ...words], { encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(resolve(root)) } }).stdout?.trim() ?? ''

/** What the page says about itself. */
function origin(): { commit: string; source: string } {
  const head = git('rev-parse', 'HEAD')
  const hasChanges = git('status', '--porcelain', '--untracked-files=no') !== ''
  // The licence asks everybody who hands the page on to say where its source is. Whoever changes the program puts the place of their own into package.json.
  const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }
  const isPublished = !hasChanges && git('branch', '--remotes', '--contains', 'HEAD') !== ''
  return { commit: `${head || 'unknown'}${hasChanges ? ' and changes' : ''}`, source: isPublished ? `${repository}/tree/${head}` : repository }
}

const notice = (source: string): string => `/* generals-ts: a changed version of the engine of Command & Conquer Generals Zero Hour(tm), Copyright 2025 Electronic Arts Inc., translated to TypeScript.
   Source: ${source}
   GNU General Public License v3 with additional terms, without warranty: LICENSE.md. Not made, supported or endorsed by Electronic Arts, whose trademarks Command & Conquer and Generals are.
   Works of others in it, all of them changed, with their licences in NOTICES.md: Copyright 2025, 2026 TheSuperHackers. Copyright 2026 GeneralsX contributors.
   FFmpeg's Bink decoder, Copyright (c) 2007-2011 Peter Ross, 2009 Konstantin Shishkov, 2009 Daniel Verkamp, GNU Lesser General Public License v2.1 or later.
   GameMath, Copyright (C) 1993 by Sun Microsystems, Inc., 1992-2018 The FreeBSD Project, 2011 David Schultz. The Mersenne twister, Copyright (C) 1997-2002 Makoto Matsumoto and Takuji Nishimura.
   puff, Copyright (C) 2002-2013 Mark Adler. */`

const html = (): string => readFileSync(join(page, 'index.html'), 'utf8').replaceAll('%SOURCE%', origin().source)

const settings = (isDevelopment: boolean, { commit, source } = origin()): BuildOptions => ({
  entryPoints: { page: join(page, 'main.ts'), worker: join(page, 'worker.ts') }, bundle: true, format: 'esm', target: 'es2023', legalComments: 'none', banner: { js: notice(source) },
  define: { DEVELOPMENT: String(isDevelopment), COMMIT: JSON.stringify(commit) }, keepNames: false, logLevel: 'warning', loader: { '.woff2': 'file' },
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

/**
 * Hands out the page, on this machine alone unless `host` says otherwise, and below games/ the files of `games` as if the player had chosen that folder. With port 0 it takes a free one.
 * In development the page is built anew at each load.
 */
export async function serve(port: number, games: string | null = null, { host = '127.0.0.1', isDevelopment = true } = {}): Promise<{ address: string; server: Server }> {
  let made: Map<string, Uint8Array> | null = null
  const names = new Map<string, { path: string; size: number; time: number }>()
  if (games !== null) {
    for (const name of readdirSync(games, { recursive: true, encoding: 'utf8' })) {
      const stats = statSync(join(games, name), { throwIfNoEntry: false })
      if (stats?.isFile()) names.set(name.replaceAll(sep, '/'), { path: name.replaceAll(sep, '/'), size: stats.size, time: stats.mtimeMs })
    }
  }
  let builtPage: string | null = null
  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const send = (type: string, body: string | Uint8Array): void => void response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body)
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname).slice(1)
    if (path === '') {
      if (builtPage) return send('text/html', builtPage)
      const { outputFiles } = await build({ ...settings(isDevelopment), write: false, outdir: root, ...(isDevelopment ? { sourcemap: 'inline' } : { minify: true }) })
      made = new Map(outputFiles!.map(file => [file.path.slice(root.length), file.contents]))
      const text = html()
      if (!isDevelopment) builtPage = text
      return send('text/html', text)
    }
    if (TEXTS.includes(path)) return send('text/plain; charset=utf-8', readFileSync(join(root, path)))
    if (made?.has(path)) return send(path.endsWith('.woff2') ? 'font/woff2' : 'text/javascript', made.get(path)!)
    if (path === 'games/index.json') return send('application/json', JSON.stringify([...names.values()]))
    if (path.startsWith('games/') && names.has(path.slice(6))) return sendFile(join(games!, path.slice(6)), request, response)
    response.writeHead(404).end()
  }
  const server = createServer((request, response) => void answer(request, response).catch(() => response.headersSent ? response.destroy() : response.writeHead(400).end()))
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(port, host, resolve))
  return { address: `http://localhost:${(server.address() as AddressInfo).port}/`, server }
}

async function writeDist(): Promise<void> {
  const dist = join(root, 'dist')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  await build({ ...settings(false), minify: true, outdir: dist })
  writeFileSync(join(dist, 'index.html'), html())
  for (const text of TEXTS) cpSync(join(root, text), join(dist, text))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, port = '8000', games] = process.argv.slice(2)
  if (command === 'build') await writeDist()
  else if (command === 'serve') {
    await serve(Number(port), games).then(({ address }) => console.log(address), (error: NodeJS.ErrnoException) => {
      if (error.code !== 'EADDRINUSE') throw error
      console.error(`Another program has port ${port} already. Choose another one: pnpm start 8001`)
      process.exitCode = 1
    })
  }
  else throw new Error('usage: node tools/page.ts build | serve [PORT] [FOLDER]')
}
