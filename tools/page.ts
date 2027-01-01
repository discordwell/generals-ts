// Builds the page, or serves it to somebody who works on it.
//
//   node tools/page.ts build              writes dist/, which any web server can hand out. The player chooses the game's folder on their own disk
//   node tools/page.ts serve [PORT] [FOLDER]   serves it on this machine (http://localhost:8000/), and builds it anew at each load
//                                         An address with the code of a room behind it is that room, as on a relay (tools/relay.ts), and two windows can play against each other.
//                                         With a folder in which both games lie the page has them already, and one click on Play begins, with sound. The address that it prints has a secret at the end, without
//                                         which nobody gets the files. With #{} before that the game begins without a click and without sound; what may stand there is Start in worker.ts

import { build, type BuildOptions, type Plugin } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findGames, type GameFile, type Games } from '../src/browser/page/folders.ts'
import type { PageMap } from '../src/browser/page/pagemaps.ts'
import type { PageModels } from '../src/browser/page/pagemodels.ts'
import { USUAL } from '../src/browser/page/which.ts'
import { readOwnModel } from '../src/formats/ownmodel.ts'
import { sha256 } from '../src/formats/sha256.ts'
import { GIVES, MADE_FOR, NAME } from '../src/name.ts'
import { shelve } from '../src/packs/address.ts'
import { openPack, packFile } from '../src/packs/pack.ts'
import { brandIn } from '../src/packs/brand.ts'
import { shareFiles } from './host/files.ts'
import { picturesBeside } from './models/beside.ts'
import { addressOf, besideOf, readStore } from './models/list.ts'
import { tableIn, traitsFor } from './models/table.ts'
import { filesOf } from './pack.ts'
import { namedMachines } from './relay/machines.ts'
import { NativeReferees } from './relay/referee.ts'
import { Rooms } from './relay/rooms.ts'
import { ALONE, ENTRY, HAS_MACHINES, PAGES_PLAY } from './relay/server.ts'
import { built } from './rust/built.ts'
import { asSold } from './sold.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const page = join(root, 'src/browser/page')
const TEXTS = ['LICENSE.md', 'NOTICES.md']
const TYPES: { [ending: string]: string } = { woff2: 'font/woff2', wasm: 'application/wasm', glb: 'model/gltf-binary', zip: 'application/zip', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json', webmanifest: 'application/manifest+json' }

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

/** Where whoever likes the game finds it (the owner, 2027-01-01: the repository that has the stars). `Source` leads to the very commit that somebody plays, and that is in `repository`. */
const home = (): string => {
  const { homepage, repository } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { homepage?: string; repository: string }
  return homepage ?? repository
}

const notice = (source: string): string => `/* generals-ts: a changed version of the engine of Command & Conquer Generals Zero Hour(tm), Copyright 2025 Electronic Arts Inc., translated to TypeScript and Rust.
   Source: ${source}
   GNU General Public License v3 with additional terms, without warranty: LICENSE.md. Not made, supported or endorsed by Electronic Arts, whose trademarks Command & Conquer and Generals are.
   Works of others in it, all of them changed, with their licences in NOTICES.md: Copyright 2025, 2026 TheSuperHackers. Copyright 2026 GeneralsX contributors.
   FFmpeg's Bink decoder, Copyright (c) 2007-2011 Peter Ross, 2009 Konstantin Shishkov, 2009 Daniel Verkamp, GNU Lesser General Public License v2.1 or later.
   GameMath, Copyright (C) 1993 by Sun Microsystems, Inc., 1992-2018 The FreeBSD Project, 2011 David Schultz. The Mersenne twister, Copyright (C) 1997-2002 Makoto Matsumoto and Takuji Nishimura.
   puff, Copyright (C) 2002-2013 Mark Adler. */`

/** Where the set of enlarged pictures lies (src/browser/artform.ts), and where else when it does not answer. Whoever hands out one of his own puts his address into package.json, with a / at its end, or none. */
const { art: ART } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { art: string[] }

const picture = (name: string): string => readFileSync(join(root, 'docs/pictures', name), 'utf8').trim()
const asAddress = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`
/** What a browser needs to install the page as an app. */
const APP = 'app.webmanifest'
const app = (): string => JSON.stringify({
  name: NAME, short_name: NAME, description: MADE_FOR, start_url: './', scope: './', display: 'standalone', background_color: '#131310', theme_color: '#131310', icons: [{ src: asAddress(picture('app.svg')), sizes: 'any', type: 'image/svg+xml' }],
})
/** The picture beside a link that somebody sends. Who shows it fetches it himself and wants a whole address. */
const shared = (): string => `${(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { repository: string }).repository.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/main/docs/pictures/shared.png`

/** The page with the logo in it, as it moves, its lettering, and the icon of the tab. */
const html = (art: readonly string[], script = 'page.js', { source } = origin()): string => {
  return readFileSync(join(page, 'index.html'), 'utf8').replace('%LOGO%', () => picture('logo.svg').replace('<svg ', '<svg id="logo" ')).replace('%ICON%', () => asAddress(picture('icon.svg')))
    .replace('%LETTERS%', () => picture('name-generals.svg').replace('<svg ', '<svg aria-hidden="true" ').replace(/<title>.*<\/title>\n/, '')).replaceAll('%NAME%', NAME).replaceAll('%FOR%', MADE_FOR).replaceAll('%GIVES%', GIVES).replace('%SHARED%', shared())
    .replaceAll('%SOURCE%', source).replaceAll('%HOME%', home()).replace('%ART%', art.join(' ')).replace('src="page.js"', `src="${script}"`)
}

const ENTRIES = { page: join(page, 'main.ts'), worker: join(page, 'worker.ts'), picture: join(page, 'picture.ts'), larger: join(page, 'larger.ts'), art: join(page, 'art.ts'), search: join(page, 'searchworker.ts'), line: join(page, 'lineworker.ts'), host: join(page, 'hostworker.ts'), waits: join(page, 'waitsworker.ts'), alike: join(page, 'edit/alikeworker.ts') }
/** The window of a stream (docs/streaming.md): a page of its own, at /SIGN/stream, for the browsers of streaming programs too. */
const STREAM = { script: join(root, 'src/browser/stream/main.ts'), html: join(root, 'src/browser/stream/stream.html') }
/** What a small net has learned that makes pictures larger: NOTICES.md. */
const NET = join(root, 'rust/enlarge/textures.net')
/** The worker with the engine in Rust, and what it starts for each thread. */
const RUST_ENTRIES = { rust: join(root, 'src/rust/page.ts'), helper: join(root, 'src/rust/worker.ts') }
/** What a script finds the others by. `one` and `several` are the engine in Rust, for so many threads. Without them the page has none. */
interface Names { worker?: string; picture?: string; search?: string; line?: string; waits?: string; alike?: string; host?: string; rust?: string; helper?: string; one?: string; several?: string; build?: string; crate?: string; larger?: string; net?: string; art?: string; sold?: string }
/**
 * One letter that is not among the first 256 of Unicode, and a browser keeps the whole script with two bytes for each letter, in each worker that runs it: 11 MB more in the engine's alone, as it is served here. esbuild writes such a
 * letter as \u2019 in a text, but in a regular expression it leaves it as it is.
 */
const oneByte: Plugin = {
  name: 'one byte',
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/].*\.ts$/ }, ({ path }) => {
      const text = readFileSync(path, 'utf8'), contents = text.replace(/[^\0-\xff]/g, letter => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`)
      return contents === text ? null : { contents, loader: 'ts' }
    })
  },
}
const settings = (isDevelopment: boolean, hasRelay: boolean, names: Names = {}, { commit, source } = origin()): BuildOptions => ({
  entryPoints: { ...ENTRIES, ...(names.one && RUST_ENTRIES) }, bundle: true, format: 'esm', target: 'es2023', legalComments: 'none', banner: { js: notice(source) },
  define: { DEVELOPMENT: String(isDevelopment), RELAY: String(hasRelay), COMMIT: JSON.stringify(commit), WORKER: JSON.stringify(names.worker ?? 'worker.js'), PICTURE: JSON.stringify(names.picture ?? 'picture.js'), SEARCH: JSON.stringify(names.search ?? 'search.js'), LINE: JSON.stringify(names.line ?? 'line.js'), WAITS: JSON.stringify(names.waits ?? 'waits.js'), ALIKE: JSON.stringify(names.alike ?? 'alike.js'), CRATE: JSON.stringify(names.crate ?? null), LARGER: JSON.stringify(names.crate ? { worker: names.larger ?? 'larger.js', net: names.net ?? 'textures.net', art: names.art ?? 'art.js' } : null), RUST: JSON.stringify(names.one ? names : null), SOLD: JSON.stringify(names.sold ?? null), HOST: JSON.stringify(names.host ? { worker: names.host, program: names.several, helper: names.helper } : null) }, keepNames: false, logLevel: 'warning', loader: { '.woff2': 'file' }, plugins: [oneByte],
})

/** rust/hostpage: the engine in Rust as `web` has it, and with it a page can work the match of its room out for all (docs/hosted.md, "The computer of a player"). Nobody has it who has not built it: `rust/x wasm hostpage`. */
function enginesThatHost(): Buffer[] | null {
  const files = ['hostpage.wasm', 'hostpage-threads.wasm'].map(name => join(root, 'build/rust', name))
  return files.every(file => existsSync(file)) ? files.map(file => readFileSync(file)) : null
}

const hashOf = (content: Uint8Array): string => createHash('sha256').update(content).digest('hex').slice(0, 8).toUpperCase()

/** The maps of tools/maps.ts by the addresses that the page asks for, beside its scripts, and maps.json with the list of them. Earlier files of them, in old-maps, are only asked for by a recording that was made on one. */
function mapFiles(folder = join(root, 'maps')): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>(), isMap = (folder: string) => (name: string): boolean => existsSync(join(folder, name, `${name}.map`)), old = join(folder, '../old-maps')
  const maps = [...readdirSync(folder).filter(isMap(folder)).map(name => [folder, name] as const), ...(existsSync(old) ? readdirSync(old).filter(isMap(old)) : []).map(name => [old, name] as const)].map(([folder, name]): PageMap => ({
    name, isOld: folder === old,
    files: readdirSync(join(folder, name)).map(file => {
      const content = readFileSync(join(folder, name, file)), hash = hashOf(content)
      const address = `map-${file.replace(/\.\w+$/, '').replace(/\W+/g, '-').toLowerCase()}-${hash}${extname(file)}`
      files.set(address, content)
      return { name: file, size: content.length, address }
    }),
  }))
  return files.set('maps.json', Buffer.from(JSON.stringify(maps)))
}

/** Where the files of a commit lie that everybody can have, and '' if this is none. */
const published = ({ source }: Origin): string => (/^https:\/\/github\.com\/.+\/tree\//.test(source) ? `${source.replace('https://github.com/', 'https://raw.githubusercontent.com/').replace('/tree/', '/')}/` : '')

/**
 * The same for our own models (docs/own-models.md), with models.json. `elsewhere` is a second address of that folder: no guest from outside gets them over the host's line.
 * Those of the store are in the list alone, since every page fetches them from there. Whoever has a folder of his own sees what lies in it and nothing else.
 */
export function modelFiles(own?: string, elsewhere = '', store = own === undefined ? readStore() : []): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>(), folder = own ?? join(root, 'models'), models: PageModels['models'] = [], pictures: string[] = [], { table, mistakes } = tableIn(folder)
  for (const { line, text } of mistakes) console.warn(`models/traits.json5, line ${line}: ${text}`)
  /** Where it stands in the list of the pictures */
  const among = (address: string): number => (pictures.includes(address) ? pictures.indexOf(address) : pictures.push(address) - 1)
  for (const one of store) {
    const { name, replaces, isMan = false, treads = [], pictures: beside = [] } = one
    if (replaces) models.push({ replaces, address: addressOf(one), isMan, treads, pictures: Object.fromEntries(beside.map(picture => [picture, among(addressOf(besideOf(store, name, picture)))])), ...traitsFor(table, name) })
  }
  const put = (path: string): string => {
    const content = readFileSync(join(folder, path)), end = extname(path), address = `model-${basename(path, end).replace(/\W+/g, '-').toLowerCase()}-${hashOf(content)}${end.toLowerCase()}`
    files.set(address, content)
    return elsewhere ? `${address} ${elsewhere}${encodeURI(path)}` : address
  }
  // They come behind those of the store, and so go before them.
  for (const name of existsSync(folder) ? readdirSync(folder).filter(name => name.endsWith('.glb')) : []) {
    try {
      const model = readOwnModel(readFileSync(join(folder, name)), name), beside = Object.fromEntries(picturesBeside(model).map(picture => [picture, among(put(picture))]))
      models.push({ replaces: model.replaces, address: put(name), isMan: model.carries !== '', treads: model.treads, pictures: beside, ...traitsFor(table, name) })
    } catch (error) {
      console.warn(`models/${name} is left out, and the game's own stays: ${(error as Error).message}`)
    }
  }
  const movements = 'men/movements.glb', men = existsSync(join(folder, movements)) ? put(movements) : null
  return files.set('models.json', Buffer.from(JSON.stringify({ models, men, pictures } satisfies PageModels)))
}

/** The examples of packs/ (docs/packs.md) as their author would put them out: ?pack=examples/wizards is the game of packs/wizards. */
export function packFiles(folder = join(root, 'packs')): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>()
  for (const name of existsSync(folder) ? readdirSync(folder) : []) {
    if (!existsSync(join(folder, name, 'pack.json5'))) continue
    const own = filesOf(join(folder, name)), { pack, mistakes } = openPack(own)
    for (const { file, line, text } of mistakes) console.warn(`packs/${name}/${file}:${line}: ${text}`)
    if (pack) for (const [file, bytes] of shelve({ ...pack, brand: brandIn(pack.head) }, packFile(own), sha256, null)) files.set(`pack-${name}-${file}`, bytes)
  }
  return files
}

/** All files in the folder and below, also those to which a link in it leads now. */
export const filesIn = (folder: string): GameFile[] => readdirSync(folder, { recursive: true, encoding: 'utf8' }).flatMap(name => {
  const stats = statSync(join(folder, name), { throwIfNoEntry: false })
  return stats?.isFile() ? [{ path: name.replaceAll(sep, '/'), size: stats.size, time: stats.mtimeMs, source: realpathSync(join(folder, name)) }] : []
})

/**
 * Hands out the page on this machine alone, with rooms for games against each other. With port 0 it takes a free one. `maps` is a folder with other maps than those of the repository.
 * `art` is a folder with a set of enlarged pictures (tools/art/pack.ts), or addresses of one. `models` is a folder with other models than those of the repository (docs/own-models.md), and `packs` one with other packs.
 * `kept` is a folder in which larger pictures that a page has made (src/browser/page/larger.ts) stay for the next one, in whatever browser. They are made from the game's files, and nobody else may have them.
 * With `ticket` behind the # of an address, as its end, the page has the games that lie in the folder `games`, as if the player had chosen that.
 */
export async function serve(port: number, games: string | null = null, maps?: string, art: string | readonly string[] = [], models?: string, packs?: string, kept?: string): Promise<{ address: string; ticket: string; games: Games | null; server: Server }> {
  let made: Map<string, Uint8Array> | null = null
  const answer = async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const send = (type: string, body: string | Uint8Array): void => void response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', ...ALONE }).end(body)
    const path = decodeURIComponent(new URL(request.url!, 'http://localhost').pathname).slice(1)
    if (/^[a-z0-9]*$/.test(path)) {
      const hosts = enginesThatHost(), rust = hosts ?? built('web'), drawing = built('drawpage')
      const names: Names = { sold: 'sold.js', ...(rust && { rust: 'rust.js', helper: 'helper.js', one: 'engine.wasm', several: 'engine-threads.wasm', build: hashOf(rust[0]!) }), ...(drawing && { crate: 'drawing.wasm' }), ...(hosts && { host: 'host.js' }) }
      // The map of a script in a file of its own: inside of it each worker would hold it too, 77 MB of text in the engine's alone.
      const all = settings(true, true, names), { DEVICE_MEMORY: memory } = process.env // DEVICE_MEMORY=8: the page takes this machine for one with so many gigabytes.
      const { outputFiles } = await build({ ...all, ...(memory && { define: { ...all.define, 'navigator.deviceMemory': String(Number(memory)) } }), write: false, outdir: root, sourcemap: 'linked' })
      made = new Map([...outputFiles!.map(file => [file.path.slice(root.length), file.contents] as const), ...mapFiles(maps), ...modelFiles(models), ...packFiles(packs)]).set(APP, Buffer.from(app()))
      if (drawing) made.set(names.crate!, drawing[0]!).set('textures.net', new Uint8Array(readFileSync(NET)))
      if (rust) made.set(names.one!, rust[0]!).set(names.several!, rust[1]!)
      return send('text/html', html(typeof art === 'string' ? ['art/'] : art).replace('<meta charset="utf-8">', `$&${machines ? HAS_MACHINES : ''}${rooms.relay.oneRuns ? PAGES_PLAY : ''}`))
    }
    if (ENTRY.test(`/${path}`) && rooms.relay.entryOf(path.split('/')[2]!) !== 'none') return send('text/plain', rooms.entryFor(request))
    if (/^[a-z0-9]+\/stream$/.test(path)) return send('text/html', readFileSync(STREAM.html))
    if (/^[a-z0-9]+\/stream\.js$/.test(path)) return send('text/javascript', (await build({ ...settings(true, true), target: 'chrome103', entryPoints: { stream: STREAM.script }, write: false, outdir: root })).outputFiles![0]!.contents)
    if (path === 'sold.js') return send('text/javascript', (await build({ ...settings(true, true, built('drawpage') ? { crate: 'drawing.wasm' } : {}), entryPoints: { sold: ENTRIES.worker }, plugins: [asSold, oneByte], write: false, outdir: root })).outputFiles!.find(({ path }) => path.endsWith('.js'))!.contents) // The fonts come with it.
    if (TEXTS.includes(path)) return send('text/plain; charset=utf-8', readFileSync(join(root, path)))
    if (made?.has(path)) return send(TYPES[path.split('.').at(-1)!] ?? 'text/javascript', made.get(path)!)
    if (typeof art === 'string' && /^art\/(index|[0-9a-f]{2}\/[0-9a-f]{14})$/.test(path)) {
      const file = join(art, path.slice(4)), isThere = existsSync(file)
      return void response.writeHead(isThere ? 200 : 404, { 'access-control-allow-origin': '*', 'cross-origin-resource-policy': 'cross-origin' }).end(isThere ? readFileSync(file) : undefined)
    }
    if (kept && /^kept\/\d+\/[0-9a-f-]+$/.test(path)) {
      const file = join(kept, path.slice(5))
      if (request.method === 'PUT') {
        // Whoever reads beside this has the whole file or none.
        const parts: Uint8Array[] = [], half = `${file}.${process.pid}-${++halves}`
        for await (const part of request) parts.push(part as Uint8Array)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(half, Buffer.concat(parts))
        renameSync(half, file)
        return void response.writeHead(204, ALONE).end()
      }
      if (existsSync(file)) return send('application/octet-stream', readFileSync(file))
    }
    response.writeHead(404).end()
  }
  let halves = 0
  const server = createServer((request, response) => void answer(request, response).catch(error => {
    console.error(error) // The page would only say that it does not come.
    if (response.headersSent) response.destroy()
    else response.writeHead(400).end()
  }))
  const rooms = new Rooms(), machines = namedMachines()
  if (machines) rooms.letPlay(machines)
  if (rooms.relay.oneRuns) rooms.letPagesPlay()
  if (process.env.REFEREE) rooms.letJudge(new NativeReferees(Number(process.env.REFEREE)))
  rooms.take(server)
  await new Promise<void>((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve))
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`
  const share = games === null ? null : await shareFiles(findGames(filesIn(games)), origin)
  server.once('close', () => share?.close())
  return { address: `${origin}/`, ticket: share?.ticket(true) ?? '', games: share?.games ?? null, server }
}

/** Scripts and fonts have a hash of what is in them in their names, so whoever hands them out may let browsers keep them for ever. With a relay beside it the page can play against others. */
export async function writeDist(dist = join(root, 'dist'), hasRelay = false, from = origin()): Promise<void> {
  // By its name the download knows that it can play a match for all too (tools/host/plays.ts).
  const hosts = enginesThatHost(), rust = hosts ?? built('web')
  if (!rust && USUAL === 'rust') throw new Error('This page would be without the engine in Rust, and everybody would play the other one and not know it. See above how to get it.')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(dist)
  const write = async (name: string, file: string, names: Names, more: BuildOptions = {}): Promise<string> => {
    const { metafile } = await build({ ...settings(false, hasRelay, names, from), entryPoints: { [name]: file }, entryNames: '[name]-[hash]', metafile: true, minify: true, outdir: dist, ...more })
    return basename(Object.keys(metafile!.outputs).find(path => metafile!.outputs[path]!.entryPoint)!)
  }
  const writeProgram = (name: string, content: Uint8Array, ending = 'wasm'): string => {
    const file = `${name}-${hashOf(content)}.${ending}`
    writeFileSync(join(dist, file), content)
    return file
  }
  const drawing = built('drawpage'), crate = drawing && writeProgram('drawing', drawing[0]!)
  const own: Names = crate ? { crate, larger: await write('larger', ENTRIES.larger, {}), net: writeProgram('textures', readFileSync(NET), 'net'), art: await write('art', ENTRIES.art, {}) } : {}
  const names: Names = { ...own, search: await write('search', ENTRIES.search, {}), line: await write('line', ENTRIES.line, {}), waits: await write('waits', ENTRIES.waits, {}), alike: await write('alike', ENTRIES.alike, {}), picture: await write('picture', ENTRIES.picture, own) }
  if (rust) {
    Object.assign(names, { build: hashOf(rust[0]!), one: writeProgram('engine', rust[0]!), several: writeProgram(hosts ? 'plays' : 'threads', rust[1]!), helper: await write('helper', RUST_ENTRIES.helper, {}) })
    names.rust = await write('rust', RUST_ENTRIES.rust, names)
    if (hosts) names.host = await write('host', ENTRIES.host, {})
  }
  names.worker = await write('worker', ENTRIES.worker, names)
  // Its places are lines of the engine, and whoever changes one of them has still to be able to build the page: test/assold.test.ts says which it was.
  try { names.sold = await write('sold', ENTRIES.worker, own, { plugins: [asSold, oneByte] }) }
  catch (error) { console.warn(`This page plays the recordings of the program of 2005 as all others, and they come to another end: ${/.*has changed.*/.exec((error as Error).message)?.[0] ?? String(error)}`) }
  writeFileSync(join(dist, 'index.html'), html(ART, await write('page', ENTRIES.page, names), from))
  const stream = await write('stream', STREAM.script, {}, { target: 'chrome103' })
  writeFileSync(join(dist, 'stream.html'), readFileSync(STREAM.html, 'utf8').replace('src="stream.js"', `src="${stream}"`))
  writeFileSync(join(dist, APP), app())
  for (const text of TEXTS) cpSync(join(root, text), join(dist, text))
  const elsewhere = published(from)
  for (const [name, content] of [...mapFiles(), ...modelFiles(undefined, elsewhere && `${elsewhere}models/`), ...packFiles()]) writeFileSync(join(dist, name), content)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, port = '8000', games] = process.argv.slice(2)
  if (command === 'build') await writeDist()
  else if (command === 'serve') {
    await serve(Number(port), games, undefined, ART).then(({ address, ticket }) => console.log(ticket ? `${address}#${ticket}` : address), (error: NodeJS.ErrnoException) => {
      if (error.code !== 'EADDRINUSE') throw error
      console.error(`Another program has port ${port} already. Choose another one: pnpm start 8001`)
      process.exitCode = 1
    })
  }
  else throw new Error('usage: node tools/page.ts build | serve [PORT] [FOLDER]')
}
