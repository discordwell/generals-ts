// Rooms whose pages have the rules of the Rust engine on a thread of their own, in invented time. All between the line and the rules is the true thing: relay, client, Network, the loop of GameEngine, RustLogic and Together. The rules are a sum of
// all orders (freerules.ts). Every page is held up at any call, lines break, relays end, bits flip. In the end all have come to the same, every page has said the sum of every step, and each order stands in every recording in the same frame.
//
//   node judge/freepages.ts [--seed 1] [--seeds 100] [--one] [--tell]
//
// `--one`: bits flip on one machine alone. `--tell`: what page and relay say to each other of what differs.

import { parseArgs } from 'node:util'
import { Clock, CommandList, Coord3D, G, GameEngine, type GameInfo, GameMessage, GameMessage_Type, Network } from '../src/engine/all.ts'
import { Client, type ClientOptions } from '../src/net/client.ts'
import { GAME } from '../src/net/protocol.ts'
import { Partings, Together } from '../src/rust/line.ts'
import { RustLogic } from '../src/rust/logic.ts'
import { FreeDesk } from './freerules.ts'
import { line, type LineKind, Service, World } from './lines.ts'

/** Milliseconds: from one picture to the next, what one costs, and the loading of the map */
const PICTURE = 16, DRAWS = 4, LOADS = 1500
const ORDERS_IN_MINUTE = 120
/** So many seconds later somebody sees the match who looks on. */
const LATE = 10
/** How likely something is at each call, and how many milliseconds it takes at most */
interface Chance { is: number; most: number }
const NEVER: Chance = { is: 0, most: 0 }
const quiet = { UPDATE() {}, setFrame() {} }

/** One page, on a thread of its own: what comes while it is busy waits. */
class FreePage {
  readonly who: number
  readonly client: Client
  readonly faults: string[] = []
  /** Of each frame what its recorder has written down */
  readonly recorded = new Map<number, string>()
  /** So many states of others it has gone on from. */
  took = 0
  held = NEVER
  spikes = NEVER
  ordersInMinute = ORDERS_IN_MINUTE
  desk: FreeDesk | null = null
  isGone = false
  private readonly world: World
  private orders: number
  private busyFor = 0
  private busyUntil = 0
  private readonly tasks: (() => void)[] = []
  private isWorking = false
  private roundAt = 0
  // The match
  private setup: Client['setup'] = null
  private loadedAt = Infinity
  private isLoaded = false
  private logic: RustLogic | null = null
  private network: Network | null = null
  private engine: GameEngine | null = null
  private globals: Partial<typeof G> = {}

  constructor(world: World, who: number, connect: ClientOptions['connect'], code: string, token: Uint8Array, orders = 0) {
    this.world = world
    this.who = who
    this.orders = orders
    const later = (then: () => void) => (): void => this.post(then)
    this.client = new Client({
      connect: events => connect({ opened: later(() => events.opened()), closed: later(() => events.closed()), packet: bytes => this.post(() => events.packet(bytes)) }),
      code, token, name: `P${who}`, now: this.now, whenFree: then => this.post(then), life: Math.floor(world.random() * 1e9), hasStates: true, onFrames: later(() => this.runDue()),
    })
    this.each(PICTURE, () => this.post(() => this.round()))
    this.each(4, () => this.desk?.advance(world.now))
  }
  private each(period: number, then: () => void): void {
    if (this.isGone) return
    this.world.at(Math.max(this.world.now + period, period === PICTURE ? this.busyUntil : 0), () => this.each(period, then))
    then()
  }
  /** Time goes on for the page while the world stands at the beginning of what it does. */
  private readonly now = (): number => this.world.now + this.busyFor
  private readonly holdUp = (): void => { this.busyFor += this.pick(this.held) }
  private pick({ is, most }: Chance): number { return this.world.random() < is ? this.world.random() ** 2 * most : 0 }

  post(task: () => void): void {
    this.tasks.push(task)
    this.work()
  }
  private work(): void {
    if (this.isWorking || this.tasks.length === 0) return
    this.isWorking = true
    this.world.at(Math.max(this.world.now, this.busyUntil), () => {
      if (!this.isGone) this.run(this.tasks.shift()!)
      this.isWorking = false
      if (!this.isGone) this.work()
    })
  }
  /** All pages have the same modules, so the globals of each are there only while it works. */
  private run(task: () => void): void {
    const before = { ...G }
    Object.assign(G, this.globals)
    Clock.QueryPerformanceCounter = this.now
    this.busyFor = 0
    try {
      task()
    } catch (error) {
      this.faults.push(error instanceof Error ? error.stack! : String(error))
      this.isGone = true
    } finally {
      for (const key of Object.keys(this.globals) as (keyof typeof G)[]) Object.assign(G, { [key]: before[key] ?? null })
      this.busyUntil = this.now()
      this.busyFor = 0
    }
  }
  /** It does nothing for so many milliseconds. */
  stand(time: number): void { this.post(() => { this.busyFor += time }) }
  close(): void {
    this.isGone = true
    this.client['line']?.close()
  }
  loseLine(): void {
    this.client['line']?.close()
    this.post(() => this.client['lost']())
  }

  // As src/browser/page/worker.ts does it

  private runDue(): void {
    if (this.logic?.isFree) this.logic.say()
    else if (this.network?.isInGame() && this.network.framesDue() <= 2) this.updateLogic()
  }
  private updateLogic(): void { this.engine!['updateLogic'](this.network!.framesDue(), false) }
  private round(): void {
    const { client, network, logic } = this
    this.roundAt = this.now()
    client.step()
    if (client.setup !== this.setup) return this.load()
    if (!this.setup) return
    if (!this.isLoaded) {
      this.isLoaded = this.roundAt >= this.loadedAt
      return this.isLoaded ? network!.loadProgressComplete() : client.loaded(Math.max(0, Math.min(99, 100 - (this.loadedAt - this.roundAt) / LOADS * 100)))
    }
    if (!network!.isInGame()) {
      if (network!['m_localStatus'] === 'LEFT' || !network!.isProgressComplete()) return
      network!.UPDATE()
      return network!.isFrameDataReady() ? logic!.UPDATE() : undefined
    }
    this.updateLogic()
    Object.assign(this.engine!, { m_pictureBegun: this.now(), m_isFrameUndrawn: false })
    G.TheFramePacer!.m_ranSince = 0
    this.holdUp()
    this.busyFor += DRAWS
    if (network!.getLastFrame() > 5 && this.world.random() * 60_000 < this.ordersInMinute * PICTURE) this.order()
    network!.liteupdate()
    logic!.say()
  }
  private order(): void {
    const msg = new GameMessage(GameMessage_Type.MSG_DO_MOVETO), to = new Coord3D()
    to.x = this.who * 10_000 + ++this.orders % 10_000
    msg.appendLocationArgument(to)
    G.TheCommandList!.appendMessage(msg)
  }
  private load(): void {
    const { client, desk: old } = this, setup = this.setup = client.setup
    this.network?.detach()
    this.logic?.rest()
    old?.advance(this.now())
    this.isLoaded = false
    this.loadedAt = this.now() + LOADS
    if (!setup) return
    this.recorded.clear()
    const isPlayer = (slot: number): boolean => setup.seats[slot]?.kind === 'player'
    const info = { getConstSlot: (slot: number) => ({ isHuman: () => isPlayer(slot), isOccupied: () => isPlayer(slot), getName: () => setup.seats[slot]?.name ?? '' }), getCRCInterval: () => 100 } as unknown as GameInfo
    const game = {
      m_frame: 1, getFrame: () => game.m_frame, isInGame: () => true, isInSinglePlayerGame: () => false, isInReplayGame: () => false, isInMultiplayerGame: () => true, isInShellGame: () => false, isGamePaused: () => false, m_startNewGame: false, m_isWaitingForOthers: false, m_isInUpdate: false, m_movedObjects: [],
      logicMessageDispatcher() {}, processProgress() {}, processDestroyList() {},
    }
    const network = this.network = new Network(client, info, client.slot)
    Object.assign(network, { playerOf: (slot: number) => (network.isPlayerConnected(slot) ? { getPlayerIndex: () => slot } : null) })
    this.globals = {
      TheGameLogic: game, TheCommandList: new CommandList(), TheGameClient: quiet, TheTerrainLogic: quiet, TheNetwork: network, TheGameInfo: info, ThePlayerList: { getLocalPlayer: () => ({ getPlayerIndex: () => Math.max(0, client.slot) }) }, TheWritableGlobalData: { m_useFpsLimit: true }, TheCrew: null,
      TheRecorder: { m_lacks: false, getMode: () => 0, UPDATE: () => this.record(game.m_frame) }, TheMessageStream: { propagateMessages() {} }, TheFramePacer: { m_isElsewhere: true, m_ran: 0, m_ranSince: 0, isCoupled: () => false, ranByItself() {}, leftOver() {} }, TheInGameUI: { placedIsBack() {} }, TheTerrainVisual: { getLogicHeightMap: () => null },
    } as unknown as Partial<typeof G>
    Object.assign(G, this.globals)
    const desk = this.desk = new FreeDesk({
      now: this.now, holdUp: this.holdUp, waitsUntil: time => { this.busyFor = Math.max(this.busyFor, time - this.world.now) }, spike: () => this.pick(this.spikes),
      onTold: time => this.world.at(time, () => this.post(() => { if (this.desk === desk) this.logic!.hears(['told', new Uint8Array(0)]) })),
    })
    const take = desk.exports.play_take
    desk.exports.play_take = () => (++this.took, take())
    const logic = this.logic = new RustLogic({ exports: desk.exports, memory: { buffer: desk.buffer }, end() {} } as unknown as ConstructorParameters<typeof RustLogic>[0], '', 1, [], () => {}, false, true)
    // It has begun, and there is no world that could be told of.
    Object.assign(logic, { frame: 1, beganAt: 1, hasHooks: true, scriptsHere: {}, together: new Together(logic['healer'], 1), tellEyes() {}, goOnHere() {}, countDown() {}, look() {}, bringAll() {}, readSquads() {}, read() {} })
    logic.onNews = () => { if (this.now() - this.roundAt >= PICTURE) this.round() }
    this.engine = Object.assign(Object.create(GameEngine.prototype) as GameEngine, { m_logicElsewhere: logic, m_quitting: false, m_wait: null, m_isFrameUndrawn: false, m_pictureBegun: 0, m_pictureTook: DRAWS, m_frameTook: 0, getFramesPerSecondLimit: () => 30, passUndrawn: this.holdUp })
  }
  private record(frame: number): void {
    const all: string[] = []
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) if (msg.getType() !== GameMessage_Type.MSG_LOGIC_CRC) all.push(`${msg.getType()} ${msg.getPlayerIndex()} ${msg.getArgument(0)?.ints[0]}`)
    if (this.recorded.has(frame)) this.faults.push(`frame ${frame} is recorded twice`)
    this.recorded.set(frame, all.join('; '))
  }
  get ran(): number { return this.network?.getLastFrame() ?? 0 }
  toString(): string {
    const { who, client, desk, logic, took, ran } = this, { room } = client
    return JSON.stringify({ who, ran, closed: client.progress.closed, rules: desk && [desk.game.step, desk.game.steps, desk.game.isHealing], isFree: logic?.isFree, took, phase: room?.phase, held: room?.held, isLost: client.isLost, gone: client.closed, seat: room?.seats.find(({ place }) => place === room.me) })
  }
}

const KINDS: readonly LineKind[] = [{ roundTrip: 60, loss: 0, sockets: 3 }, { roundTrip: 120, loss: 0.01, jitter: 60, sockets: 3 }, { roundTrip: 90, loss: 0.03, jitter: 40, sockets: 0 }, { roundTrip: 20, loss: 0, jitter: 200, sockets: 3 }]

/** Two to four people play for some minutes, and then all is well again for some more. With an even seed their lines break and pages and relays end, with an odd one they are only held up. What is wrong then, or null. */
export function freeMatch(seed: number, { isOne = false, tells = false } = {}): string | null {
  const world = new World(seed), service = new Service(world), { random } = world, count = 2 + seed % 3, pages: FreePage[] = [], tokens: Uint8Array[] = [], log: string[] = [], errors: string[] = [], isHarsh = seed % 2 === 0
  const one = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!, note = (text: string): void => void log.push(`${(world.now / 1000).toFixed(1)} ${text}`), wait = (seconds: number): void => world.runTo(world.now + seconds * 1000)
  const open = (who: number, code: string, orders = 0): FreePage => new FreePage(world, who, line(world, service, one(KINDS), `address ${who}`), code, tokens[who]!, orders)
  const wrong = (): string | null => (errors.length > 0 || pages.some(({ faults }) => faults.length > 0) ? 'a fault' : pages.some(({ client }) => client.closed) ? 'somebody was thrown out' : null)
  const fail = (what: string): string => [`seed ${seed}: ${what}`, ...log, ...pages, ...pages.flatMap(({ faults }) => faults.slice(0, 1)), ...errors.slice(0, 1)].join('\n  ')
  const { error, warn } = console
  Object.assign(console, { warn() {}, error: (...all: unknown[]) => void errors.push(all.map(it => it instanceof Error ? it.stack : it).join(' ')) })
  Partings.all.length = 0
  try {
    for (let who = 0; who < count; ++who) {
      tokens.push(world.bytes(16))
      pages.push(open(who, pages[0]?.client.room?.code ?? ''))
      wait(3)
    }
    let { client: host } = pages[0]!
    const [{ room } = { room: null }] = [...service.relay!['rooms'].values()]
    host.tell({ kind: 'set', place: GAME, name: 'rules', value: '1' })
    wait(1)
    for (const { client } of pages) client.ready()
    wait(1)
    host.tell({ kind: 'start', isWithout: false })
    wait(8)
    if (tells) {
      const tell = room!['tellDiffering'].bind(room), hear = room!['hear'].bind(room)
      room!['tellDiffering'] = (what, frame, to) => (note(`   they differ at ${frame}: ${what.sums.map(({ slot, sum }) => `${slot} ${sum}`)}, parted ${what.parted.map(({ seat }) => seat.place)}`), tell(what, frame, to))
      room!['hear'] = (member, letter, now) => (letter.kind === 'took' || letter.kind === 'stuck' ? note(`   ${member.seat.place} says ${JSON.stringify(letter)}`) : undefined, hear(member, letter, now))
    }
    for (const page of pages) {
      page.held = { is: one([0, 0.01, 0.03, 0.1]), most: one([50, 400, 1500]) }
      page.spikes = { is: one([0, 0.01, 0.05]), most: one([60, 300, 1200]) }
      note(`${page.who} is held up ${JSON.stringify(page.held)}, its rules ${JSON.stringify(page.spikes)}`)
    }
    let hasFlipped = false
    const late = new Set<number>()
    for (let round = 0; round < 40; ++round) {
      wait(random() * 6)
      const who = Math.floor(random() * count), page = pages[who]!, what = Math.floor(random() * (isHarsh ? 12 : 4))
      if (what === 0 && (isOne || count > 2)) {
        const bad = isOne ? 1 : who, game = pages[bad]!.desk?.game
        if (game) game.partsAt = game.steps + 3
        note(`a bit flips at ${bad}`)
        hasFlipped = true
      } else if (what === 1) {
        note('a pause')
        for (const is of [true, false]) {
          for (const { client } of pages) client.askPause(is)
          wait(random() * 5)
        }
      } else if (what === 4) {
        note(`${who} loads his page again`)
        page.close()
        wait(random() * 3)
        const other = pages[who] = open(who, [...service.relay!['rooms'].keys()][0]!, page['orders'] + 1000)
        Object.assign(other, { held: page.held, spikes: page.spikes })
        host = pages[0]!.client
      } else if (what === 5) {
        note('the relay ends')
        service.end()
        wait(random() * 3)
        service.start()
      } else if (what === 6) {
        note(`${who} stands for some seconds`)
        page.stand(random() * 8000)
      } else if (what === 7) {
        note(`the line of ${who} breaks`)
        page.loseLine()
      } else if (what === 9 && host.room?.back != null && host.room.phase !== 'room') {
        note(`back to frame ${host.room.back}`)
        host.tell({ kind: 'back', game: host.room.game, frame: host.room.back })
        wait(8)
      } else if (what === 10 && who > 0 && count - late.size > 2 && !late.has(who)) {
        note(`${who} looks on, ten seconds later`)
        late.add(who)
        page.client.lookOn(LATE)
      } else if (what === 8 && page.desk) {
        note(`the rules of ${who} are slow for ten seconds`)
        page.desk.game.cost = 45
        wait(10)
        for (const { desk } of pages) if (desk) desk.game.cost = 5
      }
      const is = wrong()
      if (is) return fail(is)
    }

    note('all is well again')
    for (const page of pages) page.held = page.spikes = NEVER
    wait(200)
    for (const page of pages) page.ordersInMinute = 0
    wait(5)
    const is = wrong(), game = [...service.relay!['rooms'].values()][0]?.room['game']
    if (is || game?.phase !== 'playing') return fail(is ?? 'the match is over')
    for (const { who, client } of pages) if (client['given'].length > 0 && !late.has(who)) return fail(`what ${who} has ordered does not count`)
    for (const { who, ran } of pages) if (game.closed - ran > (late.has(who) ? 60 + LATE * 30 : 60)) return fail(`${who} is at ${ran} and the match at ${game.closed}`)
    for (let step = game.closed - 600; step < game.closed - 60; ++step) if (new Set(pages.flatMap(({ desk }) => desk!.game.words.get(step) ?? [])).size > 1) return fail(`they are not the same at ${step}`)
    const first = pages.filter(({ took }) => took === 0), isPlain = !isHarsh && !hasFlipped
    for (let frame = 1; frame < game.closed - 60; ++frame) {
      if (new Set(pages.flatMap(({ recorded }) => recorded.get(frame) ?? [])).size > 1) return fail(`the recordings have other orders in frame ${frame}`)
      if (!isPlain) continue
      if (first.some(({ recorded }) => !recorded.has(frame))) return fail(`a recording has no frame ${frame}`)
      if (frame % 20 === 0 && (new Set(game['sums'].get(frame)?.values()).size !== 1 || first.some(({ client }) => !game['sums'].get(frame)!.has(client.slot)))) return fail(`somebody has not said his sum of frame ${frame}, or another one`)
    }
    return isPlain && Partings.all.length > 0 ? fail('somebody has parted from the others') : null
  } finally {
    Object.assign(console, { error, warn })
    for (const page of pages) page.close()
  }
}

if (process.argv[1] === import.meta.filename) {
  const { values } = parseArgs({ options: { seed: { type: 'string', default: '1' }, seeds: { type: 'string', default: '100' }, one: { type: 'boolean', default: false }, tell: { type: 'boolean', default: false } } }), first = Number(values.seed), count = Number(values.seeds)
  const wrong = Array.from({ length: count }, (_, i) => freeMatch(first + i, { isOne: values.one, tells: values.tell })).filter(it => it !== null)
  console.log([...wrong, `${count} matches, ${wrong.length} went wrong`].join('\n\n'))
  process.exitCode = Number(wrong.length > 0)
}
