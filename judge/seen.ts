/**
 * What a host would have to send each player if he sent only what this player can see (docs/seen-only.md), counted in whole games, and the proof that nothing hidden is in it. The game itself is as always; src/seen reads it.
 *
 *   node judge/seen.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "replay FILE.rep" | --start "skirmish ..." | --armies 1000 [--large]
 *
 * --start          a game, as in judge/start.ts
 * --map NAME --computers 8   a skirmish of computer players instead, on that map (of the game's files, or of --maps maps), --teams 2 in so many teams
 * --armies 1000    two armies of so many instead, that attack each other (tools/many.ts)
 * --last 9000      so many frames, --from 8000 of which the first ones are not counted
 * --beat 1         a letter each so many frames
 * --rtt 125        milliseconds there and back until a letter is confirmed; --lost 1 of 100 letters are lost
 * --copies 8       the same game so many times side by side on one large map: eight times as many players, for what 64 cost
 * --most 1200      bytes that a letter may have
 * --prove          for each player a second host gets another world, in which all that is hidden from him is different: the letters have to be the same. And everything that arrives is held against what the engine itself lets this player see
 * --lag 25,125,230 --film FILE.png   instead: how old what the first player sees is over lines of so many milliseconds there and back, how evenly it moves, and pictures of the ways of some units
 * --json FILE      all numbers, second by second
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import * as Engine from '../src/engine/all.ts'
import { Guest } from '../src/seen/guest.ts'
import { NEW } from '../src/seen/letter.ts'
import { SETTINGS, type View, Viewer } from '../src/seen/host.ts'
import { has, M, World } from '../src/seen/world.ts'
import { kindsOf, orderMany, placeMany } from '../tools/many.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { Capture } from './seen/capture.ts'
import { copiesOf } from './seen/copies.ts'
import { drawFilm } from './seen/film.ts'
import { Lag, WAYS } from './seen/lag.ts'
import { Proof } from './seen/prove.ts'
import { start } from './start.ts'

const { G, HeadlessGameEngine, mountFolder, RecorderModeType, setStringInRegistry, Version } = Engine
const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string' }, map: { type: 'string' }, maps: { type: 'string' }, computers: { type: 'string', default: '0' }, teams: { type: 'string', default: '0' }, armies: { type: 'string' }, large: { type: 'boolean', default: false }, last: { type: 'string', default: '9000' },
  beat: { type: 'string', default: '1' }, rtt: { type: 'string', default: '125' }, lost: { type: 'string', default: '0' }, copies: { type: 'string', default: '1' }, most: { type: 'string', default: '1200' }, prove: { type: 'boolean', default: false }, json: { type: 'string' }, lag: { type: 'string' }, film: { type: 'string' }, from: { type: 'string', default: '0' }, seed: { type: 'string', default: '1' }, quiet: { type: 'boolean', default: false } } })
if (!game || !(values.start || values.armies || values.map)) throw new Error('usage: node judge/seen.ts <folder of Zero Hour> --start "replay FILE.rep" | --map NAME --computers 8 | --armies 1000 [--large], see the head of this file')

mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
if (values.maps) mountMaps(values.maps)
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['seen', '-headless'])

const dice = new Dice(Number(values.seed)), random = (): number => dice.real()
const official = [...G.TheMapCache!].filter(([, map]) => map.m_isMultiplayer && map.m_isOfficial).sort(([, a], [, b]) => (b.m_extent.hi.x - b.m_extent.lo.x) * (b.m_extent.hi.y - b.m_extent.lo.y) - (a.m_extent.hi.x - a.m_extent.lo.x) * (a.m_extent.hi.y - a.m_extent.lo.y))
const map = values.map ?? official[0]![0].split(/[\\/]/).at(-2)!
function skirmish(computers: number): string {
  const teams = Number(values.teams), slots = Array.from({ length: 8 }, (_, i) => i < computers ? `CH,${i},-1,${i},${teams ? i % teams : -1},1` : 'X')
  if (!computers) slots.splice(0, 2, 'HA,1,0,TT,0,2,-1,-1,1', 'HB,2,0,TT,1,3,-1,-1,1')
  // The game has nobody to play it, so somebody watches.
  else if (computers < 8) slots.splice(computers, 1, 'HW,1,0,TT,-1,-2,-1,-1,1')
  return `skirmish US=1;SR=0;SC=50000;O=N;M=07maps/${map};MC=0;MS=0;SD=${3 + Number(values.seed)};C=100;S=${slots.join(':')}:${values.large ? 'R1:' : ''};`
}
start(values.start ?? skirmish(values.armies ? 0 : Number(values.computers)))
G.TheMessageStream!.propagateMessages()

let captured = 0
function step(): void {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  G.TheGameLogic!.UPDATE()
}
const cpu = (): number => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000 }
while (G.TheGameLogic!.getFrame() < 2) step()
const capture = new Capture(), copies = Number(values.copies)
if (values.armies) {
  while (G.TheGameLogic!.getFrame() < 30) step()
  const running = placeMany(Engine, { scene: 'armies', count: Number(values.armies), kinds: [] }, kindsOf(Engine))
  while (G.TheGameLogic!.getFrame() < 60) step()
  orderMany(Engine, running)
}

const beat = Number(values.beat), away = Number(values.rtt) / 1000 * 30, lost = Number(values.lost) / 100, settings = { ...SETTINGS, most: Number(values.most) }
/** IP, TCP with its times, TLS and WebSocket around each letter, and the confirmation of TCP for each two. */
const HEADS = 20 + 32 + 22 + 4, BACK = 52 / 2

interface Second { own: number; others: number; buildings: number; remembered: number; shots: number; effects: number; sounds: number; inView: number; inViewMoving: number; moving: number; bytes: number; listed: number; host: number; guest: number }
class Seat {
  readonly player: number
  readonly seconds: Second[] = []
  readonly viewer: Viewer
  readonly guest: Guest
  private readonly answers: { at: number; said: [number, boolean[]] }[] = []
  private now: Second = this.fresh()
  private frames = 0
  private readonly proof: Proof | null
  constructor(player: number, world: World) {
    this.player = player
    this.viewer = new Viewer(player, settings)
    this.guest = new Guest(world.across, world.cellsWide * world.cellsHigh, player)
    this.proof = values.prove ? new Proof(player, settings, random) : null
  }
  private fresh(): Second { return { own: 0, others: 0, buildings: 0, remembered: 0, shots: 0, effects: 0, sounds: 0, inView: 0, inViewMoving: 0, moving: 0, bytes: 0, listed: 0, host: 0, guest: 0 } }

  frame(world: World, view: View): void {
    const { player, viewer, guest, now } = this
    for (const { said } of this.answers.filter(({ at }) => at <= world.frame)) {
      viewer.confirm(...said)
      this.proof?.other.confirm(...said)
    }
    this.answers.splice(0, this.answers.findLastIndex(({ at }) => at <= world.frame) + 1)
    let from = cpu()
    viewer.look(world)
    now.host += cpu() - from
    this.proof?.look(world, player < capture.players.length ? capture : null)
    if (world.frame % beat === 0) {
      from = cpu()
      const bytes = viewer.letter(world, view)
      now.host += cpu() - from
      now.bytes += bytes.length + HEADS
      this.proof?.letter(bytes, view)
      if (random() >= lost) {
        from = cpu()
        const letter = guest.read(bytes)!
        now.guest += cpu() - from
        now.listed += letter.listed.length
        now.effects += letter.events.filter(({ kind }) => kind === 0).length
        now.sounds += letter.events.filter(({ kind }) => kind === 1).length
        this.proof?.arrived(letter, world)
        this.answers.push({ at: world.frame + Math.max(1, away), said: guest.confirmation() })
      }
    }
    if (++this.frames < 30) return
    this.frames = 0
    this.count(world, view)
    this.seconds.push(now)
    this.now = this.fresh()
  }
  private count(world: World, view: View): void {
    const { now, player } = this
    let seen = 0
    for (let i = 0; i < world.count; i++) {
      const marks = world.marks[i]!
      if (!has(world.seenBy, i, player) || marks & M.INSIDE) continue
      seen++
      const isMoving = Math.abs(world.speed[i]!) > 0.05
      if (marks & M.SHOT) now.shots++
      else if (marks & M.BUILDING) now.buildings++
      else if (world.owner[i] === player) now.own++
      else now.others++
      if (isMoving) now.moving++
      if (Math.abs(world.x[i]! - view.x) < view.across && Math.abs(world.y[i]! - view.y) < view.up) {
        now.inView++
        if (isMoving) now.inViewMoving++
      }
    }
    now.remembered = Math.max(0, this.guest.shown.size - seen)
  }
  /** He comes back at the end: what has to be told until he has everything, with a line that takes no time. */
  comeBack(world: World, view: View): { bytes: number; letters: number } {
    const guest = new Guest(world.across, world.cellsWide * world.cellsHigh, this.player)
    this.viewer.again()
    // Nobody moves while he comes.
    world.speed.fill(0)
    world.climb.fill(0)
    for (let letters = 1, bytes = 0; ; letters++) {
      world.frame++
      world.turned = []
      world.events = []
      this.viewer.look(world)
      const letter = this.viewer.letter(world, view)
      bytes += letter.length
      if (guest.read(letter)!.listed.every(({ kind }) => kind !== NEW) || letters === 300) return { bytes, letters }
      this.viewer.confirm(...guest.confirmation())
    }
  }
  get spent(): number { return this.seconds.reduce((sum, { host, guest }) => sum + host + guest, 0) }
  get counts(): Record<string, number> { return this.proof?.counts ?? {} }
}

const seats: Seat[] = [], lags: Lag[] = []
let logic = 0, frames = 0, counted = 0
const isReplay = values.start?.startsWith('replay ') ?? false
const isPlaying = (): boolean => isReplay ? G.TheRecorder!.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder!.m_nextFrame !== 0xffffffff : G.TheGameLogic!.isInGame()
const isWatched = values.armies || Number(values.computers) > 0
let isOver = false, last = 0
process.on('SIGINT', () => { isOver = true })
for (; frames < Number(values.last) && isPlaying() && !isOver; frames++) {
  if (frames % 300 === 0) await new Promise(resolve => setImmediate(resolve)) // to hear the key that ends it
  const isCounted = G.TheGameLogic!.getFrame() >= Number(values.from)
  let from = cpu()
  step()
  // Somebody has won, and the next game would begin.
  if (G.TheGameLogic!.getFrame() < last) break
  last = G.TheGameLogic!.getFrame()
  if (isCounted) {
    counted++
    logic += cpu() - from
  }
  from = cpu()
  const one = capture.frame(), { world, views } = copies > 1 && one.frame >= Number(values.from) ? copiesOf(one, capture.views, capture.players.length, copies) : { world: one, views: capture.views }
  if (isCounted) captured += cpu() - from
  if (one.events.length && frames % 30 === 0) capture.fight.clear()
  for (const event of one.events) if (event.cell >= 0 && event.kind === 0) capture.fight.add(event.cell)
  capture.players.forEach((_, i) => { if ((isWatched || !isReplay) && frames % 150 === 10 * i) capture.look(i, random) })
  if (one.frame < Number(values.from)) continue
  if (values.lag) {
    if (lags.length === 0) for (const rtt of values.lag.split(',')) lags.push(new Lag(0, one, Number(rtt), random, settings, beat))
    for (const lag of lags) lag.frame(one, capture.views[0]!)
    continue
  }
  if (seats.length === 0) for (let i = 0; i < capture.players.length * copies; i++) seats.push(new Seat(i, world))
  if (frames % 3000 === 2999 && !values.quiet) console.log(`frame ${one.frame}: ${world.count} things, so far logic ${Math.round(logic / 1000)} s, reading ${Math.round(captured / 1000)} s, letters ${Math.round(seats.reduce((sum, { spent }) => sum + spent, 0) / 1000)} s`)
  // Whoever has lost sees the whole map from then on, as one who watches, and is no longer counted.
  seats.forEach((seat, i) => { if (capture.players[i % capture.players.length]!.isPlayerActive()) seat.frame(world, views[i]!) })
}

const back = copies > 1 || values.lag ? [] : seats.filter((_, i) => capture.players[i]!.isPlayerActive()).map(seat => seat.comeBack(capture.world, capture.views[seat.player]!))
if (values.lag) {
  const of = (list: number[], part: number): string => (list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))]! : 0).toFixed(2).padStart(8)
  console.log('there and back, way, how old |  off the truth of now, units | a step off the true one     | steps back, of 1000 | goes on beyond a stop: 50, 95 %\n                             |     50 %    95 %    99 %    |     50 %    95 %    99 %')
  for (const lag of lags) for (const way of WAYS) console.log(`${String(lag.rtt).padStart(4)} ms ${way.padEnd(8)} ${String(Math.round(-lag.shownAt(way, 0))).padStart(8)} ms |${[0.5, 0.95, 0.99].map(p => of(lag.off[way], p)).join('')}  |${[0.5, 0.95, 0.99].map(p => of(lag.rough[way], p)).join('')}  | ${(1000 * lag.back[way] / lag.steps).toFixed(2).padStart(8)}            |${of(lag.stops()[way], 0.5)}${of(lag.stops()[way], 0.95)} of ${lag.stops()[way].length}`)
  if (values.film) drawFilm(values.film, lags)
  process.exit()
}
const share = (list: number[], part: number): number => list.length ? [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(part * list.length))]! : 0
const all = seats.flatMap(({ seconds }) => seconds)
const line = (name: string, of: (second: Second) => number, digits = 0): string => `${name.padEnd(44)} ${[0.5, 0.95, 1].map(part => share(all.map(of), part).toFixed(digits).padStart(9)).join('')}`
if (!values.quiet) {
  console.log(`${seats.length} players, ${frames} frames, ${capture.world.count * copies} things at the end, a letter each ${beat} frames, ${values.rtt} ms there and back, ${values.lost} of 100 lost`)
  console.log(`${'of a player, by the second'.padEnd(44)}    middle  95 of 100  most`)
  for (const [name, of, digits] of [
    ['own units', s => s.own], ["others' units in sight", s => s.others], ['buildings in sight', s => s.buildings], ['buildings as last seen', s => s.remembered], ['shots in sight', s => s.shots], ['of all these on their way', s => s.moving],
    ['in his view', s => s.inView], ['in his view, on their way', s => s.inViewMoving], ['effects a second', s => s.effects], ['sounds a second', s => s.sounds], ['rows told a second', s => s.listed],
    ['kbit/s down, with all heads', s => (s.bytes + BACK * 30 / beat) * 8 / 1000, 0], ['host, ms a second for this player', s => s.host, 1], ['his machine, ms a second', s => s.guest, 1],
  ] as [string, (second: Second) => number, number?][]) console.log(line(name, of, digits))
  console.log(`a frame: logic ${(logic / counted).toFixed(1)} ms, reading the engine ${(captured / counted).toFixed(1)} ms, all letters ${(all.reduce((sum, { host }) => sum + host, 0) / counted).toFixed(2)} ms, up from the host ${(all.reduce((sum, { bytes }) => sum + bytes, 0) * 8 / 1e6 / (counted / 30)).toFixed(2)} Mbit/s in the mean`)
}
if (back.length) console.log(`whoever comes back at the end gets ${back.map(({ bytes, letters }) => `${(bytes / 1024).toFixed(1)} KB in ${letters} letters`).join(', ')}`)
if (isReplay) console.log(`orders have named ${capture.named} things, and ${capture.missing} of them were not there`)
if (values.prove) for (const seat of seats) console.log(`player ${seat.player}: ${JSON.stringify(seat.counts)}`)
if (values.json) writeFileSync(values.json, JSON.stringify({ players: seats.length, frames, beat, rtt: Number(values.rtt), logic: logic / counted, captured: captured / counted, seats: seats.map(({ seconds }) => seconds) }))
process.exit(seats.some(({ counts }) => counts['parted'] || counts['forbidden']) ? 1 : 0)
