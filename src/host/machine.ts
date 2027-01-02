// The computer of a player works the match of his room out for all: the program of rust/host as WebAssembly, whose lines and whose disk are the relay's (rust/host/src/{pagenet,disk}.rs). It runs in a worker of his page, or in the program of whoever hosts at home: what differs there is given to it.

import { fromBytes, toBytes } from '../net/bytes.ts'
import { PIECE as PIECE_OF_MATCH, toMachine } from '../net/machines.ts'
import { BROUGHT, DISK, type FromPage, fromPage, LANES, MOST_SAID, PAGE_HOST, PIECE, SAVED, type ToPage, toPage } from '../net/pagehost.ts'
import type { Letter } from '../rust/functions.ts'
import { initialize, type Program } from '../rust/program.ts'

/** What rust/web/src/host.rs gives. */
interface Exports {
  host_room(size: number): number
  host_chance(): void
  host_keep(name: number): void
  host_start(threads: number, tries: number, follows: number): void
  host_hear(word: number, line: number): void
}
/** Words of rust/host/src/pagenet.rs, to the program and from it */
const OPENED = 0, MESSAGE = 1, CLOSED = 2, WAITS = 3, FOLLOWED = 4, ENTRIES = 5, LEADS = 6, ALL = 7
const SEND = 0
/** The number of the line that is the relay itself */
const RELAY = 0
/** More random bytes than a match asks for. */
const CHANCE = 1 << 16
/** Milliseconds: until a line that has broken off is opened again, without a word of the relay until it is taken for dead, and between two looks. */
const AGAIN = 300, SILENT = 6000, LOOKS = 1000
/** So long after a match two of the three lines are closed. */
const RESTS = 10_000
/** So many looks lie between two words about it. */
const TELLS = 60
/** So often it is looked what the lines have not taken yet, and so much of it is no reason to wait: a browser hands over what it has in its own time. */
const DRAINS = 15, FREE = 1 << 15
/** A state goes to the relay beside the letters, and nothing may wait behind it. So much more than at best a piece may take, in milliseconds, before there are fewer of them on the way. */
const LATE = 30, MOST_AHEAD = 64

/** So many workers the program needs beside the one that loads it: the match itself, what helps it with the rules, the letters with their helpers, who writes a state down, and the match once more: for those who watch it later, or while it is only played along. */
export const helpersFor = (threads: number): number => 1 + (threads - 1) + 1 + (Math.ceil(threads / 2) - 1) + 1 + threads

export interface WhoPlays { code: string; token: Uint8Array; threads: number; loads: number }
/** What a browser and Node have each in its own way. */
export interface Around {
  /** A WebSocket to the relay's /host/NAME. */
  connect(name: string): WebSocket
  /** The program, loaded and not begun, with what it needs of this map. `said` hears what it says from any of its threads, and `failed` that it has ended. */
  load(map: string, said: (letter: Letter) => void, failed: (error: string) => void): Promise<Program>
  pack(bytes: Uint8Array): Promise<Uint8Array>
  unpack(bytes: Uint8Array): Promise<Uint8Array>
  say(what: string): void
}
type Begins = Extract<ToPage, { kind: 'begins' }>
interface File { bytes: Uint8Array; isPacked: boolean }

/** A program with one match in it. */
class Running {
  isOver = false
  private program: Program | null = null
  private waiting: [word: number, line: number, bytes: Uint8Array][] = []

  constructor(around: Around, files: ReadonlyMap<string, File>, threads: number, { match, map, tries, follows }: Begins, hear: (letter: Letter) => void, failed: (error: string, hasBegun: boolean) => void) {
    const fails = (error: unknown): void => {
      if (this.isOver) return
      this.end()
      failed(String((error as Error).stack ?? error), this.program !== null)
    }
    const begin = async (): Promise<void> => {
      const began = performance.now()
      const [program, all] = await Promise.all([
        around.load(map, letter => { if (!this.isOver) hear(letter) }, fails),
        Promise.all([...files].map(async ([name, { bytes, isPacked }]) => [name, isPacked ? await around.unpack(bytes) : bytes] as const)),
      ])
      if (this.isOver) return program.end()
      this.program = program
      initialize(program)
      const exports = program.exports as unknown as Exports
      const random = new Uint8Array(CHANCE)
      for (let at = 0; at < CHANCE; at += 1 << 14) crypto.getRandomValues(random.subarray(at, at + (1 << 14)))
      this.put(random)
      exports.host_chance()
      for (const [name, bytes] of all.filter(([name]) => name !== BROUGHT)) {
        const called = new TextEncoder().encode(name)
        this.put(called, bytes)
        exports.host_keep(called.length)
      }
      exports.host_start(threads, tries, Number(follows))
      // As the relay says it to a machine of its own
      const brought = all.find(([name]) => name === BROUGHT)?.[1] ?? new Uint8Array()
      for (let at = 0; at < brought.length; at += PIECE_OF_MATCH) this.tell(MESSAGE, RELAY, toBytes(toMachine, { kind: 'saved', match, at, bytes: brought.subarray(at, at + PIECE_OF_MATCH) }))
      around.say(`the program has begun after ${Math.round(performance.now() - began)} ms, with ${all.length} files of the match`)
      for (const [word, line, bytes] of this.waiting.splice(0)) this.tell(word, line, bytes)
    }
    begin().catch(fails)
  }
  private put(...parts: Uint8Array[]): void {
    const { exports, memory } = this.program!
    let at = (exports as unknown as Exports).host_room(parts.reduce((sum, part) => sum + part.length, 0))
    const all = new Uint8Array(memory.buffer)
    for (const part of parts) {
      all.set(part, at)
      at += part.length
    }
  }
  tell(word: number, line: number, bytes: Uint8Array): void {
    if (this.isOver) return
    if (!this.program) return void this.waiting.push([word, line, bytes.slice()])
    this.put(bytes)
    ;(this.program.exports as unknown as Exports).host_hear(word, line)
  }
  /** What its memory has grown to */
  get megabytes(): number { return Math.round((this.program?.memory.buffer.byteLength ?? 0) / 1e6) }
  end(): void {
    this.isOver = true
    this.program?.end()
  }
}

const isSaved = ({ name }: { name: string }): boolean => name.startsWith(SAVED)
interface Load { name: string; bytes: Uint8Array; sent: number }
/** What is large on its way to the relay, in small pieces, and only so many at once that the letters beside them do not come later for it. A state goes before what the host wants for another day: without it nobody could go on with the match. */
export class Freight {
  private readonly send: (piece: Extract<FromPage, { kind: 'piece' }>) => void
  private loads: Load[] = []
  /** Where each piece begins of which nobody has said yet that it is there, and when it was sent */
  private flying: { from: number; sentAt: number }[] = []
  private ahead = 2
  private best = Infinity
  /** Of the pieces since the number was changed last: how many have come, and how long the quickest took */
  private count = 0
  private least = Infinity

  constructor(send: (piece: Extract<FromPage, { kind: 'piece' }>) => void) { this.send = send }
  take(name: string, bytes: Uint8Array): void {
    const load = { name, bytes, sent: 0 }
    // An older state is of no use any more. But one that is half there comes to its end, or over a line that takes longer for each than the time between two of them none would ever be whole.
    this.loads = isSaved(load) ? [...this.loads, load] : [...this.loads.filter(other => !isSaved(other) && other.sent > 0), load, ...this.loads.filter(isSaved)]
    this.go()
  }
  /** The piece that begins there has come, and it is this time now. */
  arrived(from: number, now: number): void {
    // One from before everything began anew
    if (this.flying[0]?.from !== from) return
    const took = now - this.flying.shift()!.sentAt
    this.best = Math.min(this.best, took)
    this.least = Math.min(this.least, took)
    // In front of a full line all of them wait. Behind a lost packet some do, and that says nothing.
    if (++this.count >= this.ahead) {
      this.ahead = this.least > this.best + LATE ? Math.max(1, this.ahead / 2) : Math.min(MOST_AHEAD, this.ahead + Math.max(1, this.ahead / 4))
      this.count = 0
      this.least = Infinity
    }
    this.go()
  }
  private go(): void {
    while (this.loads[0] && this.flying.length < Math.floor(this.ahead)) {
      const load = this.loads[0], { name, bytes, sent: at } = load
      this.flying.push({ from: at, sentAt: performance.now() })
      this.send({ kind: 'piece', name, size: bytes.length, at, bytes: bytes.subarray(at, load.sent = at + PIECE) })
      if (load.sent >= bytes.length) this.loads.shift()
    }
  }
  /** Nobody knows what of it has come. The states are given once more, and what the host wants for another day begins anew. */
  again(): void {
    const all = this.loads.filter(isSaved)
    this.clear()
    for (const { name, bytes } of all) this.take(name, bytes)
  }
  /** No state that is not there yet has been. */
  goesBack(): void { this.loads = this.loads.filter(isSaved) }
  clear(): void {
    this.loads = []
    this.flying = []
    this.best = this.least = Infinity
    this.count = 0
  }
}

export class HostMachine {
  private readonly around: Around
  private readonly who: WhoPlays
  private readonly life = crypto.getRandomValues(new Uint32Array(1))[0]!
  private readonly name = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  private readonly lanes: (WebSocket | null)[] = Array.from({ length: LANES }, () => null)
  /** So many of them are open: in a room of sixty-four most pages never play, and then one is enough. */
  private needs = 1
  private idleAt = 0
  private readonly told = Array.from({ length: LANES }, () => 0)
  private readonly clocks: ReturnType<typeof setInterval>[] = []
  private heardAt = performance.now()
  private looks = 0
  private saidAt = 0
  /** The last times that an answer took. Before the first one nobody knows. */
  private took = [0]
  private files = new Map<string, File>()
  private begins: Begins | null = null
  /** Another page leads the match that this one plays along. */
  private follows = false
  /** What the relay has given for it: pagehost.ts, `word` */
  private word: Uint8Array = new Uint8Array(16)
  /** The lines of guests that the program knows */
  private readonly guests = new Set<number>()
  private running: Running | null = null
  private isClosed = false
  /** Another page plays this match along, and gives the relay the states. */
  private isFollowed = false
  /** So often the match has gone back. */
  private backs = 0
  private readonly freight = new Freight(piece => this.say(piece))
  /** It plays this match, or '' */
  match = ''
  onMatch: (match: string) => void = () => {}

  constructor(around: Around, who: WhoPlays) {
    this.around = around
    this.who = who
    this.open(0)
    this.clocks.push(setInterval(() => this.look(), LOOKS), setInterval(() => this.drain(), DRAINS))
  }
  /** Its player goes: somebody else has to go on with the match. */
  close(): void {
    this.say({ kind: 'ends', why: 'goes' })
    this.isClosed = true
    this.stop()
    for (const clock of this.clocks) clearInterval(clock)
    for (const line of this.lanes) line?.close()
  }

  /** Its browser will soon hold it back, so the relay shall give the match to somebody else, if anybody is ready. */
  rests(): void { if (this.match && !this.follows) this.say({ kind: 'slow' }) }

  private open(lane: number): void {
    if (this.isClosed || this.lanes[lane] || lane >= this.needs) return
    const line = this.lanes[lane] = this.around.connect(`${this.name}${lane}`), { code, token, threads, loads } = this.who
    line.binaryType = 'arraybuffer'
    line.onopen = () => {
      line.send(toBytes(fromPage, { kind: 'hello', protocol: PAGE_HOST, lane, code, token, life: this.life, threads, loads, plays: this.match, map: this.match && this.begins!.map, follows: this.follows, word: this.word }) as Uint8Array<ArrayBuffer>)
    }
    line.onmessage = ({ data }) => {
      this.heardAt = performance.now()
      this.hear(fromBytes(toPage, new Uint8Array(data as ArrayBuffer)))
    }
    line.onclose = line.onerror = () => {
      if (this.lanes[lane] !== line) return
      this.lanes[lane] = null
      line.close()
      setTimeout(() => this.open(lane), AGAIN)
    }
  }
  private say(what: FromPage, lane = 0): void {
    const line = [this.lanes[lane], ...this.lanes].find(line => line?.readyState === WebSocket.OPEN)
    line?.send(toBytes(fromPage, what) as Uint8Array<ArrayBuffer>)
  }
  private look(): void {
    this.saidAt = performance.now()
    this.say({ kind: 'here', took: Math.ceil(Math.min(...this.took)) })
    if (this.running && ++this.looks % TELLS === 0) this.around.say(`match ${this.match}${this.follows ? ', which another one leads' : ''}: the program has ${this.running.megabytes} MB`)
    if (this.needs > 1 && !this.running && performance.now() - this.idleAt > RESTS) this.rest()
    if (performance.now() - this.heardAt < SILENT) return
    this.heardAt = performance.now()
    for (const line of this.lanes) line?.close()
  }
  /** What a line has not taken yet the program has to know: it writes no letters for whoever is behind it meanwhile. */
  private drain(): void {
    if (!this.running) return
    this.lanes.forEach((line, lane) => {
      const waits = line && line.bufferedAmount > FREE ? line.bufferedAmount : 0
      if (waits === this.told[lane]) return
      this.told[lane] = waits
      this.running!.tell(WAITS, lane, new Uint8Array(Uint32Array.of(waits).buffer))
    })
  }

  private hear(what: ToPage): void {
    switch (what.kind) {
      case 'begins':
        this.end()
        this.begins = what
        this.needs = LANES
        for (let lane = 1; lane < LANES; ++lane) this.open(lane)
        return
      case 'file': {
        const { name, isPacked, size, at, bytes } = what
        if (at === 0) this.files.set(name, { bytes: new Uint8Array(size), isPacked })
        this.files.get(name)?.bytes.set(bytes, at)
        return
      }
      case 'starts': {
        if (!this.begins) return
        const { match, follows } = this.begins, running: Running = new Running(this.around, this.files, this.who.threads, this.begins, letter => this.takes(letter), (error, hasBegun) => {
          this.around.say(`the program has ended: ${error}`)
          if (this.running !== running) return
          this.stop()
          this.say({ kind: 'ends', why: hasBegun ? 'fault' : 'cannot' })
        })
        this.running = running
        this.follows = follows
        this.files = new Map()
        this.onMatch(this.match = match)
        return
      }
      case 'entries': return this.running?.tell(ENTRIES, RELAY, what.bytes)
      case 'leads':
        this.follows = false
        return this.running?.tell(LEADS, RELAY, new Uint8Array())
      case 'word':
        this.word = what.word.slice()
        return
      case 'again':
        // One with a new number may have come over another of the three before this.
        for (const line of this.guests) if (line < what.from) {
          this.guests.delete(line)
          this.running?.tell(CLOSED, line, new Uint8Array())
        }
        this.freight.again()
        return this.running?.tell(ALL, RELAY, new Uint8Array())
      case 'followed':
        this.isFollowed = what.is
        return this.running?.tell(FOLLOWED, Number(what.is), new Uint8Array())
      case 'ends': return this.stop()
      case 'said': return this.running?.tell(MESSAGE, RELAY, what.bytes)
      case 'opened':
        this.guests.add(what.line)
        return this.running?.tell(OPENED, what.line, new TextEncoder().encode(what.name))
      case 'message': return this.running?.tell(MESSAGE, what.line, what.bytes)
      case 'closed':
        this.guests.delete(what.line)
        return this.running?.tell(CLOSED, what.line, new Uint8Array())
      case 'has': return this.freight.arrived(what.at, performance.now())
      case 'here':
        this.took = [...(this.took[0] === 0 ? [] : this.took.slice(-9)), performance.now() - this.saidAt]
        return
    }
  }
  private stop(): void {
    this.end()
    this.idleAt = performance.now()
  }
  /** It has not played for a while. */
  private rest(): void {
    this.needs = 1
    for (let lane = 1; lane < LANES; ++lane) {
      const line = this.lanes[lane]
      this.lanes[lane] = null
      line?.close()
    }
  }
  private end(): void {
    this.running?.end()
    this.running = null
    this.files = new Map()
    this.isFollowed = false
    this.guests.clear()
    this.freight.clear()
    if (this.match !== '') this.onMatch(this.match = '')
  }

  /** What the program says, from any of its threads */
  private takes([kind, data]: Letter): void {
    if (kind === 'lines') this.leadOn(data)
    else if (kind === 'disk') this.writeDown(data)
    else if (kind === 'save') {
      const seconds = new DataView(data.buffer, data.byteOffset).getUint32(0, true), { running } = this
      void this.around.pack(data.subarray(4)).then(packed => { if (this.running === running) this.freight.take(`${SAVED}${seconds}`, packed) })
    } else if (kind === 'slow') this.say({ kind: 'slow' })
    else if (kind === 'caught up') this.say({ kind: 'ready' })
  }
  private leadOn(data: Uint8Array): void {
    const view = new DataView(data.buffer, data.byteOffset, data.length)
    for (let at = 0; at < data.length;) {
      const word = data[at]!, line = view.getUint32(at + 1, true), size = view.getUint32(at + 5, true), bytes = data.subarray(at + 9, at + 9 + size)
      at += 9 + size
      if (line === RELAY) this.say({ kind: 'said', bytes })
      else this.say(word === SEND ? { kind: 'send', line, bytes } : { kind: 'close', line }, line % LANES)
    }
  }
  private writeDown(data: Uint8Array): void {
    const does = DISK[data[0]!]!, end = 2 + data[1]!, name = new TextDecoder().decode(data.subarray(2, end)), bytes = data.subarray(end)
    // Which states stay the relay decides, since it has them only when they are whole there.
    if (!name.startsWith('state-')) {
      // What both pages write down the relay has from the one that leads.
      if (this.follows) return
      if (does === 'back') {
        ++this.backs
        this.freight.goesBack()
      }
      // All of a long match at once is more than one message may have.
      this.say({ kind: 'disk', does, name, bytes: bytes.subarray(0, MOST_SAID) })
      for (let at = MOST_SAID; at < bytes.length; at += MOST_SAID) this.say({ kind: 'disk', does: 'add', name, bytes: bytes.subarray(at, at + MOST_SAID) })
      return
    }
    const { running, backs } = this
    if (does === 'write' && !this.isFollowed) void this.around.pack(bytes).then(packed => { if (this.running === running && this.backs === backs) this.freight.take(name, packed) })
  }
}
