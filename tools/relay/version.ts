// One version of the program: its page and its rooms. tools/relay.ts builds it, starts it and hands it the connections that are for it.
//
//   node tools/relay/version.ts build            writes dist/, and beside each file the same compressed
//   node tools/relay/version.ts try              starts it, loads the page and its scripts, and lets two players give orders in a room for five seconds
//   node tools/relay/version.ts serve SIGN FOLDER [options]   what tools/relay.ts starts. All codes of rooms and all addresses of files begin with SIGN, and running games are kept in FOLDER

import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { AddressInfo, Socket } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'
import { type Count, Front, type FromVersion, type ToVersion } from '../relay.ts'
import { namedMachines } from './machines.ts'
import { NativeReferees } from './referee.ts'
import { HAS_MACHINES, NO_LIST, Page, relayServer } from './server.ts'
import { Disk } from './shelf.ts'
import { tryPage } from './trial.ts'
import { WebSocketLine } from './websocket.ts'

const dist = fileURLToPath(new URL('../../dist', import.meta.url))

async function writeCompressed(): Promise<void> {
  const { writeDist } = await import('../page.ts')
  await writeDist(dist, true)
  await Promise.all(readdirSync(dist).filter(name => /\.(js|md|wasm)$/.test(name)).map(async name => {
    const content = readFileSync(join(dist, name))
    writeFileSync(join(dist, `${name}.br`), await promisify(brotliCompress)(content, { params: { [constants.BROTLI_PARAM_SIZE_HINT]: content.length } }))
    writeFileSync(join(dist, `${name}.gz`), await promisify(gzip)(content, { level: 9 }))
  }))
}

// How it runs

const exit = (code = 0): void => process.exit(code)

/** The origin that stands behind this word: https://name */
function originIn(words: readonly string[], word: string): string {
  const address = words.find(other => other.startsWith(word))?.slice(word.length)
  return address ? new URL(address).origin : ''
}
function serve(sign: string, shelf: string, words: readonly string[]): void {
  const isProxied = words.includes('--proxy'), hasList = !words.includes('--no-list'), first = originIn(words, '--first='), second = originIn(words, '--second='), { MACHINES_KEY: key = '' } = process.env
  const say = (message: FromVersion): void => void process.send!(message)
  const machines = namedMachines(), { REFEREE: referee } = process.env
  const page = new Page(dist, sign, `${hasList ? '' : NO_LIST}${machines ? HAS_MACHINES : ''}`, '', second)
  const { server, rooms } = relayServer(page, { sign, isProxied, hasList, first, tell: rooms => say({ kind: 'rooms', rooms }), tellShared: why => say({ kind: 'shared', why }) })
  const { relay } = rooms
  if (machines) rooms.letPlay(machines)
  if (referee) rooms.letJudge(new NativeReferees(Number(referee)))
  const count = (): Count => {
    const { user, system } = process.cpuUsage()
    const { up, down } = WebSocketLine.traffic
    const { rooms, players, watchers } = relay.counts
    return { rooms, players, watchers, memory: process.memoryUsage.rss(), processor: (user + system) / 1000, up, down: down + page.sent }
  }
  // A relay that is older than this version names no folder.
  const disk = shelf === '' || shelf.startsWith('--') ? null : new Disk(shelf)
  const sayStanding = (count: number): void => void (count > 0 && console.log(`${sign}: ${count} rooms stand again`))
  // Who comes before the second one has answered waits, for some seconds at most.
  if (disk && second) void rooms.keepAsFirst(disk, second, key).then(sayStanding)
  else if (disk) sayStanding(first ? rooms.keepAsSecond(disk, key) : rooms.keepIn(disk))
  // It never listens itself, and only this makes it look for requests that do not end.
  server.emit('listening')
  process.on('disconnect', exit)
  // A fault with one player must not end the games of all others.
  process.on('uncaughtException', console.error)
  process.on('message', (message: ToVersion, socket?: Socket) => {
    if (message.kind === 'retire') relay.isRetired = true
    else if (message.kind === 'full') rooms.isShortOfMemory = message.is
    else if (message.kind === 'shrink') relay.endLargest()
    else if (message.kind === 'rooms') rooms.listing?.hear(message.from, message.rooms)
    else if (message.kind === 'look') say({ kind: 'seen', seen: rooms.seen })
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

/** Stands on a port of its own, so that the running one notices nothing, and behind the front of this version, since that one runs too as soon as the service starts again. */
async function tryOut(): Promise<void> {
  setTimeout(() => {
    console.error('Error: no answer for a minute')
    exit(1)
  }, 60_000)
  const front = new Front([], () => fileURLToPath(new URL('../..', import.meta.url)))
  await front.start('0'.repeat(40))
  await new Promise<void>(resolve => front.server.listen(0, '127.0.0.1', resolve))
  front.look()
  await tryPage(`http://127.0.0.1:${(front.server.address() as AddressInfo).port}/`, dist)
  exit()
}

const [command, sign = '', shelf = ''] = process.argv.slice(2)
if (command === 'build') await writeCompressed()
else if (command === 'try') await tryOut()
else if (command === 'serve' && /^[a-z0-9]{2}$/.test(sign) && process.send) serve(sign, shelf, process.argv)
else throw new Error('usage: node tools/relay/version.ts build | try')
