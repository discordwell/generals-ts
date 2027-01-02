// Two machines in one room: a player of a match of tools/netrobot.ts sits at another worker, with its processor and its browsers, while his line to the relay is still the one that the match has made for him.
//
//   AWAY_KEY=... node tools/thousand/away.ts serve PORT FOLDER     on the one: whoever has the key may have players here. It listens to its own machine alone, and a tunnel brings the other one there (ssh -L, ssh -R)
//   AWAY_KEY=... node tools/netrobot.ts FOLDER --away 1:PORT       on the other one, whose end of the tunnel is PORT
//   node tools/thousand/away.ts sit NAME FOLDER [--there PLACE] [--game ITS-FOLDER] [--matches 1-9]
//       both at once, for a computer at home with another processor, also a Mac: in each match somebody sits here. NAME is the worker for ssh, PLACE the copy of this repository there, at the same commit, and ITS-FOLDER the game there.
//       Nine matches, three at a time, take some twelve minutes. At the end it says the line of thousand.ts
//
// The first line of each connection says what it is for. Over the one goes what the player says, and for each line that he opens to the relay there comes one more, which the first machine leads on through that player's own network.

import { type ChildProcess, execFileSync, spawn } from 'node:child_process'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { availableParallelism, cpus, loadavg, tmpdir } from 'node:os'
import { createInterface } from 'node:readline'
import { type AddressInfo, connect, createServer, type Socket } from 'node:net'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { constants, createDeflateRaw, createInflateRaw, type InflateRaw } from 'node:zlib'
import type { PlayerOptions, Saying } from '../../judge/netplayer.ts'
import { buildIn } from '../rust/node-logic.ts'
import { haveEngine } from './engine.ts'

const root = resolve(import.meta.dirname, '../..')
/** As it stands behind --player in tools/netrobot.ts */
export interface Seat { place: string; options: PlayerOptions; isOld?: boolean }
type Hello = { key: string } & ({ kind: 'ask' } | { kind: 'echo' } | { kind: 'seat'; seat: Seat; words: string[] } | { kind: 'line'; of: string; id: number })

/** What a player at another machine says last when that one is gone. It is nobody's fault but the worker's. */
export const GONE = 'the line to the other worker is gone'
/** What happened to a player when nothing came through the tunnel, with which no room has to do: all that the two machines say to each other waits there in one row. */
export const TUNNEL = 'tunnel'
/** Milliseconds: after so many it has stood, and so many lie between two questions. */
const STOOD = 2000, ASKS = 250
/** So long after somebody has left, or has asked whether he may come, he is still waited for. The longest way of loading a page again in the mixture has ten seconds. */
const COMES_BACK = 60_000
/** What a player says, half a megabit a second where his page calls for each frame, goes home packed: a line upwards from a home has hardly more, and his own line is in the same tunnel. */
const PACKED = { flush: constants.Z_SYNC_FLUSH }
/** Gives what has come also when the line breaks off in the middle of it: whoever hears then says that it is gone, and does not end with an error of his own. */
export const unpacking = (): InflateRaw => createInflateRaw({ ...PACKED, finishFlush: constants.Z_SYNC_FLUSH })
const isKey = (given: unknown, key: string): boolean => typeof given === 'string' && given.length === key.length && timingSafeEqual(Buffer.from(given), Buffer.from(key))
export function keyHere(): string {
  const { AWAY_KEY: key = '' } = process.env
  if (key.length < 32) throw new Error('AWAY_KEY has 32 letters at least')
  return key
}
/** The first line, and what came behind it is still to be read. */
function firstLine(socket: Socket, then: (line: string) => void): void {
  let head = Buffer.alloc(0)
  const read = (piece: Buffer): void => {
    head = Buffer.concat([head, piece])
    const end = head.indexOf(10)
    if (end < 0) return void (head.length > 1 << 20 && socket.destroy())
    socket.pause()
    socket.off('data', read)
    if (end + 1 < head.length) socket.unshift(head.subarray(end + 1))
    then(head.subarray(0, end).toString())
  }
  socket.on('data', read)
}
function joined(one: Socket, other: Socket): void {
  for (const [from, to] of [[one, other], [other, one]] as const) {
    from.setNoDelay(true)
    from.on('error', () => {}).on('close', () => to.destroy())
    from.pipe(to)
  }
}

/** Players for others. */
export function serve(port: number, folder: string, key: string, isReady = (port: number): void => console.log(`players for others sit here, port ${port}`)): { last(): Promise<void>; close(): void } {
  const waiting = new Map<string, (line: Socket) => void>()
  let seats = 0, here = 0, isOver = false, isClosed = false, lastAt = -Infinity
  const server = createServer(socket => {
    socket.on('error', () => {})
    firstLine(socket, text => {
      let hello: Hello
      try { hello = JSON.parse(text) as Hello } catch { return void socket.destroy() }
      if (!isKey(hello.key, key) || (isOver && hello.kind === 'ask')) return void socket.destroy()
      lastAt = Date.now()
      if (hello.kind === 'echo') return void socket.pipe(socket)
      if (hello.kind === 'ask') return void socket.end(`${processorHere()}\t${engineHere()}\t${loadHere()}\n`)
      if (hello.kind === 'line') {
        const name = `${hello.of} ${hello.id}`, take = waiting.get(name)
        waiting.delete(name)
        return take ? take(socket) : void socket.destroy()
      }
      void sit(socket, hello, String(++seats))
    })
  }).listen(port, '127.0.0.1', () => isReady((server.address() as AddressInfo).port))

  async function sit(socket: Socket, { seat, words }: Extract<Hello, { kind: 'seat' }>, of: string): Promise<void> {
    const home = createDeflateRaw(PACKED), open = new Set<Socket>()
    const tell = (line: string): void => void (socket.writable && home.write(`${line}\n`)), say = (what: object): void => tell(JSON.stringify(what))
    home.pipe(socket)
    let id = 0, child: ChildProcess | null = null
    // To the player this is the relay.
    const relay = createServer(line => {
      open.add(line.on('error', () => {}))
      line.pause()
      waiting.set(`${of} ${++id}`, there => joined(line, there))
      say({ open: id, of })
    })
    await new Promise<void>(done => relay.listen(0, '127.0.0.1', done))
    here++
    socket.on('close', () => {
      here--
      lastAt = Date.now()
      child?.kill(seat.place === 'node' ? 'SIGKILL' : 'SIGTERM')
      relay.close()
      for (const line of open) line.destroy()
    })
    const options = { ...seat.options, address: `ws://127.0.0.1:${(relay.address() as AddressInfo).port}/line` }
    child = spawn(process.execPath, [...words, join(root, 'tools/netrobot.ts'), folder, '--player', JSON.stringify({ ...seat, options })], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
    createInterface(child.stdout!).on('line', line => void (!line.startsWith('{"pid"') && tell(line)))
    child.stderr!.on('data', (piece: Buffer) => say({ error: String(piece).slice(0, 4000) }))
    child.on('exit', code => {
      say({ exit: code })
      home.end()
    })
    socket.resume()
  }
  // Another one of us on the same machine has it already, and takes them.
  server.on('error', error => console.error(`nobody of the others can sit here: ${error.message}`))
  /** No new match comes any more, and those that are on are played to their end: who loads his page again comes back. */
  return {
    async last() {
      isOver = true
      while (!isClosed && (here > 0 || Date.now() - lastAt < COMES_BACK)) await new Promise(done => setTimeout(done, 500))
    },
    close() {
      isClosed = true
      server.close()
    },
  }
}

/** Whose processor it is, and its family and model, as the system says it. */
export function processorHere(): string {
  if (!existsSync('/proc/cpuinfo')) return `${cpus()[0]?.model ?? '?'} (${process.platform} ${process.arch})`
  const about = readFileSync('/proc/cpuinfo', 'utf8'), of = (name: string): string => new RegExp(`^${name}\\s*: (.*)$`, 'm').exec(about)?.[1] ?? '?'
  return `${of('vendor_id').replace(/^Genuine|^Authentic/, '')} ${of('cpu family')}/${of('model')}`
}
/** How many programs want each processor here, in the mean of the last minute */
const loadHere = (): number => loadavg()[0]! / availableParallelism()
const engineHere = (): string => buildIn(join(root, 'build/rust'))
export interface Peer { processor: string; load: number }
/** Who is at the other end of the tunnel, or null when nobody is there, or has another engine: two builds may have the same number (tools/rust/built.ts) and come to different games. */
export const askPeer = (port: number, key: string): Promise<Peer | null> => new Promise(done => {
  const line = connect(port, '127.0.0.1', () => line.write(`${JSON.stringify({ key, kind: 'ask' } satisfies Hello)}\n`))
  line.setTimeout(5000, () => line.destroy())
  line.on('error', () => {}).on('close', () => done(null))
  firstLine(line, said => {
    const [processor, engine, load] = said.split('\t') as [string, string, string]
    done(engine === engineHere() ? { processor, load: Number(load) } : null)
  })
})

/** In the place of the player's own program: says what he says, and ends when he does. `lead` are the words before a command that shall run in his network. */
export async function sitAway(port: number, seat: Seat, words: string[], lead: string[], key: string): Promise<never> {
  const { hostname, port: relay } = new URL(seat.options.address), place = join(tmpdir(), `away-${process.pid}`)
  console.log(JSON.stringify({ pid: process.pid }))
  // A program in the network of the player has the one end of each of his lines, and this one here the other. It is there before the first one: a page does not wait for a line until a program has begun.
  const inside = spawn(lead[0]!, [...lead.slice(1), process.execPath, import.meta.filename, 'lead', place, hostname, relay], { stdio: ['pipe', 'pipe', 'inherit'] })
  await once(inside.stdout!, 'data')
  process.on('exit', () => rmSync(place, { force: true }))
  const control = connect(port, '127.0.0.1')
  control.write(`${JSON.stringify({ key, kind: 'seat', seat, words } satisfies Hello)}\n`)
  const said = control.pipe(unpacking())
  createInterface(said).on('line', text => {
    const saying = JSON.parse(text) as { open?: number; of?: string; error?: string; exit?: number | null }
    if (saying.error !== undefined) console.error(saying.error)
    else if ('exit' in saying) process.exit(saying.exit ?? 1)
    else if (saying.open === undefined) console.log(text)
    else {
      const line = connect(port, '127.0.0.1')
      line.write(`${JSON.stringify({ key, kind: 'line', of: saying.of!, id: saying.open } satisfies Hello)}\n`)
      joined(line, connect(place))
    }
  })
  const echo = connect(port, '127.0.0.1')
  echo.write(`${JSON.stringify({ key, kind: 'echo' } satisfies Hello)}\n`)
  let askedAt: number | null = null
  setInterval(() => {
    if (askedAt !== null) return
    askedAt = performance.now()
    echo.write('.')
  }, ASKS)
  echo.on('error', () => {}).on('data', () => {
    const ms = Math.round(performance.now() - askedAt!)
    askedAt = null
    if (ms > STOOD) console.log(JSON.stringify({ kind: 'tunnel stood', ms } satisfies Saying))
  })
  control.on('error', () => {}).on('close', () => said.end())
  // What has come is unpacked first: his last word may be in it.
  return new Promise(() => void said.on('error', () => {}).on('close', () => {
    console.error(GONE)
    process.exit(1)
  }))
}

/** Plays matches at the worker, and somebody of each sits here. The key is made for this once, and goes there over ssh's own line. */
function sit(name: string, folder: string, { there, game, matches }: { there: string; game: string; matches: string }): void {
  const commit = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), key = randomBytes(24).toString('hex'), END = 9477
  // With two engines in a room nobody would begin.
  const its = execFileSync('ssh', [name, `git -C ${there} rev-parse HEAD`], { encoding: 'utf8' }).trim()
  if (its !== commit) throw new Error(`Here is ${commit}, and there is ${its}: both have to have the same`)
  // The engine is the one that is used there: the branch with those that are built for all keeps only the newest.
  mkdirSync(join(root, 'build/rust'), { recursive: true })
  for (const file of ['web.wasm', 'web-threads.wasm', 'web.number', 'web-threads.number']) writeFileSync(join(root, 'build/rust', file), execFileSync('ssh', [name, `cat ${there}/build/rust/${file}`], { maxBuffer: 1 << 28 }))
  haveEngine()
  serve(0, folder, key, port => {
    const play = `cd ${there} && read -r AWAY_KEY && export AWAY_KEY && node tools/thousand.ts ${game} --night at-home-${new Date().toISOString().slice(0, 10)} --matches ${matches} --peer ${END} --all-away --side 3 --out build/thousand/home`
    const ssh = spawn('ssh', ['-o', 'ExitOnForwardFailure=yes', '-o', 'ControlPath=none', '-R', `${END}:127.0.0.1:${port}`, name, `bash -lc '${play}'`], { stdio: ['pipe', 'inherit', 'inherit'] })
    ssh.stdin.write(`${key}\n`)
    ssh.on('exit', code => process.exit(code ?? 1))
  })
}

if (process.argv[1] === import.meta.filename) {
  const { values, positionals: [what, ...words] } = parseArgs({ allowPositionals: true, options: { there: { type: 'string', default: '~/thousand-home' }, game: { type: 'string', default: '~/zerohour' }, matches: { type: 'string', default: '1-9' } } })
  if (what === 'serve') serve(Number(words[0]), resolve(words[1]!), keyHere())
  else if (what === 'sit') sit(words[0]!, resolve(words[1]!), values)
  else if (what === 'lead') {
    const [place, host, port] = words as [string, string, string]
    createServer(line => joined(line, connect(Number(port), host))).listen(place, () => console.log('here'))
    // It ends with the one that has begun it.
    process.stdin.on('end', () => process.exit()).on('error', () => process.exit()).resume()
  } else throw new Error('usage: node tools/thousand/away.ts serve PORT FOLDER | sit NAME FOLDER')
}
