// The relay for games against each other, and the page that plays them, on one port. docs/relay.md says how to run one.
//
//   node tools/relay.ts [PORT] [options]            hands out what is checked out here (port 8080)
//   node tools/relay.ts update [BRANCH]             gets the newest version on this branch (built) whose page is built already (relay/ready.ts), and tries it beside the running one. Then new rooms are on it, and the old ones go on
//   node tools/relay.ts update COMMIT               the same with just this version. Its page is built here when nobody else has
//   node tools/relay.ts install [PORT] [options]    the first, as a service of this user that systemd starts with the machine and after each fault
//   node tools/relay.ts look                        how the one that runs here stands, with its rooms and the people in them, as JSON
//
// --proxy: only a proxy on this machine reaches the port, and it says who comes. --no-list: nobody finds a room here without its link, and ONLINE in the game's menu stays grey.
// --machines=ws://A+ws://B --key=FILE: these machines play the matches of rooms with Anti-maphack (docs/hosted.md), B stands by for A, and all have the same key. --machines=call:CHECKSUM+call:CHECKSUM: they have no address and call this relay, which needs no key for it.
// --pass=FILE: only a room whose host has the word in it gets one of them. He has it from the address https://NAME/#pass=WORD, which whoever runs the relay gives him.
//
// --second=https://B --key=FILE, and there --first=https://A with the same key and version: two relays, each of which goes on with the rooms of the other one when that one dies (docs/relay.md).
// --own=https://A --name=https://NAME: people come by a name that a web server elsewhere leads to this relay. Their pages open their lines at its own address, and links have the name (docs/relay.md).
// --referee=8200: `rust/x run line referee port=8200` runs on this machine and plays along in the games of rooms with the engine in Rust (docs/multiplayer.md).
// --people=400: with so many people in rooms there are no new ones.
// --side=47090: what begins with /side/ is led to that port of this machine, for the page of whoever sits beside the host (tools/evening-side.ts).
//
// This program needs no packages. Each version of the page and of the rooms runs from a folder of its own, build/relay/COMMIT, in processes of its own (relay/version.ts), one for each processor. The codes of the
// rooms of a process and the addresses of its files begin with its sign. This process holds the port, reads the first line of each request, and hands the connection itself to the process that it is for, so no
// traffic passes through it.

import { type ChildProcess, fork, spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Server, type Socket } from 'node:net'
import { availableParallelism, homedir, totalmem, userInfo } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Told } from '../src/net/listing.ts'
import { Door, tell } from './relay/door.ts'
import { readyPages } from './relay/ready.ts'
import type { RoomsSeen } from './relay/rooms.ts'
import { hasRooms } from './relay/shelf.ts'

/** What a process says of itself every few seconds. Bytes and processor (in milliseconds) since it began. */
export interface Count {
  rooms: number
  players: number
  watchers: number
  /** Relay.crowd. Versions from before 2 January 2027 do not say it. */
  crowd?: number
  memory: number
  processor: number
  up: number
  down: number
}
/** For how many matches the machines that play have room at once, and for how many more now. Each process sees the same ones. */
export interface Places { all: number; free: number }
export type ToVersion =
  /** With a connection. `head` is what has been read from it. */
  | { kind: 'visit'; head: string }
  /** No new rooms, and an end with the last one. */
  | { kind: 'retire' }
  /** No new rooms, for lack of memory or since enough people are here. */
  | { kind: 'full'; is: boolean }
  /** The largest room has to go. */
  | { kind: 'shrink' }
  /** The rooms that another process of this version has in its list, by the sign of that process. */
  | { kind: 'rooms'; from: string; rooms: Told[] }
  /** It answers with 'seen'. */
  | { kind: 'look' }
export type FromVersion = { kind: 'ready' } | { kind: 'count'; count: Count; places?: Places } | { kind: 'rooms'; rooms: Told[] }
  /** All guests come from one address, whose limits they share. */
  | { kind: 'shared'; why: string }
  | { kind: 'seen'; seen: RoomsSeen }
/** What `look` says: /health, and what each process has. Null: it does not answer. */
export interface RelaySeen { commit: string | null; warning?: string; missing: number; processes: { sign: string; commit: string; seen: RoomsSeen | null }[] }

const root = fileURLToPath(new URL('..', import.meta.url))
const place = join(root, 'build/relay')
const LOG = join(place, 'log')
const LOG_SIZE = 1 << 20
/** What runs in this process itself, of the version in that folder. */
const programOf = (folder: string): string => ['tools/relay.ts', 'tools/relay/door.ts'].map(file => join(folder, file)).map(file => (existsSync(file) ? readFileSync(file, 'utf8') : '')).join()
/** Those of src/net/relay.ts. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz023456789'
const HOUR = 3_600_000
const SECOND = 1000
/** For one step of an update. */
const LONGEST = HOUR / 6

const memory = Math.min(totalmem(), process.constrainedMemory() || Infinity)
/** Above the first part of the memory there are no new rooms, above the second one the largest room ends. */
const FULL = memory * 0.6
const TOO_FULL = memory * 0.8
const PROCESSES = Math.min(availableParallelism(), 4)
/** With so many people in rooms there are no new ones, unless --people says another number. They take a third of a processor of 4.2 GHz, and with twice as many it begins to stumble. Who has the link of a room still gets in. */
const PEOPLE = 400 * PROCESSES
/** Each process of one of two relays needs its counterpart with the same sign at the other one, whatever machine that has. */
const OF_TWINS = 4
/** So long, and so many of them, versions that have been replaced still make rooms, for those who have their page open. */
const STAYS = 2 * HOUR
const STAY = 3
/** So often a process may end as soon as it has started, before its rooms are given up. */
const TRIES = 3
const STANDS = 5
/** So many connections may be about to say what they want. One more, and the oldest has to go: whoever means it says it at once. */
const UNREAD = 1000
/** So long a process may take to say what it has. */
const SAYS = 1500
/** So long it takes until the memory of a room that has ended is free. */
const FREED = 30 * SECOND

function log(line: string): void {
  const text = `${new Date().toISOString().slice(0, 16)}Z ${line}`
  console.log(text)
  try {
    mkdirSync(place, { recursive: true })
    if (existsSync(LOG) && statSync(LOG).size > LOG_SIZE) renameSync(LOG, `${LOG}.old`)
    appendFileSync(LOG, `${text}\n`)
  } catch (error) {
    console.error(error) // A full disk ends no games.
  }
}
const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function git(...words: string[]): string {
  // Now and then git tidies up behind a fetch. By itself it would do so behind the back of a program that ends meanwhile, and systemd then ends it in the middle each time.
  const { status, stdout, stderr } = spawnSync('git', ['-C', root, '-c', 'gc.autoDetach=false', ...words], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`git ${words[0]}: ${stderr.trim()}`)
  return stdout.trim()
}
/** With what the running games leave of the processor. What hangs ends some time, or no update would ever come again. */
function run(folder: string, ...words: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, CI: 'true', COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' }
    let said = ''
    const child = spawn('nice', ['-n', '15', ...words], { cwd: folder, stdio: ['ignore', 'inherit', 'pipe'], env, timeout: LONGEST, killSignal: 'SIGKILL' }).once('error', reject).once('close', code => {
      const why = /^(?:\w*Error:|.*\[ERROR\]|\s*ERR_).*$/m.exec(said)?.[0].trim().slice(0, 300)
      if (code === 0) resolve()
      else reject(new Error(`${words.slice(1).join(' ')} has failed${why ? `: ${why}` : ''}`))
    })
    child.stderr!.on('data', (piece: Buffer) => {
      said = (said + piece).slice(-20_000)
      process.stderr.write(piece)
    })
  })
}

// Versions on the disk

const folderOf = (commit: string): string => join(place, commit)
/** In the folder of a version the process with this sign keeps its running games. */
const roomsOf = (folder: string, sign = ''): string => join(folder, 'build/rooms', sign)
/** The rooms of another relay of the same version that is gone. They stand here from the first moment on (tools/evening-side.ts replace). */
const GIVEN = join(place, 'given')
/** The signs of those that have left some. */
function leftIn(folder: string): string[] {
  const rooms = roomsOf(folder)
  return existsSync(rooms) ? readdirSync(rooms).filter(sign => /^[a-z0-9]{2}$/.test(sign) && hasRooms(roomsOf(folder, sign))) : []
}

/** Whether somebody else has built the page of this version, and it knows how to take it. */
function isReady(commit: string): boolean {
  try {
    return existsSync(join(folderOf(commit), 'tools/relay/ready.ts')) && (readyPages() ?? []).some(ready => ready.commit === commit)
  } catch (error) {
    log(`it is not known which pages are built already: ${reason(error)}`)
    return false
  }
}
/** A folder with this commit, with its page, and tried. */
async function make(commit: string): Promise<void> {
  const folder = folderOf(commit)
  const made = join(folder, 'build/made')
  if (existsSync(made)) return
  drop(commit)
  git('worktree', 'add', '--detach', folder, commit)
  try {
    if (isReady(commit)) await run(folder, process.execPath, 'tools/relay/ready.ts', 'take', commit)
    else {
      const pnpm = spawnSync('pnpm', ['--version'], { cwd: folder, env: { ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' } }).status === 0 ? ['pnpm'] : ['npx', '--yes', 'pnpm@10.34.5']
      await run(folder, ...pnpm, 'install', '--frozen-lockfile')
      await run(folder, process.execPath, 'tools/relay/version.ts', 'build')
    }
    await run(folder, process.execPath, 'tools/relay/version.ts', 'try')
    rmSync(roomsOf(folder), { recursive: true, force: true })
    if (existsSync(GIVEN)) renameSync(GIVEN, roomsOf(folder))
  } catch (error) {
    drop(commit)
    throw error
  }
  mkdirSync(join(folder, 'build'), { recursive: true })
  writeFileSync(made, '')
}
function drop(commit: string): void {
  rmSync(folderOf(commit), { recursive: true, force: true })
  git('worktree', 'prune')
}

// Versions at work

/** The bytes that a process has for itself alone. What it says of itself has the program in it too, 50 MB that all of them share. Null where the system does not say it. */
function ownMemory(process: number | 'self'): number | null {
  try {
    return Number(/^RssAnon:\s*(\d+) kB/m.exec(readFileSync(`/proc/${process}/status`, 'utf8'))![1]) * 1024
  } catch {
    return null
  }
}

/** One process of a version. */
class Worker {
  readonly commit: string
  readonly sign: string
  readonly startedAt: number = Date.now()
  count: Count = { rooms: 0, players: 0, watchers: 0, memory: 0, processor: 0, up: 0, down: 0 }
  heardAt: number = Date.now()
  places: Places | undefined
  private isRetired = false
  /** Pages that it has handed out since its last word. */
  visits: number = 0
  /** Those in its list. */
  rooms: Told[] = []
  private readonly child: ChildProcess

  /** `options` are those of the command line. */
  constructor(commit: string, folder: string, sign: string, options: readonly string[]) {
    this.commit = commit
    this.sign = sign
    const rooms = roomsOf(folder, sign)
    mkdirSync(rooms, { recursive: true })
    // It can read its own folder and nothing else, write nothing but its rooms, and start nothing.
    // With little room for what is new its heap stays at 30 MB in a full house in place of 115, for the same work (64 people and eight rooms of eight).
    this.child = fork(join(folder, 'tools/relay/version.ts'), ['serve', sign, rooms, ...options], {
      cwd: folder, env: { ...machinesOf(options), ...refereeOf(options), ...OWN_CERTIFICATES }, execArgv: [...PERMITTED, '--max-semi-space-size=4', '--permission', `--allow-fs-read=${folder}`, `--allow-fs-write=${rooms}`, `--max-old-space-size=${Math.round(memory / 2 / 2 ** 20)}`],
    })
    this.child.on('error', () => {}) // What cannot be told to one that has just ended.
    this.child.on('message', (message: FromVersion) => {
      this.heardAt = Date.now()
      if (message.kind !== 'count') return
      this.count = { ...message.count, memory: ownMemory(this.child.pid!) ?? message.count.memory }
      this.places = message.places
      this.visits = 0
    })
  }
  get isReady(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.end(), 30 * SECOND)
      this.child.on('message', (message: FromVersion) => {
        if (message.kind !== 'ready') return
        clearTimeout(timer)
        resolve()
      })
      this.child.once('error', reject)
      this.onEnd(() => {
        clearTimeout(timer)
        reject(new Error('it did not start'))
      })
    })
  }
  onEnd(then: () => void): void {
    this.child.once('exit', then)
  }
  /** When it can be told of the rooms of others, and when it has told of its own. */
  onRooms(others: () => void, own: () => void): void {
    this.child.on('message', (message: FromVersion) => {
      if (message.kind === 'ready') others()
      if (message.kind !== 'rooms') return
      this.rooms = message.rooms
      own()
    })
  }
  onShared(then: (why: string) => void): void {
    this.child.on('message', (message: FromVersion) => void (message.kind === 'shared' && then(message.why)))
  }
  look(): Promise<RoomsSeen | null> {
    return new Promise(done => {
      const hear = (message: FromVersion): void => void (message.kind === 'seen' && end(message.seen))
      const end = (seen: RoomsSeen | null): void => {
        clearTimeout(timer)
        this.child.off('message', hear)
        done(seen)
      }
      const timer = setTimeout(() => end(null), SAYS)
      this.child.on('message', hear)
      this.tell({ kind: 'look' })
    })
  }
  tell(message: ToVersion): void {
    if (this.child.connected) this.child.send(message)
  }
  visit(socket: Socket, head: string): void {
    this.visits += 1
    if (this.child.connected) this.child.send({ kind: 'visit', head } satisfies ToVersion, socket, {}, error => error && socket.destroy())
    else socket.destroy()
  }
  retire(): void {
    if (this.isRetired) return
    this.isRetired = true
    this.tell({ kind: 'retire' })
  }
  end(): void {
    this.child.kill('SIGKILL')
  }
}

interface Version {
  commit: string
  workers: Worker[]
  /** So many of its processes have broken off and are about to come again. */
  missing: number
  /** When it was replaced. */
  since: number
}

export class Front {
  /** Somebody has to let it listen. */
  readonly server: Server = createServer(socket => this.receive(socket))
  private readonly options: readonly string[]
  /** The port for /side/, or 0. */
  private readonly side: number
  private readonly mostPeople: number
  private readonly folderOf: (commit: string) => string
  private readonly workers = new Map<string, Worker>()
  /** Signs of processes that have broken off and come again. Their pages have to wait for them: another one would say that they are of an old version. */
  private readonly missing = new Set<string>()
  private readonly unread = new Set<Socket>()
  private shrunkAt: number = -Infinity
  /** What whoever runs it has to put right. */
  private warning = ''
  private newest: Version | null = null
  /** The versions before it, the oldest first. */
  private readonly older: Version[] = []
  private readonly program = programOf(root)
  private isOutdated = false
  private isCrowded = false
  /** How often a process with this sign has ended as soon as it had started. */
  private readonly failed = new Map<string, number>()
  private hour = { at: Date.now(), rooms: 0, before: new Map<Worker, Count>(), gone: { processor: 0, up: 0, down: 0 } }

  constructor(options: readonly string[], folder = folderOf) {
    this.options = options
    const number = (name: string, usual: number): number => Number(options.find(option => option.startsWith(`--${name}=`))?.split('=')[1] ?? usual)
    this.side = number('side', 0)
    this.mostPeople = number('people', PEOPLE)
    this.folderOf = folder
  }

  /** A version that had been replaced, and in which games were running when all of this ended. */
  again(commit: string): void {
    const version: Version = { commit, workers: [], missing: 0, since: Date.now() }
    this.older.push(version)
    for (const sign of leftIn(this.folderOf(commit))) this.comesBack(version, sign, 0)
  }
  /** From now on new rooms are on this version. */
  async start(commit: string): Promise<void> {
    const left = leftIn(this.folderOf(commit)).filter(sign => !this.workers.has(sign) && !this.missing.has(sign))
    const workers = Array.from({ length: Math.max(this.options.some(isOfTwins) ? OF_TWINS : PROCESSES, left.length) }, (_, i) => this.launch(commit, left[i]))
    try {
      await Promise.all(workers.map(worker => worker.isReady))
      if (workers.some(({ sign }) => !this.workers.has(sign))) throw new Error('it has ended at once')
    } catch (error) {
      for (const worker of workers) worker.end()
      throw error
    }
    if (this.newest) this.older.push(Object.assign(this.newest, { since: Date.now() }))
    this.newest = { commit, workers, missing: 0, since: Infinity }
    log(`version ${commit.slice(0, 8)} is ready`)
  }
  private launch(commit: string, sign = this.signFor(commit)): Worker {
    const worker = new Worker(commit, this.folderOf(commit), sign, this.options)
    worker.onRooms(() => {
      for (const other of this.beside(worker)) worker.tell({ kind: 'rooms', from: other.sign, rooms: other.rooms })
    }, () => this.tellBeside(worker))
    worker.onShared(why => {
      if (this.warning !== why) log(why)
      this.warning = why
    })
    this.workers.set(worker.sign, worker)
    worker.onEnd(() => this.ended(worker))
    return worker
  }
  /** Whoever looks for a room at one process of a version sees those of all. */
  private beside({ commit, sign }: Worker): Worker[] {
    return [...this.workers.values()].filter(other => other.commit === commit && other.sign !== sign)
  }
  private tellBeside(worker: Worker): void {
    for (const other of this.beside(worker)) other.tell({ kind: 'rooms', from: worker.sign, rooms: worker.rooms })
  }
  private signFor(commit: string): string {
    for (let number = parseInt(commit.slice(0, 8), 16); ; ++number) {
      const sign = LETTERS[(number >> 5) & 31]! + LETTERS[number & 31]!
      if (!this.workers.has(sign) && !this.missing.has(sign)) return sign
    }
  }
  private ended(worker: Worker): void {
    const { commit, count, sign } = worker
    this.workers.delete(sign)
    worker.rooms = []
    this.tellBeside(worker)
    for (const what of ['processor', 'up', 'down'] as const) this.hour.gone[what] += count[what] - (this.hour.before.get(worker)?.[what] ?? 0)
    this.lookAtRooms(worker)
    const version = [this.newest, ...this.older].find(version => version?.workers.includes(worker))
    if (!version) return
    version.workers = version.workers.filter(other => other !== worker)
    if (!this.isNeeded(version, sign)) return this.endVersion(version)
    log(`version ${commit.slice(0, 8)} has broken off with ${count.rooms} rooms`)
    this.comesBack(version, sign, Math.min(60, 2 ** this.failed.get(sign)!))
  }
  /** Games with which a process ends each time as soon as it has started are given up. */
  private lookAtRooms({ commit, sign, startedAt }: Worker): void {
    const times = Date.now() - startedAt < STANDS * SECOND ? (this.failed.get(sign) ?? 0) + 1 : 0
    this.failed.set(sign, times)
    if (times >= TRIES) rmSync(roomsOf(this.folderOf(commit), sign), { recursive: true, force: true })
  }
  /** New rooms go to the newest version, and the games of an older one are played to their end. */
  private isNeeded(version: Version, sign: string): boolean {
    return version === this.newest || hasRooms(roomsOf(this.folderOf(version.commit), sign))
  }
  private endVersion(version: Version): void {
    if (version === this.newest || version.workers.length + version.missing > 0) return
    this.older.splice(this.older.indexOf(version), 1)
    log(`version ${version.commit.slice(0, 8)} has ended`)
    if (![this.newest, ...this.older].some(other => other?.commit === version.commit)) drop(version.commit)
  }
  private comesBack(version: Version, sign: string, seconds: number): void {
    this.missing.add(sign)
    version.missing += 1
    setTimeout(() => this.replace(version, sign), seconds * SECOND)
  }
  private replace(version: Version, sign: string): void {
    const isOver = (): void => {
      this.missing.delete(sign)
      version.missing -= 1
    }
    if (!this.isNeeded(version, sign)) {
      isOver()
      return this.endVersion(version)
    }
    const worker = this.launch(version.commit, sign)
    worker.isReady.then(() => {
      isOver()
      version.workers.push(worker)
      if (version !== this.newest) worker.retire()
    }, () => setTimeout(() => this.replace(version, sign), 60 * SECOND))
  }

  /** Reads the first line of a request, and nothing behind what has come with it. */
  private receive(socket: Socket): void {
    let head = ''
    this.unread.add(socket)
    if (this.unread.size > UNREAD) {
      const [oldest] = this.unread
      this.unread.delete(oldest!)
      oldest!.destroy()
    }
    const timer = setTimeout(() => socket.destroy(), 10 * SECOND)
    const read = (piece: Buffer): void => {
      head += piece.toString('latin1')
      if (!head.includes('\n')) return void (head.length > 4000 && socket.destroy())
      socket.off('data', read)
      clearTimeout(timer)
      this.unread.delete(socket)
      if (this.side && /^[A-Z]+ \/side\//.test(head)) return this.leadAside(socket, head)
      // Node has no public word for it: what comes from now on stays in the system, for the process that gets the connection.
      ;(socket as unknown as { _handle: { readStop(): void } | null })._handle?.readStop()
      this.handOn(socket, head)
    }
    socket.on('error', () => {})
    socket.on('close', () => {
      clearTimeout(timer)
      this.unread.delete(socket)
    })
    socket.on('data', read)
  }
  /** One question for each connection: a proxy before this would ask the next one over the same, whoever's it is, and that one is for the page. */
  private leadAside(socket: Socket, head: string): void {
    socket.pause()
    const line = connect(this.side, '127.0.0.1', () => {
      line.write(head.replace('\n', '\nconnection: close\r\n'), 'latin1')
      socket.pipe(line).pipe(socket)
    }).once('error', () => answer(socket, '503 Service Unavailable', 'text/plain', 'Nobody watches here now.'))
    for (const side of [socket, line]) side.setTimeout(30 * SECOND, () => side.destroy())
    socket.on('close', () => line.destroy())
  }
  private handOn(socket: Socket, head: string): void {
    const [, first = ''] = /^[A-Z]+ \/([^/? ]*)/.exec(head) ?? []
    const load = ({ count, visits }: Worker): number => count.players + visits
    const sign = first.slice(0, 2)
    const worker = this.workers.get(sign) ?? (this.missing.has(sign) ? null : this.newest?.workers.toSorted((a, b) => load(a) - load(b))[0])
    if (first === 'health') answer(socket, '200 OK', 'application/json', JSON.stringify(this.health()))
    // A machine that plays and has no address calls each process by itself (relay/called.ts). Signs stand in the address of every page.
    else if (first === 'machines') answer(socket, '200 OK', 'application/json', JSON.stringify([...this.workers.keys()]))
    else if (worker) worker.visit(socket, head)
    else answer(socket, '503 Service Unavailable\r\nrefresh: 3', 'text/plain', 'Starting')
  }
  private sum(what: Exclude<keyof Count, 'crowd'>): number {
    return [...this.workers.values()].reduce((sum, { count }) => sum + count[what], 0)
  }
  /** The rooms of each version. */
  private get versions(): { [commit: string]: number } {
    const versions: { [commit: string]: number } = {}
    for (const { commit, count } of this.workers.values()) versions[commit] = (versions[commit] ?? 0) + count.rooms
    return versions
  }
  private health(): object {
    const places = this.newest?.workers.filter(({ places }) => places).sort((a, b) => b.heardAt - a.heardAt)[0]?.places
    return { commit: this.newest?.commit ?? null, ...(this.warning && { warning: this.warning }), ...this.numbers(), ...(places && { matches: places }), versions: this.versions }
  }
  /** With names of people and codes of rooms: only for whoever knocks at the door of this machine. */
  async seen(): Promise<RelaySeen> {
    const processes = await Promise.all([...this.workers.values()].map(async worker => ({ sign: worker.sign, commit: worker.commit, seen: await worker.look() })))
    return { commit: this.newest?.commit ?? null, ...(this.warning && { warning: this.warning }), missing: this.missing.size, processes }
  }
  /** Processor in percent of one, memory and bytes in megabytes, since the hour began. */
  private numbers(): Required<Omit<Count, 'crowd'>> {
    const { at, before, gone } = this.hour
    const since = (what: 'processor' | 'up' | 'down'): number => [...this.workers.values()].reduce((sum, worker) => sum + worker.count[what] - (before.get(worker)?.[what] ?? 0), gone[what])
    const mega = (bytes: number): number => Math.round(bytes / 1e5) / 10
    return {
      rooms: this.sum('rooms'), players: this.sum('players'), watchers: this.sum('watchers'), memory: Math.round(mega(this.sum('memory') + (ownMemory('self') ?? process.memoryUsage.rss()))),
      processor: Math.round(since('processor') / Math.max(1, Date.now() - at) * 1000) / 10, up: mega(since('up')), down: mega(since('down')),
    }
  }

  /** Every few seconds. */
  look(): void {
    const now = Date.now()
    const workers = [...this.workers.values()]
    for (const worker of workers) if (now - worker.heardAt > 60 * SECOND) worker.end()
    const used = this.sum('memory')
    const isCrowded = workers.reduce((sum, { count: { players, watchers, crowd = players + watchers } }) => sum + crowd, 0) >= this.mostPeople
    if (isCrowded !== this.isCrowded) log(isCrowded ? `no new rooms: ${this.mostPeople} people are here` : 'new rooms again')
    this.isCrowded = isCrowded
    for (const worker of workers) worker.tell({ kind: 'full', is: isCrowded || used > FULL })
    if (used > TOO_FULL && now - this.shrunkAt > FREED) {
      this.shrunkAt = now
      workers.toSorted((a, b) => b.count.memory - a.count.memory)[0]?.tell({ kind: 'shrink' })
    }
    for (const [at, version] of this.older.entries()) if (now - version.since > STAYS || at < this.older.length - STAY) for (const worker of version.workers) worker.retire()
    this.hour.rooms = Math.max(this.hour.rooms, this.sum('rooms'))
    if (Math.floor(now / HOUR) !== Math.floor(this.hour.at / HOUR)) {
      const { rooms, players, watchers, processor, memory, up, down } = this.numbers()
      log(`rooms ${rooms} (most ${this.hour.rooms}), players ${players}, watchers ${watchers}, processor ${processor} %, memory ${memory} MB, up ${up} MB, down ${down} MB, versions ${Object.keys(this.versions).length}`)
      this.hour = { at: now, rooms, before: new Map(workers.map(worker => [worker, worker.count])), gone: { processor: 0, up: 0, down: 0 } }
    }
    if (this.isOutdated && this.sum('rooms') === 0 && this.missing.size === 0 && programOf(root) !== this.program) {
      log('starts again, since this process itself has a new version')
      process.exit()
    }
  }

  /** Another version is to be handed out from now on. It is made already. */
  async update(commit: string): Promise<string> {
    if (commit !== this.newest?.commit) await this.start(commit)
    if (programOf(folderOf(commit)) === this.program) return 'New rooms are on it now.'
    // Only systemd starts it again.
    this.isOutdated = process.env.INVOCATION_ID !== undefined
    return `New rooms are on it now. What runs it has changed too: it ${this.isOutdated ? 'starts again when there is no room' : 'has to be started again'}.`
  }
}

function answer(socket: Socket, status: string, type: string, body: string): void {
  socket.end(`HTTP/1.1 ${status}\r\ncontent-type: ${type}\r\ncontent-length: ${Buffer.byteLength(body)}\r\ncache-control: no-store\r\nconnection: close\r\n\r\n${body}`)
  setTimeout(() => socket.destroy(), 5 * SECOND).unref()
}

const listen = (server: Server, ...where: [string] | [number, string?]): Promise<void> =>
  new Promise((resolve, reject) => server.once('error', reject).listen(...(where as [number]), resolve))
/** Tells the running relay to take this version, and says what it says. Fails when it cannot. */
async function knock(commit: string): Promise<string> {
  const said = (await tell(root, commit)) ?? 'No relay runs here.'
  if (said.startsWith(FAILED)) throw new Error(said)
  return said
}
const FAILED = 'It stays as it was: '
/** At the door, in the place of a commit. */
export const LOOK = 'look'
const refereeOf = (options: readonly string[]): { REFEREE?: string } => {
  const port = options.find(option => option.startsWith('--referee='))?.slice('--referee='.length)
  return port === undefined ? {} : { REFEREE: port }
}
/** Whoever has made his certificates himself names their file in this, for the lines to other machines. */
const OWN_CERTIFICATES = process.env.NODE_EXTRA_CA_CERTS === undefined ? {} : { NODE_EXTRA_CA_CERTS: process.env.NODE_EXTRA_CA_CERTS }
/** Two relays that stand by for each other: relay/twin.ts. */
const isOfTwins = (option: string): boolean => /^--(first|second)=/.test(option)
/** What a version has to know of the machines that play. It cannot read the key itself. */
function machinesOf(options: readonly string[]): { MACHINES?: string; MACHINES_KEY?: string; MACHINES_PASS?: string } {
  const [machines, key, pass] = ['--machines=', '--key=', '--pass='].map(name => options.find(option => option.startsWith(name))?.slice(name.length))
  if (machines === undefined && !options.some(isOfTwins)) return {}
  // Of machines that call themselves only the checksums are known here.
  const needsKey = options.some(isOfTwins) || !machines!.split(/[+,]/).every(machine => machine.startsWith('call:'))
  return { ...(machines !== undefined && { MACHINES: machines }), MACHINES_KEY: needsKey ? readFileSync(key ?? '', 'utf8').trim() : '', ...(pass !== undefined && { MACHINES_PASS: readFileSync(pass, 'utf8').trim() }) }
}
/** A newer Node lets a process with permissions reach nobody unless it says so. */
const PERMITTED = process.allowedNodeEnvironmentFlags.has('--allow-net') ? ['--allow-net'] : []

async function serve(port: number, options: readonly string[]): Promise<void> {
  const front = new Front(options)
  await new Door(root, async word => word === LOOK ? JSON.stringify(await front.seen()) : front.update(word).catch(error => FAILED + reason(error))).open()
  await listen(front.server, port, ...(options.includes('--proxy') ? ['127.0.0.1'] : []) as [string?])
  log(`starts on port ${port}`)
  // Whatever goes wrong with one of them, the games of the others go on.
  process.on('uncaughtException', error => log(`a fault: ${reason(error)}`))
  const commit = git('rev-parse', 'HEAD')
  for (const name of readdirSync(place)) {
    if (!/^[0-9a-f]{40}$/.test(name) || name === commit) continue
    if (leftIn(folderOf(name)).length > 0) front.again(name)
    else drop(name)
  }
  await make(commit)
  await front.start(commit)
  setInterval(() => front.look(), 5 * SECOND)
}

/** The newest commit of this branch whose page is there. Where nobody builds pages, as in a copy of the repository, its newest commit. Null: it is the one that is here. */
function newestOn(branch: string): string | null {
  git('fetch', '--quiet', 'origin', branch)
  const tip = git('rev-parse', 'FETCH_HEAD'), ready = readyPages(), here = git('rev-parse', 'HEAD')
  if (!ready) return tip
  const isThere = new Set(ready.map(({ commit }) => commit)), commits = git('rev-list', '--max-count=5000', tip).split('\n')
  const newest = commits.findIndex(commit => isThere.has(commit)), own = commits.indexOf(here)
  if (newest < 0) throw new Error(`no page of ${branch} is built yet`)
  return own >= 0 && own <= newest ? null : commits[newest]!
}
async function update(wanted = 'built'): Promise<void> {
  const commit = /^[0-9a-f]{7,40}$/.test(wanted) ? git('rev-parse', `${wanted}^{commit}`) : newestOn(wanted)
  if (commit === null) return console.log('There is no newer version.')
  const said = await make(commit).then(() => knock(commit)).catch((error: unknown) => {
    log(`version ${commit.slice(0, 8)} is not taken: ${reason(error)}`)
    process.exit(1)
  })
  // This is the one that starts the next time.
  git('checkout', '--detach', commit)
  console.log(`${commit.slice(0, 8)}: ${said}`)
}

async function install(words: string[]): Promise<void> {
  await make(git('rev-parse', 'HEAD'))
  const units = join(homedir(), '.config/systemd/user')
  const quoted = [process.execPath, import.meta.filename, ...words].map(word => `"${word.replaceAll('%', '%%')}"`).join(' ')
  mkdirSync(units, { recursive: true })
  writeFileSync(join(units, 'generals-relay.service'), `[Unit]
Description=The page and the rooms of generals-ts
StartLimitIntervalSec=0

[Service]
ExecStart=${quoted}
Environment="PATH=${process.env.PATH}"
Restart=always
RestartSec=2
OOMPolicy=continue
NoNewPrivileges=yes

[Install]
WantedBy=default.target
`)
  // First, since it also starts the systemd of a user who has not signed in. By name, since a program outside of a session has none of its own.
  await run(root, 'loginctl', 'enable-linger', userInfo().username)
  process.env.XDG_RUNTIME_DIR ??= `/run/user/${process.getuid!()}`
  await run(root, 'systemctl', '--user', 'daemon-reload')
  await run(root, 'systemctl', '--user', 'enable', 'generals-relay')
  await run(root, 'systemctl', '--user', 'restart', 'generals-relay')
}

if (process.argv[1] === import.meta.filename) {
  const isOption = (word: string): boolean => /^--(proxy|no-list|machines=.+|key=.+|pass=.+|(referee|side|people)=\d+|(first|second|own|name)=https?:\/\/.+)$/.test(word)
  const words = process.argv.slice(2).filter(word => !isOption(word))
  const [command = '8080', more] = words
  try {
    if (command === 'update') await update(more)
    else if (command === LOOK) console.log((await tell(root, LOOK)) ?? 'No relay runs here.')
    else if (command === 'install') await install(process.argv.slice(3))
    else if (/^\d+$/.test(command)) await serve(Number(command), process.argv.filter(isOption))
    else throw new Error('usage: node tools/relay.ts [PORT] [options] | update [BRANCH or COMMIT] | install [PORT] [options] | look, with --proxy, --no-list, --machines=ADDRESSES, --key=FILE, --pass=FILE, --referee=PORT, --side=PORT, --people=NUMBER, --second=ADDRESS, --first=ADDRESS, --own=ADDRESS and --name=ADDRESS')
  } catch (error) {
    console.error(reason(error))
    process.exit(1)
  }
}
