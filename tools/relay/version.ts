// One version of the program: its page and its rooms. tools/relay.ts builds it, starts it and hands it the connections that are for it.
//
//   node tools/relay/version.ts build            writes dist/, and beside each file the same compressed
//   node tools/relay/version.ts try              starts it, loads the page and its scripts, and lets two players give orders in a room for five seconds
//   node tools/relay/version.ts serve SIGN [--proxy]   what tools/relay.ts starts. All codes of rooms and all addresses of files begin with SIGN

import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, get, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo, Socket } from 'node:net'
import { join } from 'node:path'
import { text } from 'node:stream/consumers'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, brotliCompressSync, constants, gzip, gzipSync } from 'node:zlib'
import { abreast } from '../../src/net/abreast.ts'
import { Client } from '../../src/net/client.ts'
import type { Count, FromVersion, ToVersion } from '../relay.ts'
import { household, visitor, Visitors } from './limits.ts'
import { Rooms } from './rooms.ts'
import { WebSocketLine } from './websocket.ts'

const dist = fileURLToPath(new URL('../../dist', import.meta.url))
const TYPES: { [ending: string]: string } = { js: 'text/javascript', md: 'text/plain; charset=utf-8', woff2: 'font/woff2' }

/** Connections of any kind. */
const CONNECTIONS = 6000

async function writeCompressed(): Promise<void> {
  const { writeDist } = await import('../page.ts')
  await writeDist(dist, true)
  await Promise.all(readdirSync(dist).filter(name => /\.(js|md)$/.test(name)).map(async name => {
    const content = readFileSync(join(dist, name))
    writeFileSync(join(dist, `${name}.br`), await promisify(brotliCompress)(content, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: content.length } }))
    writeFileSync(join(dist, `${name}.gz`), await promisify(gzip)(content, { level: 9 }))
  }))
}

// The page

interface Content {
  type: string
  isForEver: boolean
  plain: Buffer
  br?: Buffer
  gzip?: Buffer
}
class Page {
  /** All that is ever handed out, by its address. */
  private readonly contents = new Map<string, Content>()
  private readonly start: Content
  private readonly heads: { [name: string]: string }
  sent: number = 0

  constructor(sign: string) {
    const names = new Set(readdirSync(dist))
    const read = (name: string): Buffer | undefined => (names.has(name) ? readFileSync(join(dist, name)) : undefined)
    for (const name of names) {
      const type = TYPES[name.split('.').at(-1)!]
      if (type) this.contents.set(`/${sign}/${name}`, { type, isForEver: /-[A-Z0-9]{8}\.\w+$/.test(name), plain: read(name)!, br: read(`${name}.br`), gzip: read(`${name}.gz`) })
    }
    // Whoever follows the link of a room has its code for an address. The files lie below the sign.
    const html = read('index.html')!.toString().replace('<meta charset="utf-8">', `$&<base href="/${sign}/">`)
    const plain = Buffer.from(html)
    this.start = { type: 'text/html; charset=utf-8', isForEver: false, plain, br: brotliCompressSync(plain), gzip: gzipSync(plain) }
    const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map(([, script]) => `'sha256-${createHash('sha256').update(script!).digest('base64')}'`)
    this.heads = {
      'content-security-policy': `default-src 'none'; script-src 'self' ${scripts.join(' ')}; worker-src 'self'; connect-src 'self'; font-src 'self'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`,
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-resource-policy': 'same-origin',
      // The address of a room is for those who got it.
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    }
  }
  answer({ method, url = '', headers }: IncomingMessage, response: ServerResponse): void {
    // The next request may be for another version.
    response.shouldKeepAlive = false
    if (method !== 'GET' && method !== 'HEAD') return void response.writeHead(405, { allow: 'GET, HEAD' }).end()
    const path = url.replace(/\?.*/, '')
    const content = /^\/[a-z0-9]*$/i.test(path) ? this.start : this.contents.get(path)
    if (!content) return void response.writeHead(404, { 'cache-control': 'no-store' }).end()
    const coding = (['br', 'gzip'] as const).find(coding => content[coding] && new RegExp(`\\b${coding}\\b`).test(String(headers['accept-encoding'])))
    const body = coding ? content[coding]! : content.plain
    response.writeHead(200, {
      ...this.heads, 'content-type': content.type, 'content-length': body.length, vary: 'accept-encoding', ...(coding && { 'content-encoding': coding }),
      'cache-control': content.isForEver ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    if (method === 'HEAD') return void response.end()
    this.sent += body.length
    response.end(body)
  }
}

function versionServer(sign: string, isProxied: boolean): { server: Server; rooms: Rooms; page: Page } {
  const page = new Page(sign)
  const visitors = new Visitors()
  setInterval(() => visitors.forget(performance.now()), 60_000)
  let connections = 0
  const addressOf = ({ headers, socket }: IncomingMessage): string => household((isProxied && visitor(String(headers['x-forwarded-for'] ?? ''))) || (socket.remoteAddress ?? ''))
  /** Counts the connection until it ends, unless there are too many. */
  const comes = (request: IncomingMessage): boolean => {
    const address = addressOf(request)
    if (connections >= CONNECTIONS || !visitors.comes(address, performance.now())) return false
    connections += 1
    request.socket.once('close', () => {
      connections -= 1
      visitors.gone(address)
    })
    return true
  }
  const server = createServer({ headersTimeout: 10_000, requestTimeout: 15_000, connectionsCheckingInterval: 5000, maxHeaderSize: 16_384 }, (request, response) => {
    request.socket.setTimeout(30_000, () => request.socket.destroy())
    if (comes(request)) page.answer(request, response)
    else response.writeHead(429, { 'retry-after': '60', connection: 'close' }).end()
  })
  const rooms = new Rooms(sign, addressOf)
  rooms.take(server, comes)
  return { server, rooms, page }
}

// How it runs

const exit = (code = 0): void => process.exit(code)

function serve(sign: string, isProxied: boolean): void {
  const { server, rooms, page } = versionServer(sign, isProxied)
  const { relay } = rooms
  const say = (message: FromVersion): void => void process.send!(message)
  const count = (): Count => {
    const { user, system } = process.cpuUsage()
    const { up, down } = WebSocketLine.traffic
    const { rooms, players, watchers } = relay.counts
    return { rooms, players, watchers, memory: process.memoryUsage.rss(), processor: (user + system) / 1000, up, down: down + page.sent }
  }
  // It never listens itself, and only this makes it look for requests that do not end.
  server.emit('listening')
  process.on('disconnect', exit)
  // A fault with one player must not end the games of all others.
  process.on('uncaughtException', console.error)
  process.on('message', (message: ToVersion, socket?: Socket) => {
    if (message.kind === 'retire') relay.isRetired = true
    else if (message.kind === 'full') rooms.isShortOfMemory = message.is
    else if (message.kind === 'shrink') relay.endLargest()
    // It may have ended on its way.
    else if (socket) {
      socket.unshift(Buffer.from(message.head, 'latin1'))
      server.emit('connection', socket)
    }
  })
  setInterval(() => {
    say({ kind: 'count', count: count() })
    if (relay.isRetired && relay.counts.rooms === 0) exit()
  }, 5000)
  say({ kind: 'ready' })
}

async function tryOut(): Promise<void> {
  const sign = 'zz'
  const { server } = versionServer(sign, false)
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = `127.0.0.1:${(server.address() as AddressInfo).port}`
  // Not by fetch, whose large answers break off in some versions of Node when the server closes the connection behind them.
  const load = (path: string): Promise<string> => new Promise((resolve, reject) => {
    get(new URL(path, `http://${address}/${sign}/`), response => {
      if (response.statusCode !== 200) reject(new Error(`${path}: ${response.statusCode}`))
      else text(response).then(resolve, reject)
    }).once('error', reject)
  })
  const [, script] = /src="(page-\w+\.js)"/.exec(await load('/')) ?? []
  const [worker] = /worker-\w+\.js/.exec(await load(script!)) ?? []
  await load(worker!)
  const { status, stderr } = spawnSync(process.execPath, ['--check', join(dist, script!)], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`${script}: ${stderr}`)

  const now = (): number => performance.now()
  const enter = (code: string): Client => new Client({ connect: abreast(`ws://${address}/${sign}/line`), code, token: randomBytes(16), name: '' })
  const until = async (what: string, is: () => boolean): Promise<void> => {
    for (const end = now() + 10_000; !is(); await new Promise(resolve => setTimeout(resolve, 5))) {
      for (const player of players) player.step()
      if (now() > end) throw new Error(`no ${what}`)
    }
  }
  const host = enter('')
  const players = [host]
  await until('room', () => host.room !== null)
  const guest = enter(host.room!.code)
  players.push(guest)
  await until('second player', () => guest.room !== null)
  guest.tell({ kind: 'ready', is: true })
  await until('readiness', () => host.room!.seats[1]!.isReady)
  host.tell({ kind: 'start' })
  await until('game', () => players.every(player => player.setup !== null))
  for (const player of players) player.loaded(100)
  // Each writes down what the frames bring, and says a checksum of it.
  const seen = players.map(() => createHash('sha1'))
  let given = 0
  let come = 0
  await until(`frame ${TRIED}`, () => {
    for (const [i, player] of players.entries()) {
      for (let due = player.due(now(), 5); due > 0 && player.progress.ran < TRIED; --due) {
        const frame = player.progress.ran + 1
        for (const entry of player.take(frame)!) {
          seen[i]!.update(`${frame} ${entry.slot} ${'bytes' in entry ? entry.bytes : entry.change}\n`)
          if (i === 0) come += 1
        }
        player.ran(frame, frame % 50 === 0 ? seen[i]!.copy().digest().readUInt32LE() : null)
        if (frame % 10 !== i || frame > TRIED - 50) continue
        player.send(randomBytes(20 + frame))
        given += 1
      }
    }
    return players.every(player => player.progress.ran === TRIED)
  })
  const [a, b] = seen.map(hash => hash.digest('hex'))
  if (a !== b || players.some(player => player.events().some(({ kind }) => kind === 'differs'))) throw new Error('the two players have not got the same')
  if (come !== given) throw new Error(`${come} of ${given} orders have come`)

  // The worker's script has the whole engine in it, and a wrong order of its files shows only when it begins. Without WebGL it says that it cannot draw, and waits.
  Object.assign(globalThis, { self: globalThis, addEventListener() {}, postMessage() {}, OffscreenCanvas: class { getContext(): null { return null } } })
  await import(pathToFileURL(join(dist, worker!)).href)
  exit()
}
/** Five seconds. */
const TRIED = 150

const [command, sign = ''] = process.argv.slice(2)
if (command === 'build') await writeCompressed()
else if (command === 'try') await tryOut()
else if (command === 'serve' && /^[a-z0-9]{2}$/.test(sign) && process.send) serve(sign, process.argv.includes('--proxy'))
else throw new Error('usage: node tools/relay/version.ts build | try')
