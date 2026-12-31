// Builds the page, or serves it to somebody who works on it.
//
//   node tools/page.ts build              writes dist/, which any web server can hand out. The player chooses the game's folder on their own disk
//   node tools/page.ts serve [PORT] [FOLDER]   serves it on this machine (http://localhost:8000/), and builds it anew at each load
//                                         An address with the code of a room behind it is that room, as on a relay (tools/relay.ts), and two windows can play against each other.
//                                         With a folder in which both games lie the page has them already, and one click on Play begins, with sound. With #{} behind the address it begins
//                                         without a click and without sound; what may stand there is Start in worker.ts

import { build, type BuildOptions } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream'
import { fileURLToPath } from 'node:url'
import type { PageMap } from '../src/browser/page/pagemaps.ts'
import { Rooms } from './relay/rooms.ts'
import { ALONE } from './relay/server.ts'
import { built } from './rust/built.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const page = join(root, 'src/browser/page')
const TEXTS = ['LICENSE.md', 'NOTICES.md']
const TYPES: { [ending: string]: string } = { woff2: 'font/woff2', wasm: 'application/wasm' }

/** Of this folder's own repository, not of one around it. */
const git = (...words: string[]): string =>
  spawnSync('git', ['-C', root, ...words], { encoding: 'utf8', env: { ...process.env, GIT_CEILING_DIRECTORIES: dirname(resolve(root)) } }).stdout?.trim() ?? ''

export interface Origin { commit: string; source: string }
/** What the page says about itself. `isPublic`: the commit is on GitHub before anybody gets the page. */
export function origin(isPublic = false): Origin {
  // A ZIP from GitHub has no history, but git has written its commit into this file.
  const [packed = ''] = /^[0-9a-f]{40}$/m.exec(readFileSync(join(root, 'tools/commit.txt'), 'utf8')) ?? []
  const head = git('rev-parse', 'HEAD') || packed
  const hasChanges = git('status', '--porcelain', '--untracked-files=no') !== ''
  // The licence asks everybody who hands the page on to say where its source is. Whoever changes the program puts the place of their own into package.json.
  const { repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }
  const isPublished = !hasChanges && (isPublic || packed !== '' || git('branch', '--remotes', '--contains', 'HEAD') !== '')
  return { commit: `${head || 'unknown'}${hasChanges ? ' and changes' : ''}`, source: isPublished ? `${repository}/tree/${head}` : repository }
}

const notice = (source: string): string => `/* generals-ts: a changed version of the engine of Command & Conquer Generals Zero Hour(tm), Copyright 2025 Electronic Arts Inc., translated to TypeScript.
   Source: ${source}
   GNU General Public License v3 with additional terms, without warranty: LICENSE.md. Not made, supported or endorsed by Electronic Arts, whose trademarks Command & Conquer and Generals are.
   Works of others in it, all of them changed, with their licences in NOTICES.md: Copyright 2025, 2026 TheSuperHackers. Copyright 2026 GeneralsX contributors.
   FFmpeg's Bink decoder, Copyright (c) 2007-2011 Peter Ross, 2009 Konstantin Shishkov, 2009 Daniel Verkamp, GNU Lesser General Public License v2.1 or later.
   GameMath, Copyright (C) 1993 by Sun Microsystems, Inc., 1992-2018 The FreeBSD Project, 2011 David Schultz. The Mersenne twister, Copyright (C) 1997-2002 Makoto Matsumoto and Takuji Nishimura.
   puff, Copyright (C) 2002-2013 Mark Adler. */`

/** The page with the logo in it, as it moves, and the icon of the tab. */
const html = (script = 'page.js', { source } = origin()): string => {
  const picture = (name: string): string => readFileSync(join(root, 'docs/pictures', name), 'utf8').trim()
  return readFileSync(join(page, 'index.html'), 'utf8').replace('%LOGO%', () => picture('logo.svg').replace('<svg ', '<svg id="logo" ')).replace('%ICON%', () => `data:image/svg+xml,${encodeURIComponent(picture('icon.svg'))}`)
    .replaceAll('%SOURCE%', source).replaceAll('%REPOSITORY%', source.replace(/\/tree\/.*/, '')).replace('src="page.js"', `src="${script}"`)
}

const ENTRIES = { page: join(page, 'main.ts'), worker: join(page, 'worker.ts'), picture: join(page, 'picture.ts'), larger: join(page, 'larger.ts') }
/** What a small net has learned that makes pictures larger: NOTICES.md. */
const NET = join(root, 'rust/enlarge/textures.net')
/** The worker with the engine in Rust, and what it starts for each thread. */
const RUST_ENTRIES = { rust: join(root, 'src/rust/page.ts'), helper: join(root, 'src/rust/worker.ts') }
/** What a script finds the others by. `one` and `several` are the engine in Rust, for so many threads. Without them the page has none. */
interface Names { worker?: string; picture?: string; rust?: string; helper?: string; one?: string; several?: string; crate?: string; larger?: string; net?: string }
const settings = (isDevelopment: boolean, hasRelay: boolean, names: Names = {}, { commit, source } = origin()): BuildOptions => ({
  entryPoints: { ...ENTRIES, ...(names.one && RUST_ENTRIES) }, bundle: true, format: 'esm', target: 'es2023', legalComments: 'none', banner: { js: notice(source) },
  define: { DEVELOPMENT: String(isDevelopment), RELAY: String(hasRelay), COMMIT: JSON.stringify(commit), WORKER: JSON.stringify(names.worker ?? 'worker.js'), PICTURE: JSON.stringify(names.picture ?? 'picture.js'), CRATE: JSON.stringify(names.crate ?? null), LARGER: JSON.stringify(names.crate ? { worker: names.larger ?? 'larger.js', net: names.net ?? 'textures.net' } : null), RUST: JSON.stringify(names.one ? names : null) }, keepNames: false, logLevel: 'warning', loader: { '.woff2': 'file' },
})

/** The maps of tools/maps.ts by the addresses that the page asks for, beside its scripts, and maps.json with the list of them. */
function mapFiles(folder = join(root, 'maps')): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>()
  const maps = readdirSync(folder).filter(name => existsSync(join(folder, name, `${name}.map`))).map((name): PageMap => ({
    name,
    files: readdirSync(join(folder, name)).map(file => {
      const content = readFileSync(join(folder, name, file)), hash = createHash('sha256').update(content).digest('hex').slice(0, 8).toUpperCase()
      const address = `map-${file.replace(/\.\w+$/, '').replace(/\W+/g, '-').toLowerCase()}-${hash}${extname(file)}`
      files.set(address, content)
      return { name: file, size: content.length, address }
    }),
  }))
  return files.set('maps.json', Buffer.from(JSON.stringify(maps)))
}

/** The whole file, or the part of it that the request asks for. */
export function sendFile(file: string, request: IncomingMessage, response: ServerResponse): void {
  const { size } = statSync(file)
  const range = /^bytes=(\d+)-(\d+)$/.exec(request.headers.range ?? '')
  const start = range ? Number(range[1]) : 0
  const end = range ? Math.min(Number(range[2]) + 1, size) : size
  if (start >= end) return void response.writeHead(416).end()
  response.writeHead(range ? 206 : 200, { 'content-type': 'application/octet-stream', 'content-length': end - start, ...(range && { 'content-range': `bytes ${start}-${end - 1}/${size}` }) })
  pipeline(createReadStream(file, { start, end: end - 1 }), response, () => {}) // A browser may turn away before the end.
}

/** All files in the folder and below. */
export const filesIn = (folder: string): { path: string; size: number; time: number }[] => readdirSync(folder, { recursive: true, encoding: 'utf8' }).flatMap(name => {
  const stats = statSync(join(folder, name), { throwIfNoEntry: false })
  return stats?.isFile() ? [{ path: name.replaceAll(sep, '/'), size: stats.size, time: stats.mtimeMs }] : []
})

/** Hands out the page on this machine alone, with rooms for games against each other, and below games/ the files of `games` as if the player had chosen that folder. With port 0 it takes a free one. `maps` is a folder with other maps than those of the repository. */
export async function serve(port: number, games: string | null = null, maps?: string): Promise<{ address: string; server: Server }> {
  let made: Map<string, Uint8Array> | null = null
  const names = new Map(games === null ? [] : filesIn(games).map(file => [file.path, file]))
  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const send = (type: string, body: string | Uint8Array): void => void response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...ALONE }).end(body)
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname).slice(1)
    if (/^[a-z0-9]*$/.test(path)) {
      const rust = built('web'), drawing = built('drawpage')
      const names: Names = { ...(rust && { rust: 'rust.js', helper: 'helper.js', one: 'engine.wasm', several: 'engine-threads.wasm' }), ...(drawing && { crate: 'drawing.wasm' }) }
      const { outputFiles } = await build({ ...settings(true, true, names), write: false, outdir: root, sourcemap: 'inline' })
      made = new Map([...outputFiles!.map(file => [file.path.slice(root.length), file.contents] as const), ...mapFiles(maps)])
      if (drawing) made.set(names.crate!, drawing[0]!).set('textures.net', new Uint8Array(readFileSync(NET)))
      if (rust) made.set(names.one!, rust[0]!).set(names.several!, rust[1]!)
      return send('text/html', html())
    }
    if (TEXTS.includes(path)) return send('text/plain; charset=utf-8', readFileSync(join(root, path)))
    if (made?.has(path)) return send(TYPES[path.split('.').at(-1)!] ?? 'text/javascript', made.get(path)!)
    if (path === 'games/index.json') return send('application/json', JSON.stringify([...names.values()]))
    if (path.startsWith('games/') && names.has(path.slice(6))) return sendFile(join(games!, path.slice(6)), request, response)
    response.writeHead(404).end()
  }
  const server = createServer((request, response) => void answer(request, response).catch(() => response.headersSent ? response.destroy() : response.writeHead(400).end()))
  new Rooms().take(server)
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  return { address: `http://localhost:${(server.address() as AddressInfo).port}/`, server }
}

/** Scripts and fonts have a hash of what is in them in their names, so whoever hands them out may let browsers keep them for ever. With a relay beside it the page can play against others. */
export async function writeDist(dist = join(root, 'dist'), hasRelay = false, from = origin()): Promise<void> {
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  const write = async (name: string, file: string, names: Names): Promise<string> => {
    const { metafile } = await build({ ...settings(false, hasRelay, names, from), entryPoints: { [name]: file }, entryNames: '[name]-[hash]', metafile: true, minify: true, outdir: dist })
    return basename(Object.keys(metafile!.outputs).find(path => metafile!.outputs[path]!.entryPoint)!)
  }
  const writeProgram = (name: string, content: Uint8Array, ending = 'wasm'): string => {
    const file = `${name}-${createHash('sha256').update(content).digest('hex').slice(0, 8).toUpperCase()}.${ending}`
    writeFileSync(join(dist, file), content)
    return file
  }
  const drawing = built('drawpage'), crate = drawing && writeProgram('drawing', drawing[0]!)
  const names: Names = { worker: await write('worker', ENTRIES.worker, {}), picture: await write('picture', ENTRIES.picture, crate ? { crate, larger: await write('larger', ENTRIES.larger, {}), net: writeProgram('textures', readFileSync(NET), 'net') } : {}) }
  const rust = built('web')
  if (rust) {
    Object.assign(names, { one: writeProgram('engine', rust[0]!), several: writeProgram('threads', rust[1]!), helper: await write('helper', RUST_ENTRIES.helper, {}) })
    names.rust = await write('rust', RUST_ENTRIES.rust, names)
  }
  writeFileSync(join(dist, 'index.html'), html(await write('page', ENTRIES.page, names), from))
  for (const text of TEXTS) cpSync(join(root, text), join(dist, text))
  for (const [name, content] of mapFiles()) writeFileSync(join(dist, name), content)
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
