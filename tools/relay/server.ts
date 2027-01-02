// The page and the rooms of one version of the program as a web server. version.ts and tools/host start it, each in its own way.

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { isOfRoom } from '../../src/net/words.ts'
import { Before, household, NameServer, Unread, visitor, Visitors } from './limits.ts'
import { type Body, hasModelsElsewhere, held, isModel, isPacked, modelsAt, OnDisk, pack, type Way, WAYS } from './packed.ts'
import { Rooms, type RoomsOptions } from './rooms.ts'

const TYPES: { [ending: string]: string } = { js: 'text/javascript', md: 'text/plain; charset=utf-8', woff2: 'font/woff2', json: 'application/json', ini: 'text/plain; charset=utf-8', wasm: 'application/wasm', glb: 'model/gltf-binary', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', webmanifest: 'application/manifest+json' }

/** With them a page may share memory between its workers, which the engine in Rust needs for its threads: nobody else has a part in it. */
export const ALONE = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' }

const POLICY = 'content-security-policy'

/**
 * What the start page asks before it loads the game: /SIGN/room/CODE (src/browser/page/entry.ts). The answer is a word, how many can play there, and whether somebody is missing in the match there whom he could be. With a name in its head, whoever
 * asks says that he was playing by this name, and the answer says what has become of that (src/net/claims.ts). `seat` is the word with which he comes into the room.
 */
export const ENTRY = /^\/[a-z0-9]{1,8}\/room\/[a-z0-9]{1,40}$/

/** Connections of any kind. Whoever sits at the machine itself always gets in. */
const CONNECTIONS = 6000

interface Content {
  type: string
  isForEver: boolean
  plain: Body
  br?: Body
  gzip?: Body
}
const CODINGS = Object.keys(WAYS) as Way[]
/** As https://name. */
export interface Addresses {
  /** Another relay stands by there (twin.ts), and has the same page. */
  second?: string
  /** That of this relay, where a web server with a name of its own leads to it. The lines of the page go there, so that no order takes the longer way, and nobody notices when that server dies. */
  own?: string
  /** That name, for the links that are given away. */
  name?: string
}
/** The files of a folder that tools/page.ts has written. */
export class Page {
  /** All that is ever handed out, by its address. */
  private readonly contents = new Map<string, Content>()
  private readonly start: Content
  /** The window of a stream (docs/streaming.md) */
  private readonly stream: Content
  private readonly streamPath: string
  private readonly heads: { [name: string]: string }
  sent: number = 0
  /** Another server that the page of a browser on this very machine may ask. */
  beside = ''
  /** The addresses of the set of enlarged pictures. */
  readonly art: string[]
  /** Our own models lie at a second address too (tools/page.ts), so nobody from outside gets them over this line. */
  private readonly hasModelsElsewhere: boolean

  /** `head` comes into the head of the page. `art` is one more address of enlarged pictures, before the others. */
  constructor(dist: string, sign: string, head = '', art = '', { second = '', own = '', name = '' }: Addresses = {}) {
    const names = new Set(readdirSync(dist))
    const find = (name: string): Body | undefined => (names.has(name) ? new OnDisk(join(dist, name), statSync(join(dist, name)).size) : undefined)
    for (const name of names) {
      if (/\.(html|br|gz)$/.test(name)) continue
      const type = TYPES[name.split('.').at(-1)!] ?? 'application/octet-stream'
      this.contents.set(`/${sign}/${name}`, { type, isForEver: /-[A-Z0-9]{8}\.\w+$/.test(name), plain: find(name)!, br: find(`${name}.br`), gzip: find(`${name}.gz`) })
    }
    // The files lie below the sign, and the page, where the app begins, does not.
    const app = 'app.webmanifest'
    if (names.has(app)) this.contents.set(`/${sign}/${app}`, { type: TYPES.webmanifest!, isForEver: false, plain: held(Buffer.from(readFileSync(join(dist, app), 'utf8').replaceAll('"./"', '"/"'))) })
    /** Where the same files lie, and lines may go. */
    const others = [own, second].filter(Boolean)
    const metas = Object.entries({ second, own, name }).map(([what, address]) => (address ? `<meta name="${what}" content="${address}">` : '')).join('')
    head += metas
    if (others.length > 0) {
      const keeper = readFileSync(new URL('keeper.js', import.meta.url), 'utf8').replace('%OTHERS%', others.join(' '))
      this.contents.set(`/${sign}/keeper.js`, { type: TYPES.js!, isForEver: false, plain: held(Buffer.from(keeper)) })
      head += `<script>if ('${others.join(' ')}' !== location.origin) navigator.serviceWorker?.register('/${sign}/keeper.js', { scope: '/' }).catch(console.warn)</script>`
    }
    // Whoever follows the link of a room has its code for an address. The files lie below the sign.
    const written = readFileSync(join(dist, 'index.html'), 'utf8').replace('<meta charset="utf-8">', `$&<base href="/${sign}/">${head}`)
    this.hasModelsElsewhere = hasModelsElsewhere(dist)
    this.art = /<meta name="art" content="([^"]+)"/.exec(written)?.[1]!.split(' ') ?? []
    const html = art && this.art.length > 0 ? written.replace('<meta name="art" content="', `$&${art} `) : written
    this.start = { type: 'text/html; charset=utf-8', isForEver: false, plain: held(Buffer.from(html)) }
    const window = join(dist, 'stream.html')
    this.stream = { type: 'text/html; charset=utf-8', isForEver: false, plain: held(Buffer.from((names.has('stream.html') ? readFileSync(window, 'utf8') : '').replace('<meta charset="utf-8">', `$&${metas}`))) }
    this.streamPath = `/${sign}/stream`
    void this.pack().catch(console.error)
    const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map(([, script]) => `'sha256-${createHash('sha256').update(script!).digest('base64')}'`)
    this.heads = {
      // Enlarged pictures come from elsewhere, by a worker without an address of its own (src/browser/page/art.ts), and so do our own models.
      [POLICY]: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' ${scripts.join(' ')}; worker-src 'self' data:; connect-src ${[...new Set(["'self'", ...[...this.art, ...modelsAt(dist)].map(address => new URL(address).origin), ...others.flatMap(address => [address, address.replace(/^http/, 'ws')])])].join(' ')}; font-src 'self'; manifest-src 'self'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; base-uri 'self'; form-action 'none'; frame-ancestors 'none'`,
      ...ALONE,
      // The address of a room is for those who got it.
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      // For keeper.js.
      ...(others.length > 0 && { 'service-worker-allowed': '/' }),
    }
  }
  /** What the builder of the page has not packed: all of it in the small program for an evening at home. Until it is done a file goes out as it is. One after the other, and it stays in memory. */
  private async pack(): Promise<void> {
    for (const [name, content] of [['/index.html', this.start] as const, ['/stream.html', this.stream] as const, ...this.contents]) {
      if (content.br || isPacked(name) || this.isElsewhere(name)) continue
      for (const coding of CODINGS) content[coding] = held(await pack(name, coding, await content.plain.read()))
    }
  }
  /** No guest from outside gets it here. */
  private isElsewhere(path: string): boolean { return this.hasModelsElsewhere && isModel(path.slice(path.lastIndexOf('/') + 1)) }
  answer(request: IncomingMessage, response: ServerResponse): void {
    const { method, url = '', headers } = request
    // The next request may be for another version.
    response.shouldKeepAlive = false
    if (method !== 'GET' && method !== 'HEAD') return void response.writeHead(405, { allow: 'GET, HEAD' }).end()
    const path = url.replace(/\?.*/, '')
    const content = isOfRoom(path) ? this.start : path === this.streamPath ? this.stream : this.contents.get(path)
    if (!content || this.isElsewhere(path) && !isNear(request)) return void response.writeHead(404, { 'cache-control': 'no-store' }).end()
    const coding = CODINGS.find(coding => content[coding] && new RegExp(`\\b${coding}\\b`).test(String(headers['accept-encoding'])))
    const body = coding ? content[coding]! : content.plain
    const hasBeside = this.beside !== '' && isFromHere(request)
    response.writeHead(200, {
      ...this.heads, ...(hasBeside && { [POLICY]: this.heads[POLICY]!.replace("connect-src 'self'", `$& ${this.beside}`) }), 'content-type': content.type, 'content-length': body.size, vary: 'accept-encoding', ...(coding && { 'content-encoding': coding }),
      // The next time it stands beside another one, and a script that a browser has kept would still have the old one in its head.
      'cache-control': content.isForEver && !hasBeside ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    if (method === 'HEAD') return void response.end()
    this.sent += body.size
    body.read().then(bytes => response.end(bytes), (error: unknown) => {
      console.error(error)
      response.destroy()
    })
  }
}

export const isLoopback = (address: string): boolean => /^(::ffff:)?127\.|^::1$/.test(address)
/** Whether a browser on this very machine asks, and not somebody who comes through a proxy on it. */
export const isFromHere = ({ headers, socket }: IncomingMessage): boolean =>
  isLoopback(socket.remoteAddress ?? '') && headers['x-forwarded-for'] === undefined && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(headers.host ?? '')

/** For the head of a page whose server has no list of rooms (src/browser/page/room.ts). */
export const NO_LIST = '<meta name="no-list">'
/** For the head of a page whose server has machines that play for all: its rooms can have Anti-maphack. */
export const HAS_MACHINES = '<meta name="machines">'
/** The same where a room has one only for a word that the host has (src/browser/page/pass.ts). */
export const HAS_MACHINES_FOR_PASS = '<meta name="machines" content="pass">'
/** The same where the host plays on the very computer that plays the match for all: he could see everything. */
export const HAS_OWN_MACHINE = '<meta name="machines" content="own">'
/** For the head of a page whose rooms can have the page of a player play their match (pages.ts). */
export const PAGES_PLAY = '<meta name="pages-play">'
/** Somebody in the same house, whose packets do not go over its line to the outside. Who comes from this machine and asks for another name has been led here by a tunnel. */
export const isNear = (request: IncomingMessage): boolean =>
  isFromHere(request) || request.headers['x-forwarded-for'] === undefined && /^((::ffff:)?(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)|f[c-e])/i.test(request.socket.remoteAddress ?? '')

export interface ServerOptions extends Pick<RoomsOptions, 'hasList' | 'tell' | 'pages'> {
  sign: string
  /** Whoever comes from this machine may be a proxy, which says who has come to it. */
  isProxied: boolean
  /** So many lines at once has an address behind a proxy that does not carry many itself. */
  linesBehindProxy?: number
  /** https://NAME, by which people come over a server that only leads here (Addresses.name). */
  name?: string
  connections?: number
  /** Whoever sits at this machine. Hears of every request. */
  isHere?: (request: IncomingMessage) => boolean
  /** Hears once when all guests come from one address, and why. */
  tellShared?: (why: string) => void
  /** Is asked before the page, and says whether it has taken the request. */
  answer?: (request: IncomingMessage, response: ServerResponse) => boolean
}
export function relayServer(page: Page, { sign, isProxied, linesBehindProxy, name = '', connections: most = CONNECTIONS, isHere = isFromHere, tellShared = () => {}, answer = () => false, ...list }: ServerOptions): { server: Server; rooms: Rooms } {
  const nameServer = new NameServer(name), visitors = new Visitors(), unread = new Unread(), before = new Before()
  setInterval(() => visitors.forget(performance.now()), 60_000).unref()
  let connections = 0
  const behindProxy = ({ headers, socket: { remoteAddress = '' } }: IncomingMessage): string => isProxied && isLoopback(remoteAddress) ? visitor(String(headers['x-forwarded-for'] ?? ''), nameServer.has) : ''
  const addressOf = (request: IncomingMessage): string => household(behindProxy(request) || (request.socket.remoteAddress ?? ''))
  /** Counts the connection until it ends, unless there are too many. */
  const comes = (request: IncomingMessage): boolean => {
    const address = addressOf(request), isOwner = isHere(request)
    unread.said(request.socket)
    if (before.shared === '') {
      const { headers, socket: { remoteAddress = '' } } = request, forwarded = String(headers['x-forwarded-for'] ?? ''), named = visitor(forwarded)
      // Whoever looks from this machine after the page by its public name has a name too, this machine's own: the proxy is not silent then.
      before.comes(household(remoteAddress), isLoopback(remoteAddress), named, isFromHere(request) || forwarded !== '' && named === '', isProxied)
      if (before.shared !== '') tellShared(before.shared)
    }
    if (connections >= most && !isOwner || !visitors.comes(address, performance.now(), behindProxy(request) ? linesBehindProxy : undefined)) return false
    connections += 1
    request.socket.once('close', () => {
      connections -= 1
      visitors.gone(address)
    })
    return true
  }
  const server = createServer({ headersTimeout: 10_000, requestTimeout: 15_000, connectionsCheckingInterval: 5000, maxHeaderSize: 16_384 }, (request, response) => {
    request.socket.setTimeout(30_000, () => request.socket.destroy())
    // A page of these may have from here what it does not get there any more (keeper.js).
    if (list.pages?.includes(request.headers.origin ?? '')) response.setHeader('access-control-allow-origin', request.headers.origin!).setHeader('access-control-expose-headers', '*')
    if (!comes(request)) {
      // Somebody reads it who has opened a link, and his browser asks again by itself.
      const isLink = isOfRoom(request.url!.replace(/\?.*/, ''))
      response.writeHead(429, { 'retry-after': '60', connection: 'close', ...(isLink && { refresh: '30', 'content-type': 'text/plain' }) }).end(isLink ? 'Too many visitors at once. This page tries again in half a minute.' : '')
    } else if (ENTRY.test(request.url!)) {
      response.shouldKeepAlive = false
      response.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end(rooms.entryFor(request))
    } else if (!answer(request, response)) page.answer(request, response)
  })
  // No line is used twice. What somebody asks behind his first question gets a short no.
  server.maxRequestsPerSocket = 1
  server.on('connection', line => unread.comes(line, isLoopback(line.remoteAddress ?? '') ? null : household(line.remoteAddress ?? '')))
  const rooms = new Rooms({ sign, addressOf, isOwner: isHere, isNear, ...list })
  rooms.take(server, comes)
  return { server, rooms }
}
