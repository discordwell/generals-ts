/**
 * One player of a game over a relay, without a screen: he enters the room, plays in real time as the page does, gives orders by himself (judge/people.ts), and says how the line was. tools/netrobot.ts sends several, in Node and in browsers.
 * This file knows neither.
 */
import { abreast } from '../src/net/abreast.ts'
import { Client, type Connect } from '../src/net/client.ts'
import { dealt } from '../src/net/dealt.ts'
import { BRIDGED, type FrameChange, type FrameEntry, type LineEvent } from '../src/net/line.ts'
import { ANTI_MAPHACK, COLORS, GAME, type Room, SLOTS, USUAL_SLOTS, type Waiting } from '../src/net/protocol.ts'
import { webSocket } from '../src/net/websocket.ts'
import { Partings, Watched } from '../src/rust/line.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import { Clock, G, GameInfoToAsciiString, GameMessage_Type, NAMEKEY, orderToBytes, ownProgram, ParseAsciiStringToGameInfo, PlayedBy, RecorderModeType, REPAIRS, RULES_LARGE_BATTLES, RULES_ORIGINAL, SkirmishGameInfo, startNetworkGame, sumOfMap, XferDisk } from '../src/engine/all.ts'
import { cheat } from './cheater.ts'
import { Dice } from './dice.ts'
import { Draws } from './draws.ts'
import { base64, type Dump, dumpOf } from './netdump.ts'
import { mapFor, messageOf, nonsense, Person, worldNow } from './people.ts'

export interface PlayerOptions {
  address: string
  /** Over one WebSocket and not over several side by side. */
  isSingle: boolean
  /** Empty: this one makes the room, and starts the game when all are there. */
  code: string
  token: number[]
  name: string
  /** Without the engine, which then need not stand: he only takes the frames and gives orders that mean nothing. So eight fit onto one machine. */
  isLight: boolean
  /** Of the whole game. */
  people: number
  computers: number
  /** A name, or a number: mapFor. */
  map: string
  isGenerals: boolean
  /** By the rules for large battles. */
  isLarge: boolean
  /** A machine plays the match for all (judge/hostedplayer.ts). */
  isHosted?: boolean
  /** The logic is the engine in Rust, on so many threads. */
  rust?: string | undefined
  /** As writeProRules of src/engine/prorules.ts. */
  proRules?: string
  /** Other numbers and events (docs/balance.md), as they stand behind the slots of a game. */
  set?: string
  cash: number
  /** Of all computer players: easy, medium or hard. Else one is this and the next one that. */
  level?: string
  /** Orders in a frame. */
  pace: number
  seed: number
  /** The dump ends with each field of this frame, but the game goes on until somebody ends the program. */
  last: number
  /** Frames between two whole states in the dump. Each stands for a moment in which this machine does nothing else. */
  every: number
  detail?: string
  /** So many times as long as here takes each frame of the logic, */
  slower: number
  /** and at least so many milliseconds, with `rust` half of them when the game has 30 steps a second, */
  least: number
  /** and so many from one second of the game to another. */
  tired?: { from: number; until: number; least: number }
  /** Seconds that he waits for somebody who is gone before he wants to go on without him. */
  patience: number
  /** He makes the room: so many seconds later those who watch see the game. */
  watch: number
  /** He makes the room: how long everybody waits. Else it is as usual. */
  wait?: Waiting | undefined
  /** Who sits in an even slot plays against the others. */
  isTeams?: boolean
  /** The team of each slot, from 0 on. Goes before `isTeams`. */
  teams?: string | undefined
  /** In this frame he leaves the game. */
  leaves?: number
  /** In this frame he gives up, and sees the score as soon as one side alone is left. */
  givesUp?: number
  /** Faults that are put into him, for whoever has to find them (tools/thousand.ts): from this frame on his engine lacks the next order of somebody else, */
  misses?: number
  /** he says nothing of it when he has parted from the others and is healed, */
  isSecretive?: boolean
  /** and from this frame on he gives the relay no sums of his state. */
  mute?: number
  /** From this frame on he asks for a pause, for so many seconds. */
  pauses?: { from: number; seconds: number }[]
  /** He says all orders of the game, so that it can be played again. */
  keeps: boolean
  /** At the end he hands over the recording that his engine has made. */
  records?: boolean
  /** One for each slot: the place of the army among those that one can choose. Else chance says. */
  sides?: string | undefined
  /** In frames how long the match is that all play in the same room behind this one, without a new page. 0: none. */
  another?: number
  /** In these seconds he sends what nobody can order. */
  cheats?: { from: number; until: number }[]
  /** With the engine in Rust: the rules have a thread and a clock of their own, as for a player. */
  isFree?: boolean
  /** On the page of a laptop: what it does from this second on, for so many. */
  profile?: { from: number; seconds: number }
  /** With `rust`: in these frames a bit of his state is another one. */
  flips?: number[]
  /** He makes the room: so many seconds after the start of the game, each time, he lets it go on from a minute before. */
  goesBack?: number[]
}

export interface Report {
  slot: number
  /** Milliseconds from each order to its frame. */
  delays: number[]
  /** When no frame ran for longer than a tenth of a second beyond its time: milliseconds since the start of the game, how long, and whether the player was told why: for whom all wait, or that his own line is gone.
   * `thread`: for how long of it this program did nothing but wait for a processor, its memory to be cleared, or a frame of the logic, and `line`: for how long no packet came. */
  stood: { at: number; ms: number; isTold: boolean; thread?: number; line?: number }[]
  /** The clock of the machine when he was with the others, which `at` counts from. */
  since: number
  /** For whom the relay's clock stood still, and how long. */
  held: { reason: string; slots: readonly number[]; ms: number }[]
  /** Of the frames that ran in real time: milliseconds from one to the next. */
  steps: { middle: number; most95: number; most: number }
  /** Milliseconds of the logic in a frame: middle, 95 of 100, most. */
  logic: number[]
  /** The five slowest frames of the logic with their milliseconds. */
  slowest: [frame: number, ms: number][]
  /** Milliseconds that the robot has thought, at most. */
  thought: number
  /** Milliseconds from the start of the map until he was with the others, and how many frames he had to catch up. */
  caughtUp: { ms: number; frames: number } | null
  /** What the relay has said of the players in the frames. */
  changes: ({ frame: number } & FrameChange)[]
  /** The frame in which the relay saw a difference. */
  differs: number | null
  /** He has left the game before its end. */
  hasLeft: boolean
  /** The game was over in this frame, before the end that was planned: one side was left. */
  over: number | null
  roundTrip: number
  orders: number
  /** Bytes of the packets alone. */
  sent: number
  got: number
}

/** Of who sits at a match that a machine plays: how many orders he has given that had the time to arrive, how many have counted, and how many he has given at all. So many milliseconds before the end all had arrived for the last time, and the last was given. */
export interface Sent { given: number; counted: number; all: number; met: number; last: number }
/** What a player says while he plays. */
export type Saying = { kind: 'code'; code: string } | { kind: 'in the room' | 'playing' | 'with the others' } | { kind: 'frame'; frame: number } | { kind: 'dump' | 'draws'; text: string } | { kind: 'file'; name: string; data: string } | { kind: 'flipped'; frame: number; what: string } | { kind: 'took'; frame: number; was: number } | { kind: 'differs'; frame: number; now: number; sums: string } | { kind: 'parted'; parting: { frame: number; how: string; differences: string } } | { kind: 'settings'; text: string } | { kind: 'plays'; settings: string }
  | { kind: 'entries'; frame: number; entries: ({ slot: number; bytes: number[] } | FrameChange)[] } | { kind: 'match over'; over: number | null } | { kind: 'goes on'; from: number | null; was: number } | ({ kind: 'orders' } & Taken) | { kind: 'engine'; engine: string } | { kind: 'score'; score: string } | { kind: 'set'; set: string } | { kind: 'stands'; frame: number; about: string } | { kind: 'sum'; frame: number; sum: number } | { kind: 'anew'; frame: number; why: string } | ({ kind: 'sent' } & Sent) | { kind: 'done'; report: Report } | { kind: 'closed'; reason: string } | { kind: 'tunnel stood'; ms: number }

/** What the recorder has of this game, where its files are in the memory of this program */
function ownRecording(): Uint8Array | undefined {
  const recorder = G.TheRecorder!
  recorder.stopRecording()
  return XferDisk.files.get(`${recorder.getReplayDir()}${recorder.getLastReplayFileName()}${recorder.getReplayExtention()}`)
}

/** So many frames may run before the line is heard again, and so many milliseconds. */
const MOST = 12
const LONGEST_ROUND = 50
/** Milliseconds from which on it counts when the pictures stand still. */
const NOTICED = 100
const PERIOD = 1000 / 30

/** The first frame loads the map. */
export function keepSlow(slowest: Report['slowest'], frame: number, ms: number): void {
  if (frame < 2 || (slowest.length === 5 && ms <= slowest[4]![1])) return
  slowest.push([frame, Math.round(ms)])
  slowest.sort(([, a], [, b]) => b - a).splice(5)
}

const middle = (list: number[], part = 0.5): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0

/** The longest time between two words of somebody */
class Silence {
  most = 0
  private last = Infinity
  hear(now: number): void {
    this.most = Math.max(this.most, Math.round(now - this.last))
    this.last = now
  }
}

/** Measures each order. */
class Measured extends Client {
  readonly delays: number[] = []
  private readonly sent: number[] = []
  /** The state of another machine has come, behind this frame. */
  onState: ((frame: number) => void) | null = null
  override state(): ReturnType<Client['state']> {
    const coming = super.state()
    if (coming) this.onState?.(coming.frame)
    return coming
  }
  /** Hears each sum of his state that he gives to the relay, and says whether it goes there. */
  onSum: ((frame: number, sum: number) => boolean) | null = null
  override tell(letter: Parameters<Client['tell']>[0]): void {
    if (letter.kind !== 'sum' || (this.onSum?.(letter.frame, letter.sum) ?? true)) super.tell(letter)
  }
  /** The relay has said that the sums of a frame differ. */
  onDiffers: ((event: Extract<LineEvent, { kind: 'differs' }>) => void) | null = null
  override events(): LineEvent[] {
    const events = super.events()
    for (const event of events) if (event.kind === 'differs') this.onDiffers?.(event)
    return events
  }
  override send(...orders: Uint8Array[]): void {
    for (const _ of orders) this.sent.push(performance.now())
    super.send(...orders)
  }
  override take(frame: number): readonly FrameEntry[] | null {
    const entries = super.take(frame)
    for (const entry of entries ?? []) {
      const sent = entry.slot === this.slot && 'bytes' in entry ? this.sent.shift() : undefined
      if (sent !== undefined) this.delays.push(performance.now() - sent)
    }
    return entries
  }
}

/** The same on all machines, and what a page makes of it (src/engine/room.ts): only what the relay has kept from the start of the game. The first game knows neither a limit of superweapons nor another cash than that of its rules. */
function settingsOf(setup: Room, { isGenerals, set }: PlayerOptions): string {
  const seats = setup.seats.filter(({ place }) => place < SLOTS), deal = dealt(seats.length, setup.values)
  const slots = seats.map(({ kind, name, values }, i) => {
    const own = (name: string): string => values.get(name) || '-1', side = own('side'), { color, start, team } = deal?.(i) ?? { color: own('color'), start: own('start'), team: own('team') }
    const chosen = `${color},${side},${start},${team}`
    return kind === 'player' ? `H${/^[\w ]+$/.test(name) ? name : `P${i}`},0,0,TT,${chosen},1` : kind === 'computer' ? `C${({ medium: 'M', hard: 'H' } as Record<string, string>)[values.get('level') ?? ''] ?? 'E'},${chosen}` : 'X'
  })
  const { values } = setup, isLarge = values.get('rules') === String(RULES_LARGE_BATTLES)
  const map = `M=07maps/${values.get('map')!.split(/[\\/]/).at(-2)};MC=0;MS=0;SD=${setup.seed | 0};C=100;`, players = `S=${slots.join(':')}:${isLarge ? `R1:F${REPAIRS}:` : ''}${values.get('pro') ? `P${values.get('pro')}:` : ''}${set ? `${set}:` : ''};`
  return isGenerals ? map + players : `US=1;${map}SR=0;SC=${values.get('cash')};O=N;${players}`
}
function gameOf(settings: string): SkirmishGameInfo {
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('these settings are not understood')
  info.setEngine(PlayedBy.engine)
  return info
}

/** MSG_SELF_DESTRUCT, and nobody gets what he has, in the bytes of src/engine/networkorders.ts */
export const GIVES_UP = Uint8Array.of(138, 17, 98, 2, 0)

/** Frames */
export const GIVES_UP_AGAIN = 150
/** Something stood in this frame. Two who have got the same of it have the same `sum`. Between it and the frame `before` he has got nothing. 0: he has not had all of them, or there was none. */
export interface Taken { frame: number; before: number; sum: number }
/** Says of each frame that an engine takes what stood in it. */
export class Takings {
  private last = 0
  private before = 0
  take(frame: number, entries: readonly FrameEntry[] | null): Taken | null {
    if (!entries) return null
    // Behind the state of another machine, or from the beginning again.
    if (frame !== this.last + 1) this.before = 0
    this.last = frame
    if (entries.length === 0) return null
    let sum = 0
    for (const byte of new TextEncoder().encode(JSON.stringify(entries.map(entry => 'bytes' in entry ? [entry.slot, ...entry.bytes] : entry)))) sum = Math.imul(sum ^ byte, 16777619) + 1 | 0
    const { before } = this
    this.before = frame
    return { frame, before, sum }
  }
}

/** What somebody sends who wants to have what the game does not give him, or to harm the others. */
function spoilt(slot: number, dice: Dice): Uint8Array[] {
  const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!, what = dice.real(), world = worldNow()
  const usual = (what < 0.3 ? cheat(player, dice, world) : [nonsense(player, dice, world)]).filter(order => order.getType() !== GameMessage_Type.MSG_SELF_DESTRUCT).map(order => orderToBytes(order)).filter(bytes => bytes !== null)
  if (what < 0.7) return usual
  if (what < 0.85) return usual.map(bytes => bytes.map(byte => (dice.chance(0.1) ? dice.below(256) : byte)))
  if (what < 0.92) return [Uint8Array.from({ length: dice.one([0, 1, 5, 200, 30000]) }, () => dice.below(256))]
  // What the relay or a machine says to itself: kinds without arguments, or with a number.
  const kind = dice.one([1800, 1801, ...Array.from({ length: 5 }, () => dice.below(2200))]) * 2, head = [kind & 0x7f | 0x80, kind >> 7]
  return [Uint8Array.from(dice.chance(0.5) ? head : [...head, 'i'.charCodeAt(0), 2, dice.below(16)])]
}

/** What a host's page says of the game. */
function gameValues({ map, people, computers, cash, isLarge, proRules, isHosted }: PlayerOptions): Record<string, string> {
  const name = mapFor(map, people + computers).toLowerCase(), path = [...G.TheMapCache!].map(([path]) => path).find(path => path.toLowerCase().split('\\').at(-2) === name)
  if (!path) throw new Error(`there is no map ${map}`)
  return { mapCRC: sumOfMap(path), mapSize: String(G.TheMapCache!.findMap(path)!.m_filesize), map: G.TheGameState!.realMapPathToPortableMapPath(path), cash: String(cash), rules: String(isLarge ? RULES_LARGE_BATTLES : RULES_ORIGINAL), ...(proRules && { pro: proRules }), ...(isHosted && { [ANTI_MAPHACK]: '1' }) }
}

/** Whether a machine plays the match that was agreed on last, for all. */
const isPlayed = ({ played, room }: Client): boolean => played !== null && played.game > 0 && played.game === room?.game
/** Sits down, chooses, and says that he is ready, and whoever has made the room begins as soon as all are. */
export async function untilAgreed(line: Client, options: PlayerOptions, say: (saying: Saying) => void, breathe: () => Promise<void>): Promise<void> {
  const { people, computers } = options
  const isHost = options.code === ''
  let isKnown = false, askedAt = -Infinity
  const armies = options.isLight ? [] : [...Array(G.ThePlayerTemplateStore!.getPlayerTemplateCount()).keys()].filter(at => G.ThePlayerTemplateStore!.getNthPlayerTemplate(at)!.getStartingBuilding() !== '')
  const teamOf = (slot: number): string | undefined => options.teams?.split(',')[slot] ?? (options.isTeams ? String(slot % 2) : undefined)
  const chooseArmy = (slot: number): void => {
    const side = options.sides?.split(',')[slot]
    if (side !== undefined && armies.length > 0) line.tell({ kind: 'set', place: slot, name: 'side', value: String(armies[Number(side) % armies.length]!) })
  }
  while (!line.setup && !isPlayed(line)) {
    line.step()
    if (line.closed) say({ kind: 'closed', reason: line.closed })
    const { room } = line
    if (room && !isKnown) {
      isKnown = true
      if (teamOf(room.me) !== undefined && room.me < SLOTS) line.tell({ kind: 'set', place: room.me, name: 'team', value: teamOf(room.me)! })
      if (room.me < SLOTS) chooseArmy(room.me)
      // Pages play with the engine that all in the room say that they have.
      // Who has none says what the host has said, or the pages among them would play the engine in TypeScript.
      line.tell({ kind: 'set', place: room.me, name: 'program', value: options.isLight ? room.seats[room.host]?.values.get('program') ?? '' : ownProgram() })
      if (isHost) {
        const count = Math.max(USUAL_SLOTS, people + computers)
        if (count > USUAL_SLOTS) {
          line.tell({ kind: 'slots', count })
          line.tell({ kind: 'set', place: GAME, name: COLORS, value: Array.from({ length: count }, (_, place) => place).join() })
        }
        for (let slot = people; slot < count; slot++) line.tell({ kind: 'slot', slot, becomes: slot < people + computers ? 'computer' : 'closed' })
        for (let slot = people; slot < people + computers; slot++) {
          line.tell({ kind: 'set', place: slot, name: 'level', value: options.level || ['easy', 'medium', 'hard'][slot % 3]! })
          if (teamOf(slot) !== undefined) line.tell({ kind: 'set', place: slot, name: 'team', value: teamOf(slot)! })
          chooseArmy(slot)
        }
        for (const [name, value] of Object.entries(gameValues(options))) line.tell({ kind: 'set', place: GAME, name, value })
        line.tell({ kind: 'watch', seconds: options.watch })
        if (options.wait) line.tell({ kind: 'wait', wait: options.wait })
        say({ kind: 'code', code: room.code })
      } else say({ kind: 'in the room' })
    }
    if (room?.phase === 'room' && performance.now() - askedAt > 500) {
      askedAt = performance.now()
      const there = room.seats.filter(({ kind, place }) => kind === 'player' && place < SLOTS)
      if (!isHost && room.me < SLOTS && !room.seats[room.me]!.isReady) line.ready()
      else if (isHost && there.length === people && there.every(({ isReady, place }) => isReady || place === room.me)) line.tell({ kind: 'start', isWithout: false })
    }
    await breathe()
  }
}

/** The engine has to stand already, but for a light one. */
export async function playInRoom(options: PlayerOptions, say: (saying: Saying) => void): Promise<never> {
  const { every, detail, pace, seed, slower, least, tired, patience, leaves = Infinity } = options
  let { last, givesUp = Infinity } = options
  const flips = [...options.flips ?? []].sort((a, b) => a - b)
  let sent = 0, got = 0
  const quiet = new Silence(), still = new Silence()
  const connect = (options.isSingle ? webSocket : abreast)(options.address)
  /** Counts the bytes. */
  const counted: Connect = events => {
    const line = connect({ ...events, packet(bytes) { got += bytes.length; quiet.hear(performance.now()); events.packet(bytes) } })
    return { ...line, send(bytes) { sent += bytes.length; line.send(bytes) } }
  }
  const line = new Measured({ connect: counted, code: options.code, token: Uint8Array.from(options.token), name: options.name, hasStates: PlayedBy.engine !== '' })
  // A worker's own timers wait four milliseconds, and in a page behind others a second.
  const { port1, port2 } = new MessageChannel()
  let wake = (): void => {}
  port1.onmessage = () => wake()
  const breathe = (ms: number): Promise<void> => new Promise(done => {
    if (ms > 0) return void setTimeout(done, ms)
    if ('setImmediate' in globalThis) return void setImmediate(done) // Node hears no socket as long as a port has messages.
    wake = done
    port2.postMessage(0)
  })

  const isHost = options.code === ''
  let askedAt = -Infinity
  await untilAgreed(line, options, say, () => breathe(5))

  Clock.QueryPerformanceCounter = () => performance.now()
  const { slot } = line
  const began = performance.now()
  let setup = line.setup!
  const goesBack = [...options.goesBack ?? []]
  const enter = (): void => (options.isLight ? line.loaded(100) : startNetworkGame(gameOf(settingsOf(line.setup!, options)), slot, line))
  enter()
  const changes: Report['changes'] = []
  if (options.keeps) say({ kind: 'settings', text: settingsOf(setup, options) })
  const take = line.take.bind(line)
  let { misses = Infinity } = options
  const takings = new Takings()
  line.take = frame => {
    let entries = take(frame)
    const lacks = frame >= misses ? entries?.findIndex(entry => 'bytes' in entry && entry.slot !== slot) ?? -1 : -1
    if (lacks >= 0) {
      misses = Infinity
      entries = entries!.toSpliced(lacks, 1)
    }
    const taken = takings.take(frame, entries)
    if (taken) say({ kind: 'orders', ...taken })
    for (const entry of entries ?? []) if ('change' in entry) changes.push({ frame, ...entry })
    if (options.keeps && entries?.length) say({ kind: 'entries', frame, entries: entries.map(entry => 'change' in entry ? entry : { slot: entry.slot, bytes: [...entry.bytes] }) })
    return entries
  }
  let network = G.TheNetwork
  const draws = network && new Draws()
  let dump = null as Dump | null, person = null as Person | null
  let hasLeft = false, isOver = false, isPausing = false, isTold = false
  let orders = 0, frame = 0, ranAt = 0, movedAt = 0, playsSince = 0, isWithOthers = false, caughtUp: Report['caughtUp'] = null, differs: number | null = null
  const pausesUntil = new Map<number, number>()
  let heldSince = 0, held = null as { reason: string; slots: readonly number[] } | null
  const steps: number[] = [], times: number[] = [], slowest: Report['slowest'] = []
  const report: Pick<Report, 'stood' | 'held'> = { stood: [], held: [] }
  const letGo = (now: number): void => {
    if (held) report.held.push({ ...held, ms: Math.round(now - heldSince) })
    held = null
  }
  const hear = (event: LineEvent): void => {
    const now = performance.now()
    if (event.kind === 'held') {
      letGo(now)
      held = { reason: event.reason, slots: event.slots }
      heldSince = now
    } else if (event.kind === 'goes on') letGo(now)
    else if (event.kind === 'differs' && differs === null) {
      // The dump ends with each field of a frame that nobody has reached yet.
      differs = event.frame
      if (draws) say({ kind: 'draws', text: String(draws) })
      last = Math.min(last, (Math.floor(differs / 300) + 2) * 300)
    }
    else if (event.kind === 'over') isOver = true
    else if (event.kind === 'closed') say({ kind: 'closed', reason: event.reason })
  }
  if (network) network.onEvent = hear
  line.onDiffers = ({ frame: at, sums }) => say({ kind: 'differs', frame: at, now: frame, sums: sums.map(({ slot, sum }) => `${slot} ${sum.toString(16)}`).join(', ') })
  line.onSum = (at, sum) => {
    if (frame >= (options.mute ?? Infinity)) return false
    say({ kind: 'sum', frame: at, sum })
    return true
  }
  line.onState = from => say({ kind: 'took', frame: from, was: frame })
  if (!options.isSecretive) Partings.onParting = parting => say({ kind: 'parted', parting })
  const hand: { at: number; bytes: Uint8Array }[] = []
  const dice = new Dice(seed + slot), cheater = new Dice(seed + 777 * slot)
  let phase = 0
  let thought = 0
  const logic = G.TheGameLogic!, elsewhere = (G.TheGameEngine?.m_logicElsewhere ?? null) as RustLogic | null
  const speak = (): void => {
    if (slot < 0 || !isWithOthers || pace === 0 || network?.isInGame() === false) return
    phase = dice.between(0, PERIOD) // Nobody clicks at the moment in which a frame has run.
    const begun = performance.now()
    if (!network) {
      if (dice.chance(pace)) for (const size of [30, 20]) hand.push({ at: begun + phase, bytes: Uint8Array.from({ length: size + dice.below(30) }, () => dice.below(256)) })
      return
    }
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!
    person ??= new Person(player, new Dice(seed * 1000 + slot), { pace, wild: 0.1, leaves: Infinity }, (_, type, args) => {
      const bytes = orderToBytes(messageOf(player, type, args))
      if (bytes) hand.push({ at: performance.now() + phase, bytes })
    })
    person.frame(worldNow())
    const second = (begun - playsSince) / 1000
    if (options.cheats?.some(({ from, until }) => second >= from && second < until) && cheater.chance(0.3)) for (const bytes of spoilt(slot, cheater)) hand.push({ at: begun + phase, bytes })
    thought = Math.max(thought, performance.now() - begun)
  }
  const isTired = (): boolean => {
    const second = (performance.now() - playsSince) / 1000
    return tired !== undefined && isWithOthers && second >= tired.from && second < tired.until
  }
  /** With `isFree` the rules have a thread and a clock of their own, as on a page: this program hears of their frames when it asks, and only the sums that they give to the relay can be compared. */
  const isFree = options.isFree === true && elsewhere !== null && slower === 1
  let ranNow = 0
  if (elsewhere) {
    elsewhere.isCalled = !isFree
    let took = 0
    elsewhere.onTook = rules => { took = rules }
    elsewhere.onRan = () => hasRun(took)
  }
  const hasRun = (took: number): void => {
    ranNow++
    times.push(took)
    frame = network ? logic.getFrame() : frame + 1
    keepSlow(slowest, frame, took)
    if (times.length === 1) {
      say({ kind: 'playing' })
      if (network) say({ kind: 'plays', settings: GameInfoToAsciiString(G.TheGameInfo) })
    }
    if (frame % 30 === 0) say({ kind: 'frame', frame })
    if (!network || frame > last || isFree) return
    if (frame === last) {
      dump?.finish()
      dump = null
    }
    dump ??= dumpOf(elsewhere, text => say({ kind: 'dump', text }), frame === last && !elsewhere ? `${last}-${last}` : detail, every, (name, data) => say({ kind: 'file', name, data }))
    dump.frame()
  }
  /** Whether a frame of the logic ran. */
  const round = (): boolean => {
    const begun = performance.now()
    if (network) {
      G.TheGameClient!.updateHeadless()
      G.TheMessageStream!.propagateMessages()
      network.UPDATE()
      if (!network.isFrameDataReady()) return false
      ;(elsewhere ?? logic).UPDATE()
      if (logic.getFrame() === 0 || !network.isInGame() || logic.m_isWaitingForOthers) return false
    } else {
      if (!line.take(frame + 1)) return false
      line.ran(frame + 1, null)
    }
    const took = performance.now() - begun
    const rest = Math.max(took * (slower - 1), (elsewhere ? 0 : isTired() ? tired!.least : least) - took)
    for (const until = performance.now() + rest; performance.now() < until;);
    hasRun(took + Math.max(0, rest))
    return true
  }
  /** One round of rules that go by themselves. False: they have to be called for the next frame. */
  const goesByItself = (): boolean => {
    if (elsewhere) elsewhere.least = isTired() ? tired!.least : least // It has to know how long it takes.
    if (!isFree || !network?.isInGame() || !elsewhere!.goes(PERIOD)) return false
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    network.liteupdate()
    elsewhere!.say()
    if (elsewhere!.hasNews) elsewhere!.news()
    return true
  }
  /** In the first rounds the engine loads the map. */
  const dueNow = (): number => (!network ? line.due(performance.now(), MOST) : network.isInGame() ? network.framesDue() : 1)
  let isDone = false, isGoing = false, another = options.another ?? 0, isBetween = false, toldOfStanding = 0
  /** Nothing has run for so long, in milliseconds: then he says how his line is, once in so long. */
  const STANDING = 20_000
  const finish = (over: number | null = null): void => {
    if (isDone || isBetween) return
    dump?.finish()
    dump = null
    if (isFree) say({ kind: 'file', name: 'game', data: base64(elsewhere!.history()) })
    if (another > 0 && !hasLeft) {
      last = another
      another = 0
      isBetween = true
      say({ kind: 'match over', over })
      return line.leave()
    }
    isDone = true
    if (options.records && network) {
      const recorder = G.TheRecorder!
      if (!recorder.m_lacks) {
        recorder.stopRecording()
        say({ kind: 'file', name: 'rep', data: base64(XferDisk.files.get(`${recorder.getReplayDir()}${recorder.getLastReplayFileName()}${recorder.getReplayExtention()}`)!) })
      }
    }
    const recording = elsewhere && ownRecording()
    if (recording) say({ kind: 'file', name: 'rep', data: base64(recording) })
    letGo(performance.now())
    say({ kind: 'done', report: {
      ...report, slot, since: performance.timeOrigin + playsSince, delays: line.delays.map(Math.round), steps: { middle: middle(steps), most95: middle(steps, 0.95), most: middle(steps, 1) }, logic: [middle(times), middle(times, 0.95), middle(times, 1)], slowest, thought, caughtUp, changes, differs, hasLeft, over, roundTrip: Math.round(line.roundTrip), orders, sent, got,
    } })
  }
  for (;;) {
    line.step()
    const now = performance.now()
    still.hear(now)
    if (isHost && line.room?.back != null && goesBack.length > 0 && isWithOthers && now - playsSince > goesBack[0]! * 1000) {
      goesBack.shift()
      line.tell({ kind: 'back', game: line.room.game, frame: line.room.back })
    }
    // As LANRoom.update does it.
    if (line.setup && line.setup !== setup) {
      say({ kind: 'goes on', from: line.setup.back, was: frame })
      setup = line.setup
      network?.detach()
      enter()
      network = G.TheNetwork
      if (network) network.onEvent = hear
      person = null
      frame = 0
      hand.length = 0
      isBetween = isWithOthers = false
    }
    if (isBetween) {
      // All who are still there play once more.
      const { room } = line
      for (const _ of line.events());
      if (room?.phase === 'room' && now - askedAt > 2000) {
        askedAt = now
        const there = room.seats.filter(({ kind, isHere, place }) => kind === 'player' && isHere && place < SLOTS)
        if (room.me !== room.host) line.ready()
        else if (there.every(({ isReady, place }) => isReady || place === room.me)) line.tell({ kind: 'start', isWithout: false })
      }
      await breathe(5)
      continue
    }
    if (line.time(now) < frame + 1 + BRIDGED) movedAt = now
    if (!isDone && now - Math.max(ranAt, toldOfStanding, began) > STANDING) {
      toldOfStanding = now
      say({ kind: 'stands', frame, about: JSON.stringify({ line: line.progress, time: Math.round(line.time(now)), isLost: line.isLost, closed: line.closed, phase: line.room?.phase, held: line.room?.held, slow: line.room?.slow, isInGame: network?.isInGame(), waits: logic?.m_isWaitingForOthers }) })
    }
    isTold ||= held !== null || line.isLost || line.room?.slow.length !== 0
    const asks = options.pauses?.some(({ from, seconds }) => frame >= from && now < (pausesUntil.get(from) ?? pausesUntil.set(from, now + seconds * 1000).get(from)!)) ?? false
    if (asks !== isPausing) line.askPause(isPausing = asks)
    for (; hand.length > 0 && hand[0]!.at <= now; orders++) line.send(hand.shift()!.bytes)
    if (network && logic.m_isWaitingForOthers) logic.UPDATE()
    else {
      ranNow = 0
      isGoing = goesByItself()
      if (!isGoing) {
        const due = Math.min(MOST, dueNow())
        if (!network) for (const event of line.events()) hear(event)
        else if (due === 0) network.liteupdate()
        for (let i = 0; i < due && performance.now() - now < LONGEST_ROUND && round(); i++);
      }
      const ran = ranNow
      if (ran > 0) {
        const { closed } = line.progress
        if (!isWithOthers && closed - frame <= 3) {
          isWithOthers = true
          playsSince = now
          caughtUp = { ms: Math.round(now - began), frames: frame }
          say({ kind: 'with the others' })
        } else if (isWithOthers && frame <= last) {
          const step = now - ranAt
          for (let i = 0; i < ran; i++) steps.push(i === 0 ? step : 0)
          if (now - movedAt > NOTICED) report.stood.push({ at: Math.round(movedAt - playsSince), ms: Math.round(now - movedAt), isTold, thread: still.most, line: quiet.most })
        }
        isTold = false
        ranAt = movedAt = now
        quiet.most = still.most = 0
        // Of two frames at once only the last one is seen here, and whoever heals himself runs some of them twice. Two players have different bits.
        if (elsewhere && flips.length > 0 && frame >= flips[0]! && flips.shift()! > frame - 300) elsewhere.rest(), say({ kind: 'flipped', frame, what: elsewhere.spoil((seed + 100 * slot) * 100000 + frame) })
        speak()
        // While a computer leads his army nothing counts that he says, so he says it again.
        if (frame >= givesUp) {
          givesUp = frame + GIVES_UP_AGAIN
          line.send(GIVES_UP)
        }
        if (frame >= leaves) {
          hasLeft = true
          line.leave()
        }
        if (frame >= last || hasLeft) finish()
        if (hasLeft) {
          if (options.another) line.quit() // The others play on without him, and then once more.
          for (;; await breathe(10)) line.step()
        }
      }
      if (network && frame > 0 && !network.isInGame()) finish(frame)
      if (isOver) finish() // All have left. In the first game nobody else says so to those who watch.
    }
    // Whoever has had enough goes on without him.
    if (held && slot >= 0 && now - heldSince > patience * 1000) {
      const { slots } = held
      if (now - askedAt > 1000) {
        askedAt = now
        for (const other of slots) if (other !== slot) line.tell({ kind: 'without', slot: other, is: true })
      }
    }
    await breathe(!isGoing && dueNow() > 0 ? 0 : 2)
  }
}

/** A recording of a room as somebody sees it later. What came out, in a line: how far it went, and whether the sums that stand in it have come out again. */
export function playRecording(recording: Uint8Array): string {
  const recorder = G.TheRecorder!, logic = G.TheGameLogic!, file = `watched${recorder.getReplayExtention()}`
  XferDisk.files.set(`${recorder.getReplayDir()}${file}`, recording)
  if (!recorder.playbackFile(file)) throw new Error('the recording cannot be opened')
  G.TheMessageStream!.propagateMessages()
  const info = recorder.m_crcInfo!, frames = new DataView(recording.buffer, recording.byteOffset).getUint32(14, true)
  let parts = 0, frame = 0
  while (recorder.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && frame < frames) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    ;(G.TheGameEngine!.m_logicElsewhere ?? logic).UPDATE()
    if (logic.isInGame()) frame = logic.getFrame()
    if (parts === 0 && info.sawCRCMismatch()) parts = frame
  }
  return `${frame} of ${frames} frames, ${Watched.sums} sums ${parts ? `and ${Watched.others} of them DIFFER, the first before frame ${parts}` : 'are the same'}`
}
