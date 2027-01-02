/**
 * The computer of a player plays the match for all (docs/hosted.md, "The computer of a player"): the program of rust/host as WebAssembly with the relay's end of it, each page of the room as a program of its own in Node, and guests that rust/host makes. The one that plays is killed or
 * goes, and another one has to go on.
 *
 *   node judge/pagehost.ts <folder of Zero Hour, with Generals in ZH_Generals> [--people 2] [--computers 0] [--pages 2] [--seconds 90] [--kill 40,70] [--goes 60] [--map Meridian] [--threads 2]
 *
 * --pages 3     so many pages of the room can play
 * --kill 40     in these seconds the program of the page that plays is killed, as when somebody closes his tab
 * --goes 60     in these it says goodbye
 * --sleeps 40/2000,60/4500  in these it stands still for so many milliseconds, as when a laptop is shut for a moment; --dozes 40/2000 the same for the one that plays along
 * --breaks 50   in these one of the three lines of some page breaks off
 * --back 60     at this second the match goes back to the last state that is a minute old or older
 * --save 40     at this second the host wants the match for another day
 * --relay 50    in these the relay is another one from one moment to the next, which knows nothing of the match
 * --line 60/1/2000  how the line of each page is: milliseconds there and back, of 100 packets so many lost, and so many kbit/s upwards. What comes behind a lost one over the same of its three lines waits for it, as with TCP
 * --program FILE     rust/host, built before, for the guests. Without it this builds it
 */
import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { type AddressInfo, connect, createServer as createProxy, type Socket } from 'node:net'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { parseArgs } from 'node:util'
import { setFlagsFromString } from 'node:v8'
import { HostMachine } from '../src/host/machine.ts'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { fromMachine, type FromMachine, settingsOf, toMachine } from '../src/net/machines.ts'
import { Pages } from '../tools/relay/pages.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'
import { aroundInNode } from '../tools/rust/node-host.ts'
import { withOurMaps } from './ourmaps.ts'

const root = resolve(import.meta.dirname, '..'), CODE = 'abcd', NAME = `${CODE}-1`, now = (): number => performance.now()
if (process.argv[2] === 'page') {
  setFlagsFromString('--no-wasm-loop-unrolling')
  const [, , , address, token, folder, threads, number] = process.argv as string[], folders = [folder!, join(folder!, 'ZH_Generals')].filter(existsSync), say = (what: string): void => console.log(`[page ${number}] ${what}`)
  const module = new WebAssembly.Module(readFileSync(join(root, 'build/rust/web-threads.wasm')))
  const machine = new HostMachine(aroundInNode(address!, () => module, { folders, maps: '' }, Number(threads), say), { code: CODE, token: new Uint8Array(Buffer.from(token!, 'hex')), threads: Number(threads), loads: 0 })
  process.on('message', () => machine.close())
} else await judge()

/** A line to this port that is as bad as one likes. `carries`: bytes upwards in a millisecond. Gives the port at which it begins. */
async function badLine(port: number, delay: number, loss: number, carries: number): Promise<number> {
  const PACKET = 1400, LATE = 200
  /** When the packets that are on their way upwards are all gone: the three lines share it. */
  let free = 0
  const proxy = createProxy(from => {
    const to = connect(port, '127.0.0.1')
    const lead = (from: Socket, to: Socket, isUp: boolean): void => {
      let last = 0
      const queue: { bytes: Buffer; at: number }[] = []
      const drain = (): void => { while (queue[0] && queue[0].at <= now() + 1) { const { bytes } = queue.shift()!; if (!to.destroyed) to.write(bytes) } }
      from.on('data', (all: Buffer) => {
        for (let i = 0; i < all.length; i += PACKET) {
          const bytes = all.subarray(i, i + PACKET), at = now()
          if (isUp) free = Math.max(free, at) + bytes.length / carries
          last = Math.max(last, (isUp ? free : at) + delay / 2 + (Math.random() < loss ? delay + LATE : 0))
          queue.push({ bytes, at: last })
          setTimeout(drain, last - at)
        }
      })
      from.on('close', () => to.destroy()).on('error', () => to.destroy())
    }
    lead(from, to, true)
    lead(to, from, false)
  })
  await new Promise<void>(done => proxy.listen(0, '127.0.0.1', done))
  return (proxy.address() as AddressInfo).port
}

async function judge(): Promise<void> {
  const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
    people: { type: 'string', default: '2' }, computers: { type: 'string', default: '0' }, pages: { type: 'string', default: '2' }, seconds: { type: 'string', default: '90' }, kill: { type: 'string', default: '' }, goes: { type: 'string', default: '' }, relay: { type: 'string', default: '' }, save: { type: 'string', default: '' }, back: { type: 'string', default: '' }, breaks: { type: 'string', default: '' }, sleeps: { type: 'string', default: '' }, dozes: { type: 'string', default: '' },
    map: { type: 'string', default: 'meridian' }, threads: { type: 'string', default: '2' }, level: { type: 'string', default: 'medium' }, orders: { type: 'string', default: '300' }, line: { type: 'string', default: '' }, program: { type: 'string' },
  } })
  if (!given) throw new Error('usage: node judge/pagehost.ts <folder of Zero Hour>, see the head of this file')
  const folder = withOurMaps(given), people = Number(values.people), computers = Number(values.computers), sleep = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))
  const times = (text: string): number[] => text.split(',').filter(Boolean).map(Number), children: ChildProcess[] = []
  process.on('exit', () => children.forEach(child => child.kill('SIGKILL')))
  const env = { ...process.env, ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') }
  const program = values.program ? resolve(values.program) : spawnSync(join(root, 'rust/x'), ['run', 'host', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).stdout.trim().split('\n').at(-1)!

  /** So often the page that plays along has come to something else than the one that leads. Behind a broken line it has to: it has missed an order. */
  let parted = 0
  let said: FromMachine | null = null, saidAt = 0, askedAt = 0
  const word = new Uint8Array(randomBytes(16)), hears = {
    said(bytes: Uint8Array) {
      const what = fromBytes(fromMachine, bytes)
      if (what.kind === 'cannot') throw new Error('it cannot play it')
      if (what.kind === 'state') [said, saidAt] = [what, now()]
    },
    gone() { said = null },
    saved: (seconds: number, bytes: Uint8Array) => console.log(`the match of second ${seconds} is here for another day, ${Math.round(bytes.length / 1000)} kB, ${((now() - askedAt) / 1000).toFixed(1)} s after the host has asked`),
  }
  const begin = (): Pages => new Pages({ codeOf: code => code, isIn: code => code === CODE, mayPlay: () => true, mayFollow: () => true, hostOf: () => '', namedIn: () => ({ runs: '', standsBy: '' }), wordOf: () => word, hasTicket: (_, ticket) => tickets.some(other => Buffer.compare(other, ticket) === 0) })
  const tickets = Array.from({ length: people }, () => new Uint8Array(randomBytes(16)))
  let isKnown = true
  let pages = begin(), match = pages.match(CODE, hears)
  /** Of each page that could play, by the port from which it calls: what it has sent and got so far */
  const sockets = new Map<Socket, string>()
  const server = createServer()
  const all = new Set<Socket>()
  server.on('upgrade', (request, socket, head) => {
    all.add(socket as Socket)
    socket.once('close', () => all.delete(socket as Socket))
    const [, kind, name] = /^\/(host|play)\/(?:abcd-1\/)?([0-9a-f]{33})$/.exec(request.url!) ?? []
    if (kind === 'host') sockets.set(socket as Socket, name!.slice(0, 32))
    if (kind === 'host') pages.comes(new WebSocketLine(request, socket as never, head, 1 << 24, now()))
    // Until the page that has the match is known here nobody can say where it is played, and the guest tries again.
    else if (kind === 'play' && isKnown) match.take(request, socket as never, head, name!)
    else socket.destroy()
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo, of = new Map<string, { child: ChildProcess; number: number }>()
  const [delay = 0, loss = 0, kilobits = Infinity] = values.line.split('/').filter(Boolean).map(Number)
  for (let number = 0; number < Number(values.pages); ++number) {
    const at = values.line ? await badLine(port, delay, loss / 100, kilobits / 8) : port
    const token = randomBytes(16).toString('hex'), child = spawn(process.execPath, [import.meta.filename, 'page', `ws://127.0.0.1:${at}`, token, folder, values.threads, String(number)], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] })
    for (const stream of [child.stdout!, child.stderr!]) createInterface(stream).on('line', line => {
      if (/another state than the one that leads/.test(line)) ++parted
      console.log(line)
    })
    children.push(child)
    of.set(token, { child, number })
  }
  while (pages.of(CODE).length < of.size) await sleep(50)

  const seats = Array.from({ length: people + computers }, (_, slot) => ({ place: slot, kind: slot < people ? 'player' : 'computer', name: '', values: new Map([['level', values.level]]) })) as unknown as Parameters<typeof settingsOf>[0]['seats']
  const room = new Map([['map', `maps\\${values.map}\\${values.map}.map`], ['cash', '10000'], ['rules', '1']])
  const beganAt = now()
  match.say(toBytes(toMachine, { kind: 'begin', absent: [], setup: {
    name: NAME, number: 1, settings: settingsOf({ seats, values: room }, 77), steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 60, host: tickets[0]!, map: new Uint8Array(0), seats: tickets.map((ticket, slot) => ({ ticket, slot, name: `N${slot}`, away: 0 })),
  } }))
  const place = join(root, 'build/pagehost')
  mkdirSync(place, { recursive: true })
  writeFileSync(join(place, 'tickets'), tickets.map((ticket, slot) => `ticket ${slot} ${Buffer.from(ticket).toString('hex')}\n`).join(''))
  const guests = spawn(program, ['guests', `at=127.0.0.1:${port}/${NAME}`, `tickets=${join(place, 'tickets')}`, `seconds=${values.seconds}`, `orders=${values.orders}`], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  children.push(guests)
  let told = ''
  guests.stdout.setEncoding('utf8').on('data', (more: string) => { told += more })
  const stands = (): Extract<FromMachine, { kind: 'state' }> | null => (said?.kind === 'state' && said.match === NAME && now() - saidAt < 2500 ? said : null)
  while ((stands()?.seconds ?? 0) < 1) {
    if (now() - beganAt > 90_000) throw new Error('the match does not begin')
    await sleep(20)
  }
  console.log(`the match goes ${((now() - beganAt) / 1000).toFixed(1)} s after the word of the relay`)
  /** Bytes up and down over the lines of each page since the last time, as the relay's system has counted them */
  let before = new Map<string, [number, number]>(), at = now()
  const sayLines = (): void => {
    const all = new Map<string, [number, number]>()
    for (const [{ bytesRead, bytesWritten }, name] of sockets) {
      const [up, down] = all.get(name) ?? [0, 0]
      all.set(name, [up + bytesRead, down + bytesWritten])
    }
    const seconds = (now() - at) / 1000, kilobits = (bytes: number): number => Math.round(bytes * 8 / 1000 / seconds)
    console.log(`  second ${stands()?.seconds}, over ${seconds.toFixed(0)} s: ${[...all].map(([name, [up, down]]) => `${kilobits(up - (before.get(name)?.[0] ?? 0))} up and ${kilobits(down - (before.get(name)?.[1] ?? 0))} down`).join('; ')} kbit/s (one number pair for each page that can play), ${Math.round(match.size / 1000)} kB lie at the relay`)
    ;[before, at] = [all, now()]
  }
  setInterval(sayLines, 30_000).unref()
  /** Whose lines have carried the most upwards since the last time */
  const playing = (): string | undefined => {
    const all = new Map<string, number>()
    for (const [{ bytesRead }, name] of sockets) all.set(name, (all.get(name) ?? -(before.get(name)?.[0] ?? 0)) + bytesRead)
    return [...all].sort(([, a], [, b]) => b - a)[0]?.[0]
  }
  for (const at of times(values.breaks)) void (async () => {
    while ((stands()?.seconds ?? 0) < at) await sleep(50)
    const [socket] = [...sockets].find(([socket, name]) => !socket.destroyed && name === playing()) ?? []
    console.log(`second ${at}: a line of the page that plays breaks off`)
    socket?.destroy()
  })()
  for (const [words, isSecond] of [[values.sleeps, false], [values.dozes, true]] as const) for (const [at, time] of words.split(',').filter(Boolean).map(word => word.split('/').map(Number) as [number, number])) void (async () => {
    while ((stands()?.seconds ?? 0) < at) await sleep(50)
    const page = isSecond ? match.second : match.page
    if (!page) return console.log(`second ${at}: nobody is there who could sleep`)
    const { child, number } = of.get(page.token)!, had = stands()?.seconds ?? 0, from = now()
    console.log(`second ${had}: page ${number}, which plays${isSecond ? ' along' : ''}, sleeps for ${time} ms`)
    child.kill('SIGSTOP')
    setTimeout(() => child.kill('SIGCONT'), time)
    if (!isSecond) while ((stands()?.seconds ?? 0) <= had + 1) await sleep(5)
    console.log(`  ${match.page === page ? 'it goes on with it' : match.second === page ? 'it plays along' : 'another one has it'}, and the match is two seconds farther after ${Math.round(now() - from)} ms`)
    await sleep(time + 12_000 - (now() - from))
    console.log(`  ${Math.round((now() - from) / 1000)} s later page ${number} ${match.page === page ? 'plays it' : match.second === page ? 'plays along' : 'does nothing'}, second ${stands()?.seconds}, ${stands()?.here} are here`)
  })()
  for (const at of times(values.back)) void (async () => {
    while ((stands()?.seconds ?? 0) < at || !stands()?.back) await sleep(50)
    const { seconds, back } = stands()!
    console.log(`second ${seconds}: the match goes back to second ${back}`)
    match.say(toBytes(toMachine, { kind: 'back', match: NAME, seconds: back }))
  })()
  for (const at of times(values.save)) void (async () => {
    while ((stands()?.seconds ?? 0) < at) await sleep(50)
    askedAt = now()
    match.say(toBytes(toMachine, { kind: 'save', match: NAME }))
  })()
  const does = [...times(values.kill).map(at => ({ at, isKilled: true, isRelay: false })), ...times(values.goes).map(at => ({ at, isKilled: false, isRelay: false })), ...times(values.relay).map(at => ({ at, isKilled: false, isRelay: true }))].sort((a, b) => a.at - b.at)
  for (const { at, isKilled, isRelay } of does) {
    while ((stands()?.seconds ?? 0) < at) await sleep(20)
    if (isRelay) {
      const from = now(), second = stands()!.seconds
      console.log(`second ${second}: the relay is another one`)
      said = null
      pages = begin()
      isKnown = false
      pages.finds = () => {
        isKnown = true
        return (match = pages.match(CODE, hears))
      }
      for (const socket of all) socket.destroy()
      while ((stands()?.seconds ?? 0) < second) await sleep(5)
      console.log(`  the page that has the match is there again after ${Math.round(now() - from)} ms`)
      continue
    }
    const { page } = match, { child, number } = of.get(page!.token)!, second = stands()!.seconds
    console.log(`second ${second}: page ${number} ${isKilled ? 'is killed' : 'says goodbye'}; ${Math.round(match.size / 1000)} kB lie at the relay`)
    const from = now()
    if (isKilled) child.kill('SIGKILL')
    else child.send('goes')
    while (match.page === page) await sleep(5)
    const next = now()
    while ((stands()?.seconds ?? 0) < second) await sleep(5)
    console.log(`  another one has it after ${Math.round(next - from)} ms, and it is as far again after ${Math.round(now() - from)} ms`)
  }
  await new Promise(done => guests.once('exit', done))
  console.log(told.trim())
  console.log(`at the end: second ${stands()?.seconds}, here ${stands()?.here}, ${Math.round(match.size / 1000)} kB at the relay`)
  if (parted > times(values.breaks).length) throw new Error(`the page that plays along has come to another state, ${parted} times`)
  process.exit(0)
}
