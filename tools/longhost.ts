// The program of somebody who hosts (tools/host.ts build --unchecked comes first), over many hours with many rooms: invented players come, play one match after the other, go, and others come, and it is watched from outside what that does to it.
//
//   node tools/longhost.ts [--hours 12] [--rooms 12] [--players 8] [--match 60] [--matches 3] [--lookers 20] [--sample 60] [--asleep 0]
//
// --match: seconds of a game, --matches: so many in a room until all go and make another one, which is an evening of theirs. So half an hour holds as many rooms, games, visits and recordings as an evening of twelve.
// --asleep 700: once, after a third of the time, the program stands still for so many seconds, as on a laptop whose lid is shut. All games have to go on behind it.
// Each line: minutes, megabytes of the program, its open files, hundredths of a processor, rooms on its disk, milliseconds from an order to its frame: middle / 99 of 100 / longest.

import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { abreast } from '../src/net/abreast.ts'
import { Client } from '../src/net/client.ts'
import { Looker } from '../src/net/looker.ts'
import { GAME, LISTED } from '../src/net/protocol.ts'
import { webSocket } from '../src/net/websocket.ts'

const { values } = parseArgs({ options: {
  hours: { type: 'string', default: '12' }, rooms: { type: 'string', default: '12' }, players: { type: 'string', default: '8' }, match: { type: 'string', default: '60' }, matches: { type: 'string', default: '3' }, lookers: { type: 'string', default: '20' },
  sample: { type: 'string', default: '60' }, asleep: { type: 'string', default: '0' }, port: { type: 'string', default: '18090' }, orders: { type: 'string', default: '2' },
} })
const [hours, rooms, players, match, matches, lookers, sample, orders, asleep] = [values.hours, values.rooms, values.players, values.match, values.matches, values.lookers, values.sample, values.orders, values.asleep].map(Number) as [number, number, number, number, number, number, number, number, number]
const now = (): number => performance.now()
const pause = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))
const end = now() + hours * 3600_000

// Each player comes from a house of his own, as the relay believes a tunnel on its machine.
globalThis.WebSocket = class extends WebSocket { constructor(address: string) { super(address, { headers: { 'x-forwarded-for': houses.next().value } } as never) } } as typeof WebSocket
const houses = (function* (): Generator<string, never> { for (let i = 0; ; i++) yield `10.${i >> 16 & 255}.${i >> 8 & 255}.${i & 255}` })()

const folder = mkdtempSync(join(tmpdir(), 'longhost-'))
cpSync(fileURLToPath(new URL('../build/host', import.meta.url)), folder, { recursive: true })
const host = spawn('sh', [join(folder, 'host.sh'), '--no-page', '--port', values.port], { stdio: ['pipe', 'pipe', 'inherit'] })
process.on('exit', () => {
  host.kill()
  rmSync(folder, { recursive: true, force: true })
})
const faults = new Map<string, number>()
const fault = (what: string): void => {
  const count = (faults.get(what) ?? 0) + 1
  faults.set(what, count)
  if (count === 1) console.log(`FAULT ${what}`)
}
host.on('exit', code => {
  console.log(`THE PROGRAM HAS ENDED with ${code}`)
  process.exit(1)
})
const address = await new Promise<string>(resolve => createInterface(host.stdout).on('line', line => { const [link] = /http:\/\/[^\s/]+/.exec(line) ?? []; if (link) resolve(link.replace(/\/\/[^:]+/, '//127.0.0.1')) }))
const page = new URL('/go/', address), line = new URL('line', page).href.replace(/^http/, 'ws')

// The players

const clients = new Set<Client>()
/** Of those who play now: when each order went that has not come back yet. */
const sent = new Map<Client, number[]>()
let delays: number[] = []
const count = { rooms: 0, games: 0, pages: 0, recordings: 0 }
let at = now(), stood = 0
setInterval(() => {
  const time = now(), share = (time - at) / 1000 * orders
  stood = Math.max(stood, time - at)
  at = time
  for (const client of clients) {
    client.step()
    for (const event of client.events()) if (event.kind === 'closed' || event.kind === 'differs') fault(`${event.kind}: ${JSON.stringify(event)}`)
    if (!client.setup) continue
    for (let frames = client.due(time, 10); frames > 0; --frames) {
      const frame = client.progress.ran + 1
      for (const entry of client.take(frame) ?? []) {
        if (entry.slot !== client.slot || !('bytes' in entry)) continue
        const from = sent.get(client)?.shift()
        if (from !== undefined && from === from) delays.push(time - from)
      }
      client.ran(frame, frame % 100 === 0 ? frame : null)
    }
    const mine = sent.get(client)
    if (!mine || client.progress.ran === 0 || Math.random() >= share) continue
    mine.push(time)
    client.send(randomBytes(8 + Math.random() * 40))
  }
}, 4)
async function until(what: string, is: () => boolean, seconds = 60, isOver = (): boolean => false): Promise<boolean> {
  for (const last = now() + seconds * 1000; !is(); await pause(50)) {
    if (now() < last && !isOver()) continue
    fault(`no ${what} after ${seconds} s`)
    return false
  }
  return true
}
/** As the browser of a guest: the page, and its scripts. */
async function visit(): Promise<void> {
  const headers = { 'x-forwarded-for': houses.next().value }
  const html = await (await fetch(address, { headers })).text(), script = /src="(page-[\w-]+\.js)"/.exec(html)?.[1]
  if (!script) return fault('a page without a script')
  const text = await (await fetch(new URL(script, page), { headers })).text()
  for (const name of new Set(text.match(/\b(?:worker|picture)-\w{8}\.js/g))) await (await fetch(new URL(name, page), { headers })).arrayBuffer()
  count.pages++
}
/** As src/browser/page/recording.ts: a whole game of its length, which begins as every recording does. */
async function record(token: Uint8Array, game: string, frames: number): Promise<void> {
  const recording = Buffer.concat([Buffer.from('GENREP'), Buffer.alloc(12), randomBytes(200_000)])
  recording.writeUInt32LE(frames, 14)
  const headers = { seat: Buffer.from(token).toString('hex'), winners: '' }, place = new URL(`recording/${game}`, page)
  if ((await fetch(`${place}?frames=${frames}`, { headers })).status !== 200) return
  const { status } = await fetch(place, { method: 'POST', headers, body: gzipSync(recording) })
  if (status === 204) count.recordings++
  else fault(`a recording is answered with ${status}`)
}

/** One room after the other, each with so many games. */
async function play(number: number): Promise<void> {
  await pause(number * 700)
  while (now() < end) {
    const tokens = Array.from({ length: players }, () => new Uint8Array(randomBytes(16)))
    const enter = (code: string, who: number): Client => {
      const client = new Client({ connect: abreast(line), code, token: tokens[who]!, name: `Player ${who}` })
      clients.add(client)
      return client
    }
    const all = [enter('', 0)], host = all[0]!
    if (await until('room', () => host.room !== null, 60, () => host.closed !== null)) {
      count.rooms++
      const { code } = host.room!
      for (const [name, value] of [['map', 'Maps\\A map\\A map.map'], ['rules', '1'], [LISTED, 'zerohour']] as const) host.tell({ kind: 'set', place: GAME, name, value })
      for (let who = 1; who < players; who++) {
        await visit().catch(error => fault(`a page does not come: ${error}`))
        all.push(enter(code, who))
      }
      for (let n = 0; n < matches && now() < end; n++) {
        let said = 0
        const isReady = await until('players who are ready', () => {
          if (now() - said > 1000) {
            said = now()
            for (const one of all.slice(1)) if (one.room?.phase === 'room' && !one.room.seats.find(({ place }) => place === one.room!.me)?.isReady) one.ready()
          }
          return host.room!.phase === 'room' && host.room!.seats.filter(({ isReady }) => isReady).length === players - 1
        })
        if (!isReady) break
        const last = host.room!.game
        host.tell({ kind: 'start', isWithout: false })
        if (!await until('game', () => all.every(({ setup }) => setup !== null && setup.game !== last))) break
        for (const one of all) {
          one.loaded(100)
          sent.set(one, [])
        }
        // One line is lost in each game and comes back.
        const from = now(), played = (part: number): Promise<boolean> => until('end of a game', () => host.progress.ran >= match * 30 * part, match * 2 + asleep + 60)
        if (!await played(0.5)) break
        all[1 + Math.floor(Math.random() * (players - 1))]!['line']?.close()
        await pause(Math.min(8000, match * 250))
        // All have waited for him meanwhile, which says nothing of the relay.
        for (const one of all) sent.set(one, sent.get(one)!.map(() => NaN))
        if (!await played(1)) break
        if (asleep === 0 && now() - from > match * 1500 + 8000) fault('a game goes slower than it should')
        const { ran } = host.progress
        await Promise.all([0, 1].map(who => record(tokens[who]!, `${code}/${host.setup!.game}`, ran + who).catch(error => fault(`a recording does not go: ${error}`))))
        count.games++
        for (const one of all) {
          sent.delete(one)
          one.leave()
        }
        await pause(1500)
      }
    }
    for (const one of all) {
      one.quit()
      clients.delete(one)
      sent.delete(one)
    }
    await pause(1000)
  }
}

// What is seen from outside

const processOf = (): number => {
  // sh has made way for Node.js.
  return host.pid!
}
const ticks = (): number => {
  const stat = readFileSync(`/proc/${processOf()}/stat`, 'utf8'), parts = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
  return Number(parts[11]) + Number(parts[12])
}
interface Sample { minutes: number; megabytes: number; files: number; delay: number }
const samples: Sample[] = []
const keptRooms = (): number => { const place = join(folder, 'program/rooms', values.port); return existsSync(place) ? readdirSync(place).filter(name => name.endsWith('.room')).length : 0 }

const begun = now(), looking = Array.from({ length: lookers }, () => new Looker(webSocket(line.replace(/line$/, 'rooms'))))
setInterval(() => looking.forEach(one => one.step()), 100)
let used = ticks(), usedAt = now()
const look = (): void => {
  const sorted = delays.sort((a, b) => a - b), part = (of: number): number => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(of * sorted.length))] ?? NaN)
  delays = []
  const status = readFileSync(`/proc/${processOf()}/status`, 'utf8'), megabytes = Math.round(Number(/^VmRSS:\s+(\d+)/m.exec(status)![1]) / 1000), files = readdirSync(`/proc/${processOf()}/fd`).length
  const time = now(), spent = ticks()
  samples.push({ minutes: (time - begun) / 60_000, megabytes, files, delay: part(0.99) })
  console.log(`${((time - begun) / 60_000).toFixed(1)} min: ${megabytes} MB, ${files} files, ${((spent - used) / (time - usedAt) * 1000).toFixed(1)} % of a processor, ${keptRooms()} rooms on the disk; ${part(0.5)} / ${part(0.99)} / ${part(1)} ms (this program stood ${Math.round(stood)}); so far ${count.rooms} rooms, ${count.games} games, ${count.pages} pages, ${count.recordings} recordings`)
  ;[used, usedAt, stood] = [spent, time, 0]
}
const looks = setInterval(look, sample * 1000)
if (asleep > 0) setTimeout(async () => {
  host.kill('SIGSTOP')
  await pause(asleep * 1000)
  const before = count.games
  host.kill('SIGCONT')
  console.log(`it has slept for ${asleep} s`)
  await until('game that goes on behind the sleep', () => count.games >= before + rooms, match * 4 + 120)
}, hours * 1200_000)
await Promise.all(Array.from({ length: rooms }, (_, number) => play(number)))
clearInterval(looks)
await pause(5000)
look()
// Of the first part the beginning does not count, in which everything comes for the first time.
const middle = (list: Sample[], what: 'megabytes' | 'files' | 'delay'): number => list.map(one => one[what]).sort((a, b) => a - b)[list.length >> 1] ?? NaN
const third = Math.floor(samples.length / 3), first = samples.slice(Math.floor(third / 2), third + 1), last = samples.slice(-third - 1, -1)
console.log(`from the first third to the last: ${(['megabytes', 'files', 'delay'] as const).map(what => `${what} ${middle(first, what)} -> ${middle(last, what)}`).join(', ')}; behind the end ${keptRooms()} rooms on the disk`)
console.log(`${faults.size} faults${[...faults].map(([what, count]) => `\n  ${count} times: ${what}`).join('')}`)
process.exit(faults.size > 0 ? 1 : 0)
