// Many games of invented players over a relay, to see what they cost it and how even its line is.
//
//   node tools/relay/load.ts ADDRESS [--rooms 1] [--players 8] [--seconds 60] [--orders 2] [--processes 1] [--crowd] [--single]
//   node tools/relay/load.ts ADDRESS --players 64 --states 4 [--back] [--end]
//   node tools/relay/load.ts ADDRESS --lookers 1000 [--rooms 200] [--seconds 60] [--changes 10]
//
// The second line: each engine has a state of so many MB, of which the relay asks one for each minute, and with --back the host goes back in the middle of the time: how long it takes until all play again. With --end the host ends the match, and they play a second one.
// The third line is for the list of open rooms: so many look at it, the rooms are in it, and nobody plays in them. So many times in a second somebody comes into one of them or goes.
// ADDRESS is that of the page, --orders is for each player in a second. A door that wants a cookie gets the one in COOKIE. --crowd: each player comes from an address of their own, as a relay with --proxy believes it. --single: over one WebSocket and not over several side by side.

import { fork, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { parseArgs } from 'node:util'
import { abreast } from '../../src/net/abreast.ts'
import { Client, type Connect } from '../../src/net/client.ts'
import { Looker } from '../../src/net/looker.ts'
import { GAME, LISTED } from '../../src/net/protocol.ts'
import { USUAL_SLOTS } from '../../src/net/protocol.ts'
import { webSocket } from '../../src/net/websocket.ts'

const { positionals: [page], values } = parseArgs({
  allowPositionals: true, options: {
    rooms: { type: 'string', default: '1' }, players: { type: 'string', default: '8' }, seconds: { type: 'string', default: '60' }, orders: { type: 'string', default: '2' }, processes: { type: 'string', default: '1' },
    lookers: { type: 'string', default: '0' }, changes: { type: 'string', default: '10' }, crowd: { type: 'boolean', default: false }, single: { type: 'boolean', default: false }, states: { type: 'string', default: '0' }, back: { type: 'boolean', default: false }, end: { type: 'boolean', default: false }, part: { type: 'boolean', default: false },
  },
})
if (!page) throw new Error('usage: node tools/relay/load.ts ADDRESS [--rooms N] [--players N] [--seconds N] [--orders N] [--processes N]')
const [rooms, players, seconds, orders, processes] = [values.rooms, values.players, values.seconds, values.orders, values.processes].map(Number) as [number, number, number, number, number]
const { COOKIE } = process.env
const now = (): number => performance.now()
const pause = (time: number): Promise<void> => new Promise(resolve => setTimeout(resolve, time))

interface Report {
  /** Milliseconds from an order to the frame in which it counts, and from one packet of a player to the next. */
  delays: number[]
  gaps: number[]
  /** The longest gap in each minute. */
  longest: number[]
  /** Bytes and packets, without the heads of WebSocket, TLS and TCP. */
  up: { bytes: number; packets: number }
  down: { bytes: number; packets: number }
  broken: number
  /** Seconds from the host's click until all were in the game that goes on, and how many have taken the state for it. */
  back: { seconds: number; took: number } | null
  /** So many seconds from the host's word until all were in the room again, and from his next start until all played. */
  end: { room: number; next: number } | null
}

/** The address of the line of a room, as the page would open it. Each connection may come from another address. */
async function findLine(): Promise<string> {
  const headers = (): { [name: string]: string } => ({ ...(COOKIE && { cookie: COOKIE }), ...(values.crowd && { 'x-forwarded-for': `10.${[...randomBytes(3)].join('.')}` }) })
  globalThis.WebSocket = class extends WebSocket { constructor(address: string) { super(address, { headers: headers() } as never) } } as typeof WebSocket
  const html = await (await fetch(page!, { headers: headers() })).text()
  const base = new URL(/<base href="([^"]+)"/.exec(html)?.[1] ?? '/', page)
  return new URL('line', base).href.replace(/^http/, 'ws')
}

/** What is said to those who look at the list. The processor that it takes says /health of the relay. */
async function look(lookers: number, changes: number): Promise<void> {
  const line = await findLine()
  const down = { bytes: 0, packets: 0 }
  const all = new Set<{ step(): void }>()
  setInterval(() => all.forEach(one => one.step()), 100)
  const connect = webSocket(line.replace(/line$/, 'rooms'))
  const looks: Looker[] = []
  while (looks.length < lookers) {
    const looker = new Looker(events => connect({
      ...events, packet(bytes) {
        down.bytes += bytes.length
        down.packets += 1
        events.packet(bytes)
      },
    }))
    looks.push(looker)
    all.add(looker)
    await pause(5)
  }
  const enter = (code: string): Client => {
    const client = new Client({ connect: abreast(line), code, token: randomBytes(16), name: 'Somebody' })
    all.add(client)
    return client
  }
  const until = async (what: string, is: () => boolean): Promise<void> => {
    for (const end = now() + 60_000; !is(); await pause(20)) if (now() > end) throw new Error(`no ${what}`)
  }
  const hosts: Client[] = []
  for (let i = 0; i < rooms; ++i) {
    const host = enter('')
    hosts.push(host)
    for (const [name, value] of [['map', 'Maps\\A map with a name\\A map with a name.map'], ['rules', '1'], [LISTED, 'zerohour']] as const) host.tell({ kind: 'set', place: GAME, name, value })
    await pause(20)
  }
  await until('rooms', () => {
    const refused = hosts.find(({ closed }) => closed)
    if (refused) throw new Error(`the relay makes no more rooms: ${refused.closed}`)
    return hosts.every(({ room }) => room)
  })
  await until('list', () => looks.every(looker => looker.rooms.size >= Math.min(rooms, 500)))
  console.log(`${lookers} look at ${looks[0]!.rooms.size} rooms. All of the list and the rooms on their way: ${Math.round(down.bytes / lookers)} bytes for each`)
  await pause(5000)
  down.bytes = down.packets = 0
  const guests: Client[] = []
  const start = now()
  while (now() < start + seconds * 1000) {
    const old = guests.length >= rooms ? guests.shift() : undefined
    if (old) {
      old.quit()
      all.delete(old)
    } else guests.push(enter(hosts[Math.floor(Math.random() * hosts.length)]!.room!.code))
    await pause(Math.min(seconds, 1 / changes) * 1000)
  }
  const each = (count: number): number => count / lookers / (now() - start) * 1000
  console.log(`${changes} changes a second. Each who looks gets ${Math.round(each(down.bytes))} bytes in ${each(down.packets).toFixed(2)} packets a second, with the heads of all layers ${Math.round(each(down.bytes + down.packets * 76))}`)
  console.log(`broken off: ${looks.filter(({ distance }) => distance === null).length}`)
}

/** As people give them: half of them say that nothing is chosen any more, which is always the same, then come groups, mostly the same ones again, and places. Random bytes could not be packed. */
const groups = Array.from({ length: 200 }, () => randomBytes(10 + Math.random() * 40))
function order(): Uint8Array {
  const kind = Math.random()
  if (kind < 0.5) return Uint8Array.of(214, 15, 98, 2, 2)
  return kind < 0.75 ? groups[Math.floor(Math.random() * groups.length)]! : Buffer.concat([Uint8Array.of(216, 16, 108, 2), randomBytes(12)])
}

async function play(): Promise<Report> {
  const line = await findLine()
  const report: Report = { delays: [], gaps: [], longest: [], up: { bytes: 0, packets: 0 }, down: { bytes: 0, packets: 0 }, broken: 0, back: null, end: null }
  const state = randomBytes(Number(values.states) * 2 ** 20)
  let took = 0
  let isMeasuring = false, began = 0

  const counted: Connect = events => {
    let last = 0
    const { most, repeats, send, close } = (values.single ? webSocket : abreast)(line)({
      opened: events.opened,
      closed() {
        if (isMeasuring) report.broken += 1
        events.closed()
      },
      packet(bytes) {
        const time = now()
        if (isMeasuring) {
          report.down.bytes += bytes.length
          report.down.packets += 1
          if (last > 0) {
            const minute = Math.floor((time - began) / 60_000)
            report.gaps.push(time - last)
            report.longest[minute] = Math.max(report.longest[minute] ?? 0, time - last)
          }
        }
        last = time
        events.packet(bytes)
      },
    })
    return {
      most, repeats, close,
      send(bytes) {
        if (isMeasuring) {
          report.up.bytes += bytes.length
          report.up.packets += 1
        }
        send(bytes)
      },
    }
  }

  const clients: Client[] = []
  const sent = new Map<Client, number[]>()
  const setups = new Map<Client, Client['setup']>()
  const enter = (code: string): Client => {
    const client = new Client({ connect: counted, code, token: randomBytes(16), name: 'x', hasStates: state.length > 0 })
    clients.push(client)
    sent.set(client, [])
    return client
  }
  let at = now()
  setInterval(() => {
    const time = now()
    const share = Math.min(1, (time - at) / 1000 * orders)
    at = time
    for (const client of clients) {
      if (client.setup && setups.get(client) !== client.setup) {
        setups.set(client, client.setup)
        sent.set(client, [])
        client.loaded(100)
      }
      const coming = client.state()
      if (coming) {
        ++took
        client.took(coming.frame) // All states are the same here, and the number of the frame is their sum.
      }
      for (let frames = client.due(time, 10); frames > 0; --frames) {
        const frame = client.progress.ran + 1
        for (const entry of client.take(frame) ?? []) {
          if (entry.slot !== client.slot) continue
          const from = sent.get(client)!.shift()
          if (from !== undefined && isMeasuring) report.delays.push(time - from)
        }
        const asked = client.asks(frame)
        if (asked === 'state') client.give(frame, state)
        client.ran(frame, asked || frame % 100 === 0 ? frame : null)
      }
      if (client.progress.ran === 0 || Math.random() >= share) continue
      sent.get(client)!.push(time)
      client.send(order())
    }
  }, 4)
  const until = async (what: string, is: () => boolean): Promise<void> => {
    for (const end = now() + 60_000; !is(); await pause(20)) if (now() > end) throw new Error(`no ${what}: ${clients.map(client => client.closed).filter(Boolean).join()}`)
  }
  const start = async (host: Client, guests: Client[]): Promise<void> => {
    // Who has not heard yet that somebody else has come is ready for a room that is no more, and has to say it again.
    let said = 0
    await until('readiness', () => {
      if (now() - said > 500) {
        said = now()
        for (const guest of guests) if (!guest.room!.seats.find(({ place }) => place === guest.room!.me)!.isReady) guest.ready()
      }
      return host.room!.seats.filter(seat => seat.isReady).length === guests.length
    })
    const { game } = host.room!
    host.tell({ kind: 'start', isWithout: false })
    await until('game', () => [host, ...guests].every(client => client.setup !== null && client.setup.game > game))
  }
  await Promise.all(Array.from({ length: rooms }, async (_, number) => {
    await pause(number * 50)
    const host = enter('')
    await until('room', () => host.room !== null)
    if (players > USUAL_SLOTS) host.tell({ kind: 'slots', count: players })
    await until('slots', () => players <= USUAL_SLOTS || host.room!.seats.length >= players)
    const guests = Array.from({ length: players - 1 }, () => enter(host.room!.code))
    await until('players', () => guests.every(guest => guest.room !== null))
    await start(host, guests)
  }))
  await pause(3000)
  isMeasuring = true
  began = now()
  await pause(seconds * 1000 / (values.back ? 2 : 1))
  if (values.back) {
    isMeasuring = false
    const { game, back } = clients[0]!.room!, from = now()
    took = 0
    clients[0]!.tell({ kind: 'back', game, frame: back! })
    await until('game that goes on', () => clients.every(({ room, progress }) => room!.game > game && room!.phase === 'playing' && room!.held === null && progress.ran > back!))
    report.back = { seconds: (now() - from) / 1000, took }
    isMeasuring = true
    await pause(seconds * 500)
  }
  isMeasuring = false
  if (values.end) {
    const [host, ...guests] = clients as [Client, ...Client[]], from = now()
    host.tell({ kind: 'end', game: host.room!.game })
    await until('room behind the match', () => clients.every(({ room }) => room!.phase === 'room'))
    const room = (now() - from) / 1000
    await pause(3000)
    const again = now()
    await start(host, guests)
    await until('second match', () => clients.every(({ room, progress }) => room!.phase === 'playing' && room!.held === null && progress.ran > 30))
    report.end = { room, next: (now() - again) / 1000 }
  }
  return report
}

if (Number(values.lookers) > 0) {
  await look(Number(values.lookers), Number(values.changes))
  process.exit()
} else if (values.part) process.send!(await play(), () => process.exit())
else {
  // A page always comes from the relay that it talks to, and this program from a clone. Between two versions the letters may differ, and then nobody answers.
  const { versions } = await (await fetch(new URL('/health', page))).json().catch(() => ({})) as { versions?: { [commit: string]: number } }
  const known = Object.keys(versions ?? {})
  if (known.length > 0 && !known.some(commit => spawnSync('git', ['diff', '--quiet', commit, '--', ':/src/net', ':/tools/relay'], { cwd: import.meta.dirname }).status === 0)) {
    throw new Error(`that relay runs ${known.map(commit => commit.slice(0, 8)).join(' and ')}, whose letters may be others: git checkout ${known.at(-1)!.slice(0, 8)} first`)
  }
  const share = (part: number): number => Math.floor(rooms / processes) + (part < rooms % processes ? 1 : 0)
  const reports = await Promise.all(Array.from({ length: Math.min(processes, rooms) }, (_, part) => new Promise<Report>((resolve, reject) => {
    fork(import.meta.filename, [page, '--part', '--rooms', String(share(part)), '--players', String(players), '--seconds', String(seconds), '--orders', String(orders), ...(values.crowd ? ['--crowd'] : []), ...(values.single ? ['--single'] : []), '--states', values.states, ...(values.back ? ['--back'] : []), ...(values.end ? ['--end'] : [])], { serialization: 'advanced' })
      .once('message', resolve as (message: unknown) => void).once('exit', code => code !== 0 && reject(new Error('a part has failed')))
  })))
  const all = (what: 'delays' | 'gaps'): number[] => reports.flatMap(report => report[what]).sort((a, b) => a - b)
  const parts = (sorted: number[]): string => [0.5, 0.95, 0.99, 1].map(part => Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))] ?? NaN)).join(' / ')
  const each = (what: 'up' | 'down'): string => {
    const time = rooms * players * seconds
    const { bytes, packets } = reports.reduce((sum, report) => ({ bytes: sum.bytes + report[what].bytes, packets: sum.packets + report[what].packets }), { bytes: 0, packets: 0 })
    // Heads of WebSocket (2 or 4, and 4 more upwards), TLS 1.3 (22), TCP with its clock (32) and IP (20).
    return `${Math.round(bytes / time)} bytes in ${(packets / time).toFixed(1)} packets a second, with the heads of all layers ${Math.round((bytes + packets * (what === 'up' ? 80 : 76)) / time)}`
  }
  const gaps = all('gaps')
  console.log(`${rooms} rooms of ${players}, ${seconds} s, ${orders} orders a second. Milliseconds: middle / 95 of 100 / 99 of 100 / longest`)
  console.log(`from an order to its frame: ${parts(all('delays'))}`)
  console.log(`from packet to packet:      ${parts(gaps)}, over 100 ms ${(gaps.filter(gap => gap > 100).length / (rooms * players * seconds / 60)).toFixed(2)} times a minute for a player`)
  if (seconds >= 120) console.log(`the longest in each minute: ${Array.from({ length: Math.ceil(seconds / 60) }, (_, minute) => Math.round(Math.max(...reports.map(({ longest }) => longest[minute] ?? 0)))).join(' ')}`)
  console.log(`a player up:   ${each('up')}`)
  console.log(`a player down: ${each('down')}`)
  for (const { back } of reports) if (back) console.log(`the host went back: all played again after ${back.seconds.toFixed(1)} s, ${back.took} of them from the state`)
  for (const { end } of reports) if (end) console.log(`the host ended the match: all were in the room after ${end.room.toFixed(1)} s, and played the next one ${end.next.toFixed(1)} s after they were ready`)
  console.log(`lines broken off: ${reports.reduce((sum, { broken }) => sum + broken, 0)}`)
}
