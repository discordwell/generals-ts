/**
 * The robot of judge/netplayer.ts inside a real page: the whole game runs with its windows, drawing and pace, and this gives orders, keeps the dump and measures. tools/netrobot.ts bundles it, with the page's own engine in place of
 * src/engine/all.ts, and puts it into the worker while the page is in the room.
 */
import { G, NAMEKEY, NetworkFile, orderToBytes, RandomValue, ParseAsciiStringToGameInfo, PlayedBy, SkirmishGameInfo, startNetworkGame } from '../src/engine/all.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import type { GuestMatch } from '../src/guest/match.ts'
import type { Client } from '../src/net/client.ts'
import type { FrameChange, FrameEntry, Line } from '../src/net/line.ts'
import { SLOTS } from '../src/net/protocol.ts'
import { Dice } from './dice.ts'
import { Draws } from './draws.ts'
import { type Dump, dumpOf } from './netdump.ts'
import { HostedRobot } from './hostedplayer.ts'
import { GIVES_UP, keepSlow, type PlayerOptions, type Report, type Saying, type Taken, Takings } from './netplayer.ts'
import { messageOf, Person, worldNow } from './people.ts'

/** What has come since the last question. */
export interface News { /** In a match that a machine plays: all that there is to say */ said?: Saying[]; frame: number; orders: Taken[]; sums?: [frame: number, sum: number][]; files: [name: string, data: string][]; dump: string; draws?: string; report: Report | null; isInRoom: boolean; isPlaying: boolean }

const PERIOD = 1000 / 30

/** With ?rust: who has the frames in place of the logic. */
const rust = (globalThis as unknown as { rust?: RustLogic }).rust ?? null
const NOTICED = 100

export function begin({ last: wanted, every, detail, pace, seed, patience, leaves = Infinity, givesUp = Infinity, pauses = [], isTeams, isFree = false, teams }: PlayerOptions): () => News {
  const client = G.TheLAN!.m_lobby as Client, logic = G.TheGameLogic!
  const report: Report = { slot: -1, since: 0, delays: [], stood: [], held: [], steps: { middle: 0, most95: 0, most: 0 }, logic: [], slowest: [], thought: 0, caughtUp: null, changes: [], differs: null, hasLeft: false, over: null, roundTrip: 0, orders: 0, sent: 0, got: 0 }
  const draws = new Draws()
  const files: News['files'] = [], takings = new Takings(), orders: Taken[] = []
  let drawn = RandomValue.TheJudgeLogicDraws
  let text = '', drawnBy = '', dump: Dump | null = null, person: Person | null = null, last = wanted
  let frame = 0, ranAt = 0, began = 0, playsSince = 0, isTold = false, isDone = false, hasGivenUp = false, isPausing = false, pausesUntil = 0, askedAt = 0
  let held: { key: string; since: number } | null = null
  const sent: number[] = [], times: number[] = [], steps: number[] = []
  const send = client.send.bind(client), take = client.take.bind(client), tell = client.tell.bind(client), sums: [frame: number, sum: number][] = []
  client.tell = letter => {
    if (letter.kind === 'sum') sums.push([letter.frame, letter.sum])
    tell(letter)
  }
  client.send = order => {
    sent.push(performance.now())
    report.orders++
    send(order)
  }
  client.take = frame => {
    const entries = take(frame)
    const taken = takings.take(frame, entries)
    if (taken) orders.push(taken)
    for (const entry of entries ?? []) {
      if ('change' in entry) report.changes.push({ frame, ...entry })
      const at = entry.slot === client.slot && 'bytes' in entry ? sent.shift() : undefined
      if (at !== undefined) report.delays.push(Math.round(performance.now() - at))
    }
    return entries
  }
  const isPlaying = (): boolean => G.TheNetwork !== null && G.TheNetwork.isInGame() && logic.isInGame() && logic.getFrame() > 0

  const speak = (): void => {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${client.slot}`))
    if (!player) return
    const phase = Math.random() * PERIOD
    person ??= new Person(player, new Dice(seed * 1000 + client.slot), { pace, wild: 0.1, leaves: Infinity }, (_, type, args) => {
      const bytes = orderToBytes(messageOf(player, type, args))
      if (bytes) setTimeout(() => client.send(bytes), phase)
    })
    person.frame(worldNow())
  }
  const who = rust ?? logic, update = who.UPDATE.bind(who)
  // With rules that go by themselves only the sums count that the relay compares: they are some frames farther when the page hears of one.
  if (rust && !isFree) rust.isCalled = true
  else if (rust) rust.onRan = () => heard(performance.now())
  who.UPDATE = () => {
    const begun = performance.now(), before = logic.getFrame()
    RandomValue.TheJudgeLogicDraws = drawn // What the picture has taken of them meanwhile is given back too: Network.restoreSeed.
    update()
    drawn = RandomValue.TheJudgeLogicDraws
    if (logic.getFrame() !== before) heard(begun)
  }
  function heard(begun: number): void {
    began ||= begun
    if (!isPlaying() || isDone) return
    const now = performance.now()
    times.push(now - begun)
    frame = logic.getFrame()
    keepSlow(report.slowest, frame, now - begun)
    const difference = G.TheNetwork!.sawCRCMismatch() && report.differs === null
    if (difference) {
      report.differs = NetworkFile.difference!.frame
      drawnBy = String(draws)
      last = Math.min(last, (Math.floor(report.differs / 300) + 2) * 300)
    }
    if (frame === last) {
      dump?.finish()
      dump = null
    }
    if (!isFree) {
      dump ??= dumpOf(rust, piece => { text += piece }, frame === last && !rust ? `${last}-${last}` : detail, every, (...file) => void files.push(file))
      dump.frame()
    }
    const { closed } = client.progress
    if (!report.caughtUp && closed - frame <= 3) {
      report.caughtUp = { ms: Math.round(now - began), frames: frame }
      playsSince = now
      report.since = performance.timeOrigin + now
    } else if (report.caughtUp) {
      const step = begun - ranAt
      steps.push(step)
      if (step > PERIOD + NOTICED) report.stood.push({ at: Math.round(ranAt - playsSince), ms: Math.round(step - PERIOD), isTold })
    }
    ranAt = begun
    isTold = false
    if (report.caughtUp && client.slot >= 0 && pace > 0) speak()
    if (frame >= givesUp && !hasGivenUp) {
      hasGivenUp = true
      client.send(GIVES_UP)
    }
    if (frame >= leaves) {
      report.hasLeft = true
      G.TheLAN!.QuitGame()
    }
    if (frame >= last || report.hasLeft) finish()
  }
  function finish(): void {
    if (isDone) return
    isDone = true
    dump?.finish()
    look()
    const at = (list: number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0
    Object.assign(report, { slot: client.slot, roundTrip: Math.round(client.roundTrip), logic: [at(times, 0.5), at(times, 0.95), at(times, 1)], steps: { middle: at(steps, 0.5), most95: at(steps, 0.95), most: at(steps, 1) } })
    if (held) report.held.push(heldFor(performance.now()))
  }

  const heldFor = (now: number): Report['held'][number] => {
    const [reason, slots] = JSON.parse(held!.key) as [string, number[]]
    return { reason, slots, ms: Math.round(now - held!.since) }
  }
  function look(): void {
    const { room } = client, now = performance.now()
    if (!room || !isPlaying()) return
    isTold ||= room.held !== null || client.isLost || room.slow.length > 0
    const key = room.held && JSON.stringify([room.held.reason, room.held.slots])
    if (held && key !== held.key) {
      if (!isDone) report.held.push(heldFor(now))
      held = null
    }
    if (key && !held) held = { key, since: now }
    if (held && client.slot >= 0 && now - held.since > patience * 1000 && now - askedAt > 1000) {
      askedAt = now
      for (const slot of heldFor(now).slots) if (slot !== client.slot) G.TheLAN!.RequestGoOnWithout(slot)
    }
    const pause = pauses.find(({ from, seconds }) => frame >= from && frame < from + 300 && seconds > 0)
    if (pause && pausesUntil === 0) pausesUntil = now + pause.seconds * 1000
    const asks = now < pausesUntil
    if (asks !== isPausing) client.askPause(isPausing = asks)
  }
  setInterval(look, 50)

  return () => {
    const { room } = client
    if (frame > 0 && !isPlaying() && !isDone) {
      report.over = frame
      finish()
    }
    const news: News = { frame, orders: orders.splice(0), sums: sums.splice(0), files: files.splice(0), dump: text, draws: drawnBy, report: isDone ? report : null, isInRoom: room !== null, isPlaying: isPlaying() }
    text = drawnBy = ''
    sitDown(client, { teams, isTeams })
    return news
  }
}
/** He chooses his team and says that he is ready. */
function sitDown({ room }: Client, { teams, isTeams }: Pick<PlayerOptions, 'teams' | 'isTeams'>): void {
  // The lobby hears of the room a round later than the line.
  if (room?.phase !== 'room' || room.me >= SLOTS || G.TheLAN!.GetMyName() === '') return
  const { isReady, values } = room.seats[room.me]!, team = teams?.split(',')[room.me] ?? (isTeams ? String(room.me % 2) : undefined)
  if (team !== undefined && values.get('team') !== team) G.TheLAN!.RequestChoice(room.me, 'team', Number(team))
  else if (!isReady) G.TheLAN!.RequestAccept()
}

/** The same in a room whose match a machine plays. The page shows it, and has the frames. */
export function beginHosted(options: PlayerOptions): () => News {
  const client = G.TheLAN!.m_lobby as Client, page = globalThis as unknown as { guest?: GuestMatch | null }, said: Saying[] = []
  let robot: HostedRobot | null = null
  setInterval(() => {
    if (!robot && page.guest?.line) robot = new HostedRobot(page.guest, options, saying => said.push(saying))
    robot?.round(performance.now())
  }, 15)
  return () => {
    const { room } = client
    if (!robot) sitDown(client, options)
    return { said: said.splice(0), frame: 0, orders: [], files: [], dump: '', report: null, isInRoom: room !== null, isPlaying: robot !== null }
  }
}

export interface Stream { settings: string; frames: ({ slot: number; bytes: string } | FrameChange)[][] }

/** Plays the orders of a game again, from the main menu, as the player of a slot and as fast as it goes, without a relay. */
export function playAgain({ settings, frames }: Stream, slot: number, { last, detail, every }: Pick<PlayerOptions, 'last' | 'detail' | 'every'>): () => News {
  const logic = G.TheGameLogic!, info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('these settings are not understood')
  info.setEngine(PlayedBy.engine)
  const line: Line = {
    slot, delay: 33, due: () => 1, wait: () => 0, time: () => frame, send() {}, ran() {}, loaded() {}, chat() {}, askPause() {}, leave() {}, events: () => [],
    take: frame => frames[frame - 1]?.map((entry): FrameEntry => ('change' in entry ? entry : { slot: entry.slot, bytes: Uint8Array.from(atob(entry.bytes), letter => letter.charCodeAt(0)) })) ?? (frame <= last ? [] : null),
  }
  let text = '', frame = 0, isDone = false
  const files: News['files'] = [], dump = dumpOf(rust, piece => { text += piece }, detail, every, (...file) => void files.push(file))
  const draws = new Draws()
  const who = rust ?? logic, update = who.UPDATE.bind(who)
  who.UPDATE = () => {
    const before = logic.getFrame()
    update()
    if (isDone || !G.TheNetwork?.isInGame() || logic.getFrame() === 0 || logic.getFrame() === before) return
    frame = logic.getFrame()
    dump.frame()
    if (frame < last) return
    isDone = true
    dump.finish()
  }
  startNetworkGame(info, slot, line)
  return () => {
    const news: News = { frame, orders: [], files: files.splice(0), dump: text, draws: isDone ? String(draws) : '', report: null, isInRoom: false, isPlaying: !isDone }
    text = ''
    return news
  }
}
