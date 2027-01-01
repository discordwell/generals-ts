// Invented time and invented lines, so that hours of games over the relay run in seconds: the relay and the clients are the real ones.

import type { Client, Connect } from '../src/net/client.ts'
import { blocksOf } from '../src/net/game.ts'
import { BRIDGED, CHANGES, type FrameEntry } from '../src/net/line.ts'
import { giverIn, isAnew, Pack } from '../src/net/pack.ts'
import { type Referee } from '../src/net/referee.ts'
import type { Store } from '../src/net/streams.ts'
import type { Connection } from '../src/net/member.ts'
import { joined } from '../src/net/bytes.ts'
import { Relay } from '../src/net/relay.ts'
import type { Shelf } from '../src/net/shelf.ts'

export function dice(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = state + 0x6D2B79F5 | 0
    let t = Math.imul(state ^ state >>> 15, 1 | state)
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
    return ((t ^ t >>> 14) >>> 0) / 0x100000000
  }
}

/** What happens and when. */
export class World {
  now: number = 0
  readonly random: () => number
  private readonly heap: { at: number; order: number; then: () => void }[] = []
  private order: number = 0

  constructor(seed: number) {
    this.random = dice(seed)
  }
  bytes = (size: number): Uint8Array => {
    const bytes = new Uint8Array(size)
    for (let i = 0; i < size; ++i) bytes[i] = this.random() * 256
    return bytes
  }

  at(time: number, then: () => void): void {
    const { heap } = this
    const entry = { at: Math.max(time, this.now), order: ++this.order, then }
    let place = heap.push(entry) - 1
    for (let up = place - 1 >> 1; place > 0 && isBefore(entry, heap[up]!); up = place - 1 >> 1) {
      heap[place] = heap[up]!
      place = up
    }
    heap[place] = entry
  }
  runTo(time: number): void {
    while (this.heap.length > 0 && this.heap[0]!.at <= time) {
      const { at, then } = this.pop()
      this.now = at
      then()
    }
    this.now = time
  }
  private pop(): { at: number; then: () => void } {
    const { heap } = this
    const first = heap[0]!
    const last = heap.pop()!
    if (heap.length === 0) return first
    let place = 0
    for (;;) {
      let down = place * 2 + 1
      if (down >= heap.length) break
      if (down + 1 < heap.length && isBefore(heap[down + 1]!, heap[down]!)) ++down
      if (!isBefore(heap[down]!, last)) break
      heap[place] = heap[down]!
      place = down
    }
    heap[place] = last
    return first
  }
}
const isBefore = (a: { at: number; order: number }, b: { at: number; order: number }): boolean => a.at < b.at || (a.at === b.at && a.order < b.order)

/** Lets the relay's clock run in the world, as long as it is there. */
export function runRelay(world: World, relay: Relay, isThere = (): boolean => true): void {
  const step = (): void => {
    if (!isThere()) return
    const next = relay.step(world.now)
    // Clocks of real machines wake up late.
    world.at(Math.max(next, world.now + 1) + world.random() * 1.5, step)
  }
  step()
}

/** A relay whose program may end at any moment and start again. */
export class Service implements Shelf {
  /** Null while there is none. */
  relay: Relay | null = null
  /** What is kept, as on a disk: the rooms, and the states of engines, whose names have a `-` in them. */
  readonly files = new Map<string, Uint8Array[]>()
  isFull = false
  /** Of what stood again. */
  readonly stood: number[] = []
  private readonly world: World
  /** The last end was no power cut. */
  private isWhole = true

  constructor(world: World) {
    this.world = world
    this.start()
  }
  begin(code: string, bytes: Uint8Array): boolean {
    this.files.delete(code)
    if (!this.isFull) this.files.set(code, [bytes])
    return !this.isFull
  }
  add(code: string, bytes: Uint8Array): boolean {
    if (this.isFull) this.files.delete(code)
    this.files.get(code)?.push(bytes)
    return !this.isFull
  }
  read(name: string): Uint8Array | null {
    const pieces = this.files.get(name)
    return pieces ? joined(pieces) : null
  }
  remove(code: string): void {
    this.files.delete(code)
  }
  /** Of rooms. */
  get rooms(): string[] {
    return [...this.files.keys()].filter(name => !name.includes('-'))
  }
  start(): void {
    const { world } = this
    const relay = this.relay = new Relay(world.bytes)
    relay.shelf = this
    for (const code of this.rooms) {
      const pieces = this.files.get(code)!
      const bytes = joined(pieces)
      const size = relay.again(bytes, world.now, { isWhole: this.isWhole })
      this.stood.push(size ?? 0)
      if (size === null) this.files.delete(code)
      else this.files.set(code, [bytes.slice(0, size)])
    }
    for (const name of this.files.keys()) if (name.includes('-') && !relay.saved.has(name)) this.files.delete(name)
    runRelay(world, relay, () => this.relay === relay)
  }
  /** With a power cut the last bytes of each file are lost: so many of them, but not of what it began with. A file that is written anew takes the place of the old one only when it is whole (tools/relay/shelf.ts). */
  end(lost = 0): void {
    this.relay = null
    this.isWhole = lost === 0
    for (const [code, pieces] of this.files) {
      const bytes = joined(pieces)
      this.files.set(code, [bytes.slice(0, Math.max(code.includes('-') ? 0 : pieces[0]?.length ?? 0, bytes.length - lost))])
    }
  }
}

/** Bytes to the relay and from it, with the heads of all layers. */
export interface Traffic {
  up: number
  down: number
}
/** Of a packet: IP 20, TCP with its clock 32, TLS 1.3 22, WebSocket 2 or 4, and 4 more upwards. The other side confirms each packet with one of 52. Without WebSocket UDP 8 and DTLS 29 in place of all that. */
export const headsOf = (size: number, isUp: boolean): number => 74 + (size < 126 ? 2 : 4) + (isUp ? 4 : 0)
const CONFIRMS = 52
const DATAGRAM = 57

/** A line that carries only so much: what is too much waits before it, and all that comes behind it too. Several lines may go over the same one. */
export class Narrow {
  /** Bytes in a millisecond. */
  readonly rate: number
  private freeAt: number = 0

  constructor(megabits: number) {
    this.rate = megabits * 125
  }
  /** When the last of so many bytes is through. */
  pass(size: number, now: number): number {
    return (this.freeAt = Math.max(this.freeAt, now) + size / this.rate)
  }
}

export interface LineKind {
  /** Milliseconds to the relay and back. */
  roundTrip: number
  /** Of both directions, 0 to 1. */
  loss: number
  /** Milliseconds that a packet may be late at most. So packets come out of order. */
  jitter?: number
  /** WebSockets side by side, as in abreast.ts. In each a lost packet is sent again after a round trip, and all behind it wait. 0: packets get lost. */
  sockets: number
  /** Nothing goes through from the first time to the second. */
  breaks?: [number, number][]
  /** Is counted up. */
  traffic?: Traffic
  /** To the relay, and from it. */
  up?: Narrow
  down?: Narrow
}

/** A line to the relay. */
export function line(world: World, where: Relay | Service, kind: LineKind, address = 'a'): Connect {
  const relayNow = (): Relay | null => where instanceof Service ? where.relay : where
  const { roundTrip, loss, jitter = 0, sockets, breaks = [] } = kind
  const brokenUntil = (time: number): number => breaks.find(([from, to]) => time >= from && time < to)?.[1] ?? 0
  return events => {
    let isClosed = false
    /** The one at the other end. When its program has ended the system there says so, but not to a line that only loses packets. */
    let relay: Relay | null = null
    const isGone = (): boolean => relay !== null && relay !== relayNow()
    const look = (): void => {
      if (isClosed) return
      if (isGone() && sockets > 0) return close(true)
      if (where instanceof Service) world.at(world.now + 50, look)
    }
    /** One direction. */
    const way = (direction: 'up' | 'down', arrive: (packet: Uint8Array) => void): ((packet: Uint8Array) => void) => {
      const last = new Array<number>(sockets).fill(0)
      let turn = 0
      return packet => {
        if (isClosed) return
        if (kind.traffic) {
          kind.traffic[direction] += packet.length + (sockets > 0 ? headsOf(packet.length, direction === 'up') : DATAGRAM)
          if (sockets > 0) kind.traffic[direction === 'up' ? 'down' : 'up'] += CONFIRMS
        }
        const through = kind[direction]?.pass(packet.length + (sockets > 0 ? headsOf(packet.length, direction === 'up') : DATAGRAM), world.now) ?? world.now
        const time = through - world.now + roundTrip / 2 + world.random() ** 3 * jitter
        if (sockets === 0) {
          if (brokenUntil(world.now) || world.random() < loss) return
          world.at(world.now + time, () => arrive(packet))
          if (world.random() < 0.01) world.at(world.now + time + world.random() * 100, () => arrive(packet))
          return
        }
        let sent = world.now
        for (let wait = roundTrip + 100; brokenUntil(sent) || world.random() < loss; wait *= 2) sent += wait
        turn = (turn + 1) % sockets
        last[turn] = Math.max(last[turn]!, sent + time)
        world.at(last[turn]!, () => arrive(packet))
      }
    }
    const connection: Connection = {
      most: sockets > 0 ? 0x4000 : 1200,
      repeats: sockets > 0 ? sockets - 1 : Infinity,
      send: way('down', packet => void (isClosed || events.packet(packet))),
      close: () => close(true),
    }
    const close = (isByRelay: boolean): void => {
      // What was sent before still arrives.
      world.at(world.now + roundTrip / 2 + jitter + 1, () => {
        if (isClosed) return
        isClosed = true
        if (!isGone()) relay?.closed(connection, world.now)
        if (isByRelay) events.closed()
      })
    }
    const up = way('up', packet => void (isGone() || relay?.receive(connection, packet, world.now)))
    const open = (): void => {
      if (isClosed) return
      if (brokenUntil(world.now)) return world.at(world.now + 1000, open)
      relay = relayNow()
      if (!relay) return close(true)
      relay.open(connection, address, world.now)
      events.opened()
      look()
    }
    world.at(world.now + roundTrip * 1.5, open)
    return { most: connection.most, repeats: connection.repeats, send: up, close: () => close(false) }
  }
}

export interface Machine {
  /** Milliseconds between two pictures. */
  picture: number
  /** Milliseconds that a frame of the game costs, and a picture. */
  frame: number
  draw: number
  /** Milliseconds for loading the map. */
  load: number
  /** Again and again something holds it up, and a frame takes longer: from one time to the next, for how long, and how much a frame takes then, all in milliseconds. */
  spells?: { every: number; lasts: number; frame: number }
  /** And so it is when the game begins, for so many milliseconds. */
  begins?: { lasts: number; frame: number }
}
export const MACHINE: Machine = { picture: 1000 / 60, frame: 4, draw: 0, load: 3000 }

const sumOf = (bytes: Uint8Array): number => bytes.reduce((sum, byte) => Math.imul(sum ^ byte, 0x01000193), 0x811C9DC5)

/** As many bytes as an engine would give, which say one number and have to come as they are. */
function bytesOf(number: number, size: number): Uint8Array {
  const random = dice(number), bytes = new Uint8Array(size)
  new DataView(bytes.buffer).setUint32(0, number)
  for (let i = 4; i < size; ++i) bytes[i] = random() * 256
  return bytes
}
/** 0 when something of them is another one. */
export function numberIn(bytes: Uint8Array): number {
  const number = new DataView(bytes.buffer).getUint32(0), wanted = bytesOf(number, bytes.length)
  return bytes.every((byte, i) => byte === wanted[i]) ? number : 0
}

/** What a machine says of its state in each hundredth frame: as in the engine in Rust another number than when it is asked for the sum of all of it. */
export const wordOf = (state: number): number => ~state >>> 0

/** The state of a game behind an entry of a frame */
export const mixed = (state: number, entry: FrameEntry): number => Math.imul(Math.imul(state ^ entry.slot, 0x01000193) ^ ('bytes' in entry ? sumOf(entry.bytes) : CHANGES.indexOf(entry.change)), 0x01000193)

/** A referee as the relay sees him, who reckons as the robots do. */
export class Seeing implements Referee {
  private pack: Pack
  private readonly slots: number
  private at = 0
  private isAsked = false
  private said: { frame: number; sum: number }[] = []
  private readonly given = new Map<number, number>()
  readonly states: number[] = [0]
  /** In this frame something goes wrong in this machine. */
  partsAt = Infinity
  isGone = false
  winners: readonly number[] | null = null
  ended: 'over' | 'wrong' | null = null

  constructor(slots: number) {
    this.slots = slots
    this.pack = new Pack(slots)
  }
  follow(stream: Store): void {
    for (const { at, block } of blocksOf(stream.read(this.at, stream.length))) {
      if (this.at + at === 0) continue
      if (isAnew(block)) {
        this.pack = new Pack(this.slots)
        this.isAsked = giverIn(block) !== null
        continue
      }
      const frame = this.states.length, state = (this.pack.read(block).reduce(mixed, this.states[frame - 1]!) ^ Number(frame === this.partsAt)) >>> 0
      this.states.push(state)
      if (this.isAsked || frame % 100 === 0) this.said.push({ frame, sum: this.isAsked ? state : wordOf(state) })
      if (this.isAsked) this.given.set(frame, state)
      this.isAsked = false
    }
    this.at = stream.length
  }
  sums(): readonly { frame: number; sum: number }[] { return this.said.splice(0) }
  state(frame: number): { sum: number; bytes: Uint8Array } | null {
    const sum = this.given.get(frame)
    return sum === undefined ? null : { sum, bytes: bytesOf(sum, 1 << 20) }
  }
  end(why: 'over' | 'wrong'): void {
    this.ended = why
    this.isGone = true
  }
}

/** So many milliseconds after an order one of his has to have come back to whoever gave it. */
const UNHEARD = 15_000

/** Somebody who plays: runs the frames when they are due, gives orders, and keeps what came of it. */
export class Robot {
  client: Client
  /** For each frame a number made of all entries up to it. */
  readonly states: number[] = [0]
  readonly delays: number[] = []
  /** Milliseconds for which his pictures stood still, when it was more than two and a half frames and the clock was running. */
  readonly stalls: number[] = []
  readonly events: string[] = []
  /** What the relay has written into the frames, and when it ran here. */
  readonly changes: { frame: number; slot: number; change: (typeof CHANGES)[number]; at: number }[] = []
  /** Milliseconds for which the clock stood still while he was there. */
  held: number = 0
  game: number = 0
  /** His place in the game. In the room he may get another one before he has seen the end. */
  private slot: number = -1
  ordersInMinute: number
  isStopped = false
  private isReloaded = false
  private readonly world: World
  private readonly machine: Machine
  /** On their way: when they went, and what is in them. */
  private orders: { at: number; sum: number }[] = []
  /** Since then the clock has run for him, his army has been his, and nothing that he has ordered has come. */
  private heardSince = 0
  /** He sends so much beside his orders that these wait behind it, and that is his own affair. */
  isFlooding = false
  private movedAt: number = 0
  private loadedAt: number = Infinity
  /** When he had the map. */
  beganAt: number = 0
  /** The state that goes from one machine to another has so many bytes, all of them made of the one number that it is here. 0: this engine cannot do that. */
  stateSize = 0
  /** In this frame something goes wrong in this machine. */
  partsAt = Infinity
  /** From one word of his state to the next, in frames: as the engine in TypeScript has it. The one in Rust says one each 20. */
  each = 100
  /** His page plays on and says no sum of its state any more, or 0, until it has the state of another one. */
  says: 'sums' | 'nothing' | 'zero' = 'sums'
  /** When he went on from the state of another one, and behind which frame. */
  readonly took: { at: number; frame: number }[] = []
  /** The one that he plays: the same one begins again when what he had of it was wrong. */
  private setup: Client['setup'] = null

  constructor(world: World, client: Client, machine: Partial<Machine> = {}, ordersInMinute = 90) {
    this.world = world
    this.client = client
    this.machine = { ...MACHINE, ...machine }
    this.ordersInMinute = ordersInMinute
    this.look()
  }
  private look(): void {
    if (this.isStopped) return
    const start = this.world.now
    const cost = this.play(start)
    this.world.at(Math.max(start + this.machine.picture, start + cost), () => this.look())
  }
  /** The other page of the same player. */
  reload(client: Client): void {
    this.client = client
    this.setup = null
    this.isReloaded = true
  }
  /** What a frame takes this machine now. */
  private costOf(now: number): number {
    const { frame, spells, begins } = this.machine, plays = now - this.beganAt
    if (begins && plays < begins.lasts) return begins.frame
    return spells && plays % spells.every > spells.every - spells.lasts ? spells.frame : frame
  }
  private play(now: number): number {
    const { client, machine } = this, cost = this.costOf(now)
    client.step()
    for (const event of client.events()) this.events.push(`${Math.round(now)} ${JSON.stringify(event)}`)
    if (!client.setup) return 0
    if (client.setup !== this.setup) {
      // The same game once more, or one that goes on from an earlier moment of the last: his own orders of then come too.
      if (this.setup || client.setup.game === this.game) this.isReloaded = true
      this.setup = client.setup
      this.game = client.setup.game
      this.states.length = 1
      this.changes.length = 0
      this.orders = []
      this.loadedAt = now + machine.load
      return machine.load
    }
    this.slot = client.slot // The game may be here before the room, on a line that loses packets.
    if (now >= this.loadedAt) {
      this.loadedAt = Infinity
      client.loaded(100)
      this.movedAt = this.beganAt = now
    }
    // As in the page: a game begins with its first frame, and only one that has begun takes a state.
    const state = this.states.length > 1 ? client.state() : null
    if (state) {
      const number = numberIn(state.bytes)
      // Of the frames before it he knows nothing any more.
      this.states.length = 0
      this.states.length = state.frame
      this.states.push(number)
      this.took.push({ at: now, frame: state.frame })
      this.says = 'sums'
      this.orders = []
      this.isReloaded = true
      client.took(number)
      return cost
    }
    const isHeld = client.room?.held !== null
    // As GameEngine.updateLogic does it: a picture at least each 66 ms, unless he is far behind.
    const due = client.due(now, 8)
    const frames = client.progress.closed - client.progress.ran > 90 ? due : Math.min(due, Math.max(1, Math.floor((66 - machine.draw) / cost)))
    for (let count = 0; count < frames; ++count) {
      const frame = this.states.length
      const entries = client.take(frame)!
      let state = this.states[frame - 1]!
      for (const entry of entries) {
        state = mixed(state, entry)
        if (!('bytes' in entry)) this.changes.push({ frame, slot: entry.slot, change: entry.change, at: now })
        else {
          const sum = sumOf(entry.bytes)
          if (entry.slot !== this.slot || this.orders.length === 0) continue
          const place = this.orders.findIndex(order => order.sum === sum)
          if (place < 0 && this.isReloaded) continue // From the page before.
          if (place !== 0) throw new Error(`frame ${frame}: an order is lost, changed or out of its place`)
          this.delays.push(now - this.orders.shift()!.at)
          this.heardSince = now
        }
      }
      if (frame >= this.partsAt) {
        this.partsAt = Infinity
        state ^= 1 << this.world.random() * 32
      }
      this.states.push(state >>> 0)
      const asked = client.asks(frame)
      if (asked === 'state') client.give(frame, bytesOf(state >>> 0, this.stateSize))
      const sum = asked ? state >>> 0 : frame % this.each === 0 ? wordOf(state) : null
      client.ran(frame, sum === null || this.says === 'nothing' ? null : this.says === 'zero' ? 0 : sum)
    }
    const { ran, closed } = client.progress, { room, slot } = client, seat = room?.seats.find(({ place }) => place === slot)
    if (room?.phase !== 'playing' || isHeld || client.isLost || client.closed !== null || !seat?.isHere || seat.isLetGo || seat.isOut || closed - ran >= 60) this.heardSince = now
    else if (!this.isFlooding && this.orders.length > 0 && now - Math.max(this.heardSince, this.orders[0]!.at) > UNHEARD) throw new Error(`frame ${ran}: what he has ordered does not count, ${this.orders.length} times`)
    if (isHeld) this.held += machine.picture
    if (isHeld || frames > 0 || client.time(now) < ran + 1 + BRIDGED) {
      if (!isHeld && now - this.movedAt > 84 / client.speed && this.states.length > 30) this.stalls.push(now - this.movedAt)
      this.movedAt = now
    }
    if (client.slot >= 0 && ran > 0 && closed - ran < 60 && this.world.random() * 60_000 < this.ordersInMinute * machine.picture) {
      const size = this.world.random() < 0.03 ? 4000 : 8 + Math.floor(this.world.random() * 50)
      this.give(this.world.bytes(size))
    }
    return machine.draw + frames * cost
  }
  give(...orders: Uint8Array[]): void {
    for (const order of orders) this.orders.push({ at: this.world.now, sum: sumOf(order) })
    this.client.send(...orders)
  }
}
