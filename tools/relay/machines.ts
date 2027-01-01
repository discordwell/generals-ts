// The relay's end of the machines that play matches with Anti-maphack (rust/host). It says to one of them what to play, hears once a second how it stands, and leads the lines of the guests there without looking into them: so a guest needs no address
// but that of the relay, and when one of two machines dies he is with the other one as soon as his page has knocked again.

import type { IncomingMessage } from 'node:http'
import { connect as connectPlain, type Socket } from 'node:net'
import { connect as connectSecurely } from 'node:tls'
import { fromBytes, toBytes } from '../../src/net/bytes.ts'
import type { Army } from '../../src/net/protocol.ts'
import { type FromMachine, fromMachine, type Machines, type Match, type ToMachine, toMachine } from '../../src/net/machines.ts'

/** Milliseconds: after which what a machine has said last does not count any more, and until it is tried again. */
const OLD = 3500
const AGAIN = 1000
/** So long a guest's line may take to a machine. */
const REACHED = 2000
/** What a page asks for: /play/MATCH/NAME, where the name is that of one of its three lines. */
const PLAY = /^(?:\/[a-z0-9]+)?\/play\/([a-z0-9-]{1,40})\/([0-9a-f]{33})$/

type State = Extract<FromMachine, { kind: 'state' }>
/** One machine, at ws://ADDRESS or wss://ADDRESS. */
class Machine {
  readonly url: URL
  private readonly key: string
  private socket: WebSocket | null = null
  private last: { said: State; at: number } | null = null
  /** The last match that it has led. Another relay may have begun it, and when all is silent it is still known where it was. */
  led = ''
  /** The match that it cannot begin */
  refuses = ''
  /** What the computers of the match have that it leads */
  armies: Extract<FromMachine, { kind: 'armies' }> | null = null
  private isClosed = false

  constructor(address: string, key: string) {
    this.url = new URL(address)
    this.key = key
    this.open()
  }
  private open(): void {
    const socket = this.socket = new WebSocket(new URL('/steer', this.url))
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => socket.send(new TextEncoder().encode(this.key))
    socket.onmessage = ({ data }) => {
      try {
        const said = fromBytes(fromMachine, new Uint8Array(data as ArrayBuffer))
        if (said.kind === 'armies') return void (this.armies = said)
        if (said.kind === 'cannot') this.refuses = said.match
        this.last = said.kind === 'state' ? { said, at: performance.now() } : null
        if (said.kind === 'state' && said.match !== '') this.led = said.match
      } catch {
        socket.close()
      }
    }
    socket.onclose = () => {
      this.last = null
      setTimeout(() => this.isClosed || this.open(), AGAIN).unref()
    }
    socket.onerror = () => {}
  }
  close(): void {
    this.isClosed = true
    this.socket?.close()
  }
  /** Null: it is not there. */
  get state(): State | null {
    return this.last && performance.now() - this.last.at < OLD ? this.last.said : null
  }
  tell(what: ToMachine): void {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(toBytes(toMachine, what) as Uint8Array<ArrayBuffer>)
  }
  begins(match: string): void {
    this.last = { said: { kind: 'state', match, seconds: 0, here: 0, isOver: false, back: 0 }, at: performance.now() + 30_000 }
  }
}

const BESIDE = 'beside='

/** Machines that stand by for each other. */
class Pair {
  readonly machines: readonly Machine[]
  private turn = 0
  /** The match that was begun here last, and is not over. */
  match = ''

  /** For matches beside a large one alone: it has what another machine, which plays or stands by, has left over. */
  readonly isBeside: boolean

  constructor(addresses: readonly string[], key: string, isBeside: boolean) {
    this.isBeside = isBeside
    this.machines = addresses.map(address => new Machine(address, key))
  }
  get isFree(): boolean {
    const states = this.machines.map(({ state }) => state)
    return states.some(state => state) && states.every(state => !state || state.match === '' || state.isOver)
  }
  leads(match: string): Machine | undefined {
    return this.machines.find(({ state }) => state?.match === match)
  }
  /** Where a guest of this match shall knock. As long as nobody knows who leads, at one after the other. */
  next(match: string): Machine {
    return this.leads(match) ?? this.machines[this.turn++ % this.machines.length]!
  }
}

export class PlayingMachines implements Machines {
  private readonly pairs: readonly Pair[]

  /** `addresses` as ws://A+ws://B,ws://C: with a plus between those that stand by for each other. `beside=ws://B:8102`: see Pair.isBeside. */
  constructor(addresses: string, key: string) {
    this.pairs = addresses.split(',').map(pair => new Pair(pair.replace(BESIDE, '').split('+'), key, pair.startsWith(BESIDE)))
  }
  /** One of them is this computer. */
  get isHere(): boolean { return this.pairs.some(({ machines }) => machines.some(({ url }) => /^(localhost|127\.[\d.]+|\[::1\])$/.test(url.hostname))) }
  close(): void { for (const { machines } of this.pairs) for (const machine of machines) machine.close() }
  /** How each of them stands, in the order of their addresses. Null: it is not there. */
  get stands(): (Omit<State, 'kind' | 'back'> | null)[] {
    return this.pairs.flatMap(({ machines }) => machines.map(({ state }) => state && { match: state.match, seconds: state.seconds, here: state.here, isOver: state.isOver }))
  }
  get canPlayBeside(): boolean { return this.pairs.some(pair => pair.isBeside && pair.isFree) }
  get areThere(): boolean { return this.pairs.some(pair => !pair.isBeside && pair.machines.some(({ state }) => state)) }
  begin(match: Match, isBeside = false): boolean {
    const pair = this.pairs.find(pair => pair.isBeside === isBeside && pair.isFree)
    // The one that still shows the end of the match before plays the next one too.
    const machine = pair?.machines.find(({ state }) => state?.isOver) ?? pair?.machines.find(({ state }) => state)
    if (!pair || !machine) return false
    pair.match = match.name
    machine.tell({ kind: 'begin', setup: match })
    machine.begins(match.name)
    return true
  }
  private pairOf(match: string): Pair | undefined {
    return this.pairs.find(pair => pair.leads(match)) ?? this.pairs.find(pair => pair.match === match) ?? this.pairs.find(pair => pair.machines.some(({ led }) => led === match))
  }
  /** To the one that leads this match. */
  private tell(match: string, what: ToMachine): void { this.pairOf(match)?.leads(match)?.tell(what) }
  seat(match: string, ticket: Uint8Array, name: string, slot?: number): void { this.tell(match, slot === undefined ? { kind: 'seat', match, ticket, name } : { kind: 'sit', match, ticket, name, slot }) }
  armiesOf(match: string): readonly Army[] {
    const armies = this.pairOf(match)?.leads(match)?.armies
    return armies?.match === match ? armies.armies : []
  }
  unseat(match: string, ticket: Uint8Array): void { this.tell(match, { kind: 'unseat', match, ticket }) }
  over(match: string): void { this.tell(match, { kind: 'over', match }) }
  back(match: string, seconds: number): void { this.tell(match, { kind: 'back', match, seconds }) }
  host(match: string, ticket: Uint8Array): void { this.tell(match, { kind: 'host', match, ticket }) }
  name(match: string, ticket: Uint8Array, name: string): void { this.tell(match, { kind: 'name', match, ticket, name }) }
  end(match: string): void {
    const pair = this.pairOf(match)
    for (const machine of pair?.machines ?? []) machine.tell({ kind: 'end', match })
    if (pair) pair.match = ''
  }
  stateOf(match: string): { seconds: number; isOver: boolean; back: number; isRefused?: boolean } | null {
    const pair = this.pairOf(match)
    if (pair?.machines.some(({ refuses }) => refuses === match)) return { seconds: 0, isOver: true, back: 0, isRefused: true }
    return pair?.leads(match)?.state ?? null
  }

  /** Whether this is the line of a guest. `head` is what has come behind the request, and `address` whose it is. */
  take({ url = '', headers, httpVersion }: IncomingMessage, socket: Socket, head: Buffer, address: string): boolean {
    const [, match, name] = PLAY.exec(url) ?? []
    const machine = match === undefined ? undefined : this.pairOf(match)?.next(match)
    if (!machine) return false
    const { hostname, port, protocol, host } = machine.url
    const isSecure = protocol === 'wss:'
    const to = { host: hostname, port: Number(port) || (isSecure ? 443 : 80), timeout: REACHED }
    const line = isSecure ? connectSecurely({ ...to, servername: hostname }) : connectPlain(to)
    const end = (): void => {
      line.destroy()
      socket.destroy()
    }
    for (const side of [line, socket]) side.on('error', end).on('close', end)
    line.once('timeout', end)
    line.once(isSecure ? 'secureConnect' : 'connect', () => {
      line.setTimeout(0)
      line.setNoDelay(true)
      const kept = ['upgrade', 'connection', 'sec-websocket-key', 'sec-websocket-version'].map(name => `${name}: ${String(headers[name] ?? '').slice(0, 200)}\r\n`)
      line.write(`GET /play/${name} HTTP/${httpVersion}\r\nhost: ${host}\r\n${kept.join('')}x-forwarded-for: ${address}\r\n\r\n`)
      if (head.length > 0) line.write(head)
      socket.pipe(line)
      line.pipe(socket)
    })
    socket.setNoDelay(true)
    socket.setTimeout(0)
    return true
  }
}

/** Those that MACHINES names in the environment, with the key that MACHINES_KEY has. Null: none. */
export function namedMachines({ MACHINES, MACHINES_KEY = '' } = process.env): PlayingMachines | null {
  return MACHINES ? new PlayingMachines(MACHINES, MACHINES_KEY) : null
}
