// The relay for games against each other, and the page that plays them, on one port. docs/relay.md says how to run one.
//
//   node tools/relay.ts [PORT] [--proxy]            builds what is checked out here and hands it out (port 8080). --proxy: only a proxy on this machine reaches the port, and it says who comes
//   node tools/relay.ts update [COMMIT]             gets the newest version (or this one) and builds and tries it beside the running one. Then new rooms are on it, and the old ones go on
//   node tools/relay.ts install [PORT] [--proxy]    the first, as a service of this user that systemd starts with the machine and after each fault
//
// This program needs no packages. Each version of the page and of the rooms runs in a process of its own (relay/version.ts) from a folder of its own, build/relay/COMMIT. The codes of its rooms and the addresses of
// its files begin with its sign. This process holds the port, reads the first line of each request, and hands the connection itself to the version that it is for, so no traffic passes through it.

import { type ChildProcess, fork, spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { connect, createServer, type Server, type Socket } from 'node:net'
import { homedir, totalmem } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** What a version says of itself every few seconds. Bytes and processor (in milliseconds) since it began. */
export interface Count {
  rooms: number
  players: number
  watchers: number
  memory: number
  processor: number
  up: number
  down: number
}
export type ToVersion =
  /** With a connection. `head` is what has been read from it. */
  | { kind: 'visit'; head: string }
  /** No new rooms, and an end when the last one has ended. */
  | { kind: 'retire' }
  /** No new rooms for lack of memory. */
  | { kind: 'full'; is: boolean }
  /** The largest room has to go. */
  | { kind: 'shrink' }
export type FromVersion = { kind: 'ready' } | { kind: 'count'; count: Count }

const root = fileURLToPath(new URL('..', import.meta.url))
const place = join(root, 'build/relay')
const DOOR = join(place, 'door')
const LOG = join(place, 'log')
const LOG_SIZE = 1 << 20
/** Those of src/net/relay.ts. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz023456789'
const HOUR = 3_600_000
const SECOND = 1000

const memory = Math.min(totalmem(), process.constrainedMemory() || Infinity)
/** Above the first part of the memory there are no new rooms, above the second one the largest room ends. */
const FULL = memory * 0.6
const TOO_FULL = memory * 0.8

function log(line: string): void {
  const text = `${new Date().toISOString().slice(0, 16)}Z ${line}`
  console.log(text)
  mkdirSync(place, { recursive: true })
  if (existsSync(LOG) && statSync(LOG).size > LOG_SIZE) renameSync(LOG, `${LOG}.old`)
  appendFileSync(LOG, `${text}\n`)
}
const reason = (error: unknown): string => (error instanceof Error ? error.message : String(error))

function git(...words: string[]): string {
  const { status, stdout, stderr } = spawnSync('git', ['-C', root, ...words], { encoding: 'utf8' })
  if (status !== 0) throw new Error(`git ${words[0]}: ${stderr.trim()}`)
  return stdout.trim()
}
/** With what the running games leave of the processor. */
function run(folder: string, ...words: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, CI: 'true', COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' }
    spawn('nice', ['-n', '15', ...words], { cwd: folder, stdio: ['ignore', 'inherit', 'inherit'], env })
      .once('error', reject)
      .once('exit', code => (code === 0 ? resolve() : reject(new Error(`${words.join(' ')} has failed`))))
  })
}

// Versions on the disk

const folderOf = (commit: string): string => join(place, commit)

/** A folder with this commit, built and tried. */
async function make(commit: string): Promise<void> {
  const folder = folderOf(commit)
  const made = join(folder, 'build/made')
  if (existsSync(made)) return
  drop(commit)
  git('worktree', 'add', '--detach', folder, commit)
  const pnpm = spawnSync('pnpm', ['--version'], { cwd: folder, env: { ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' } }).status === 0 ? ['pnpm'] : ['npx', '--yes', 'pnpm@10.34.5']
  await run(folder, ...pnpm, 'install', '--frozen-lockfile')
  await run(folder, process.execPath, 'tools/relay/version.ts', 'build')
  await run(folder, process.execPath, 'tools/relay/version.ts', 'try')
  mkdirSync(join(folder, 'build'), { recursive: true })
  writeFileSync(made, '')
}
function drop(commit: string): void {
  rmSync(folderOf(commit), { recursive: true, force: true })
  git('worktree', 'prune')
}

// Versions at work

class Version {
  readonly commit: string
  readonly sign: string
  readonly startedAt: number = Date.now()
  count: Count = { rooms: 0, players: 0, watchers: 0, memory: 0, processor: 0, up: 0, down: 0 }
  heardAt: number = Date.now()
  isRetired = false
  private readonly child: ChildProcess

  constructor(commit: string, sign: string, isProxied: boolean) {
    this.commit = commit
    this.sign = sign
    const folder = folderOf(commit)
    // It can read its own folder and nothing else, write nothing, and start nothing.
    this.child = fork(join(folder, 'tools/relay/version.ts'), ['serve', sign, ...(isProxied ? ['--proxy'] : [])], {
      cwd: folder, env: {}, execArgv: ['--permission', `--allow-fs-read=${folder}`, `--max-old-space-size=${Math.round(memory / 2 / 2 ** 20)}`],
    })
    this.child.on('message', (message: FromVersion) => {
      this.heardAt = Date.now()
      if (message.kind === 'count') this.count = message.count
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
  tell(message: ToVersion): void {
    if (this.child.connected) this.child.send(message)
  }
  visit(socket: Socket, head: string): void {
    if (this.child.connected) this.child.send({ kind: 'visit', head } satisfies ToVersion, socket, {}, error => error && socket.destroy())
    else socket.destroy()
  }
  retire(): void {
    this.isRetired = true
    this.tell({ kind: 'retire' })
  }
  end(): void {
    this.child.kill('SIGKILL')
  }
}

class Front {
  private readonly isProxied: boolean
  private readonly versions = new Map<string, Version>()
  private newest: Version | null = null
  private readonly program = readFileSync(import.meta.filename)
  private isOutdated = false
  /** Seconds until a version that has ended is started again. */
  private patience: number = 1
  private hour = { at: Date.now(), rooms: 0, before: new Map<Version, Count>(), gone: { processor: 0, up: 0, down: 0 } }

  constructor(isProxied: boolean) {
    this.isProxied = isProxied
  }

  async start(commit: string): Promise<void> {
    const version = new Version(commit, this.signFor(commit), this.isProxied)
    this.versions.set(version.sign, version)
    version.onEnd(() => this.ended(version))
    await version.isReady
    const before = this.newest
    this.newest = version
    before?.retire()
    log(`version ${commit.slice(0, 8)} is ready`)
  }
  private signFor(commit: string): string {
    for (let number = parseInt(commit.slice(0, 8), 16); ; ++number) {
      const sign = LETTERS[(number >> 5) & 31]! + LETTERS[number & 31]!
      if (!this.versions.has(sign)) return sign
    }
  }
  private ended(version: Version): void {
    this.versions.delete(version.sign)
    for (const what of ['processor', 'up', 'down'] as const) this.hour.gone[what] += version.count[what] - (this.hour.before.get(version)?.[what] ?? 0)
    if (version !== this.newest) {
      if (version.isRetired) {
        log(`version ${version.commit.slice(0, 8)} has ended`)
        if (this.newest?.commit !== version.commit) drop(version.commit)
      }
      return
    }
    log(`version ${version.commit.slice(0, 8)} has broken off with ${version.count.rooms} rooms`)
    this.newest = null
    this.patience = Date.now() - version.startedAt > HOUR / 6 ? 1 : Math.min(60, this.patience * 2)
    const again = (): void => {
      if (!this.newest) this.start(version.commit).catch(() => setTimeout(again, 60 * SECOND))
    }
    setTimeout(again, this.patience * SECOND)
  }

  /** Reads the first line of a request, and nothing behind what has come with it. */
  receive(socket: Socket): void {
    let head = ''
    const timer = setTimeout(() => socket.destroy(), 10 * SECOND)
    const read = (piece: Buffer): void => {
      head += piece.toString('latin1')
      if (!head.includes('\n')) return void (head.length > 4000 && socket.destroy())
      socket.off('data', read)
      clearTimeout(timer)
      // Node has no public word for it: what comes from now on stays in the system, for the process that gets the connection.
      ;(socket as unknown as { _handle: { readStop(): void } | null })._handle?.readStop()
      this.handOn(socket, head)
    }
    socket.on('error', () => {})
    socket.on('close', () => clearTimeout(timer))
    socket.on('data', read)
  }
  private handOn(socket: Socket, head: string): void {
    const [, first = ''] = /^[A-Z]+ \/([^/? ]*)/.exec(head) ?? []
    const version = this.versions.get(first.slice(0, 2)) ?? this.newest
    if (first === 'health') answer(socket, '200 OK', 'application/json', JSON.stringify(this.health()))
    else if (version) version.visit(socket, head)
    else answer(socket, '503 Service Unavailable', 'text/plain', 'Starting')
  }
  private sum(what: keyof Count): number {
    return [...this.versions.values()].reduce((sum, { count }) => sum + count[what], 0)
  }
  private health(): object {
    const versions = [...this.versions.values()].map(({ commit, count: { rooms, players, watchers } }) => ({ commit, rooms, players, watchers }))
    return { commit: this.newest?.commit ?? null, ...this.numbers(), versions }
  }
  /** Processor in percent of one, memory and bytes in megabytes, since the hour began. */
  private numbers(): { [K in keyof Count]: number } {
    const { at, before, gone } = this.hour
    const since = (what: 'processor' | 'up' | 'down'): number => [...this.versions.values()].reduce((sum, version) => sum + version.count[what] - (before.get(version)?.[what] ?? 0), gone[what])
    const mega = (bytes: number): number => Math.round(bytes / 1e5) / 10
    return {
      rooms: this.sum('rooms'), players: this.sum('players'), watchers: this.sum('watchers'), memory: Math.round(mega(this.sum('memory') + process.memoryUsage.rss())),
      processor: Math.round(since('processor') / Math.max(1, Date.now() - at) * 1000) / 10, up: mega(since('up')), down: mega(since('down')),
    }
  }

  /** Every few seconds. */
  look(): void {
    const now = Date.now()
    for (const version of this.versions.values()) {
      if (now - version.heardAt > 60 * SECOND) version.end()
    }
    const used = this.sum('memory')
    for (const version of this.versions.values()) version.tell({ kind: 'full', is: used > FULL })
    if (used > TOO_FULL) [...this.versions.values()].sort((a, b) => b.count.memory - a.count.memory)[0]?.tell({ kind: 'shrink' })
    this.hour.rooms = Math.max(this.hour.rooms, this.sum('rooms'))
    if (Math.floor(now / HOUR) !== Math.floor(this.hour.at / HOUR)) {
      const { rooms, players, watchers, processor, memory, up, down } = this.numbers()
      log(`rooms ${rooms} (most ${this.hour.rooms}), players ${players}, watchers ${watchers}, processor ${processor} %, memory ${memory} MB, up ${up} MB, down ${down} MB, versions ${this.versions.size}`)
      this.hour = { at: now, rooms, before: new Map([...this.versions.values()].map(version => [version, version.count])), gone: { processor: 0, up: 0, down: 0 } }
    }
    if (this.isOutdated && this.sum('rooms') === 0) {
      log('starts again, since this process itself has a new version')
      process.exit()
    }
  }

  /** What is checked out has changed. */
  async update(): Promise<string> {
    const commit = git('rev-parse', 'HEAD')
    if (commit !== this.newest?.commit) await this.start(commit)
    if (readFileSync(import.meta.filename).equals(this.program)) return 'New rooms are on it now.'
    // Only systemd starts it again.
    this.isOutdated = process.env.INVOCATION_ID !== undefined
    return `New rooms are on it now. tools/relay.ts itself has changed too: it ${this.isOutdated ? 'starts again when there is no room' : 'has to be started again'}.`
  }
}

function answer(socket: Socket, status: string, type: string, body: string): void {
  socket.end(`HTTP/1.1 ${status}\r\ncontent-type: ${type}\r\ncontent-length: ${Buffer.byteLength(body)}\r\ncache-control: no-store\r\nretry-after: 5\r\nconnection: close\r\n\r\n${body}`)
  setTimeout(() => socket.destroy(), 5 * SECOND).unref()
}

const listen = (server: Server, ...where: [string] | [number, string?]): Promise<void> =>
  new Promise((resolve, reject) => server.once('error', reject).listen(...(where as [number]), resolve))
/** What the running relay says when it is told to look at what is checked out, or null when none runs. */
const knock = (): Promise<string | null> =>
  new Promise(resolve => {
    let said = ''
    connect(DOOR).on('data', piece => (said += piece)).on('end', () => resolve(said)).on('error', () => resolve(null)).end('update')
  })

async function serve(port: number, isProxied: boolean): Promise<void> {
  const front = new Front(isProxied)
  const server = createServer(socket => front.receive(socket))
  server.maxConnections = 1000
  await listen(server, port, ...(isProxied ? ['127.0.0.1'] : []) as [string?])
  // A second one would not have got the port, so this door is an old one.
  mkdirSync(place, { recursive: true })
  rmSync(DOOR, { force: true })
  await listen(createServer({ allowHalfOpen: true }, socket => {
    socket.on('error', () => {}).once('data', () => void front.update().catch(reason).then(said => socket.end(said)))
  }), DOOR)
  log(`starts on port ${port}`)
  const commit = git('rev-parse', 'HEAD')
  await make(commit)
  await front.start(commit)
  setInterval(() => front.look(), 5 * SECOND)
}

async function update(wanted?: string): Promise<void> {
  if (!wanted) git('fetch', 'origin', 'main')
  const commit = git('rev-parse', `${wanted ?? 'FETCH_HEAD'}^{commit}`)
  await make(commit)
  git('checkout', '--detach', commit)
  console.log(`${commit.slice(0, 8)}: ${await knock() ?? 'No relay runs here.'}`)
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
NoNewPrivileges=yes

[Install]
WantedBy=default.target
`)
  await run(root, 'systemctl', '--user', 'daemon-reload')
  await run(root, 'systemctl', '--user', 'enable', 'generals-relay')
  await run(root, 'systemctl', '--user', 'restart', 'generals-relay')
  await run(root, 'loginctl', 'enable-linger')
}

if (process.argv[1] === import.meta.filename) {
  const words = process.argv.slice(2).filter(word => word !== '--proxy')
  const isProxied = words.length < process.argv.length - 2
  const [command = '8080', more] = words
  try {
    if (command === 'update') await update(more)
    else if (command === 'install') await install(process.argv.slice(3))
    else if (/^\d+$/.test(command)) await serve(Number(command), isProxied)
    else throw new Error('usage: node tools/relay.ts [PORT] [--proxy] | update [COMMIT] | install [PORT] [--proxy]')
  } catch (error) {
    console.error(reason(error))
    process.exit(1)
  }
}
