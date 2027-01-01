/**
 * A stand-in for rust/host, to try the page of a guest (src/guest): the engine in TypeScript plays a skirmish here and sends each who comes what he sees (docs/seen-only.md).
 *
 *   node judge/guesthost.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;...;S=Hone,1,0,TT,0,2,0,-1,1:..." [--port 8123] [--lost 0] [--rtt 0]
 *
 * The ticket of the player in the slot n is n as 32 hexadecimal digits.
 */
import { createServer } from 'node:http'
import type { Socket } from 'node:net'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GameInfoToAsciiString, type GameMessage, GameMessageArgumentDataType, HeadlessGameEngine, KindOfType, mountFolder, NAMEKEY, type Object as Thing, orderFromBytes, type Player, Relationship, setStringInRegistry, type ThingTemplate, Version } from '../src/engine/all.ts'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { downHosted, HOSTED, type DownHosted, newsBlock, type News, upHosted } from '../src/net/hosted.ts'
import { SETTINGS, type View, Viewer } from '../src/seen/host.ts'
import { NOTE } from '../src/seen/kinds.ts'
import { FOR, type Note, type World } from '../src/seen/world.ts'
import { WebSocketLine } from '../tools/relay/websocket.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { Capture } from './seen/capture.ts'
import { start } from './start.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: { start: { type: 'string', default: '' }, port: { type: 'string', default: '8123' }, lost: { type: 'string', default: '0' }, rtt: { type: 'string', default: '0' } } })
mountFolder('', nodeFolder(resolve(game!)))
mountFolder('ZH_Generals', nodeFolder(resolve(game!, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
mountMaps(resolve(import.meta.dirname, '../maps'))
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['seen', '-headless'])
start(values.start)
G.TheMessageStream!.propagateMessages()
const logic = G.TheGameLogic!
function step(): void {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  logic.UPDATE()
}
while (logic.getFrame() < 2) step()
const capture = new Capture(), everybody = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!)
{
  // The page calls an owner by his number in the engine's list, and the trial counts only those who play.
  const { looks } = capture as unknown as { looks: Map<ThingTemplate, number> }
  for (const template of looks.keys()) looks.set(template, template.getTemplateID())
  const own = capture as unknown as { numberOf: Uint8Array; isFromTheMap(thing: Thing): boolean; players: Player[]; isFirst: boolean }, playing = capture.players
  own.players = everybody
  everybody.forEach((_, i) => { own.numberOf[i] = i })
  own.isFromTheMap = thing => own.isFirst && thing.isKindOf(KindOfType.KINDOF_IMMOBILE) && playing.every(player => player.getRelationship(thing.getTeam()) === Relationship.NEUTRAL)
}
const info = G.TheSkirmishGameInfo!, lost = Number(values.lost) / 100, half = Number(values.rtt) / 2

class Seat {
  readonly viewer: Viewer
  lines: WebSocketLine[] = []
  private turn = 0
  private life = -1
  private series = 0
  private heard = 0
  private news: Uint8Array[] = []
  private newsThere = 0
  private newsAt = 0
  private view: View = { x: 0, y: 0, across: 300, up: 200 }
  private readonly slot: number
  /** His number in the capture, and in the engine. */
  private readonly place: number
  readonly player: number
  constructor(slot: number) {
    this.slot = slot
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!
    this.place = player.getPlayerIndex()
    this.player = player.getPlayerIndex()
    this.viewer = new Viewer(this.place, SETTINGS)
  }
  say(news: News): void { this.news.push(toBytes(newsBlock, news)) }
  private down(packet: DownHosted): void {
    const line = this.lines[this.turn++ % this.lines.length]
    if (!line || Math.random() < lost) return
    const bytes = toBytes(downHosted, packet)
    setTimeout(() => line.send(bytes), half)
  }
  receive(bytes: Uint8Array): void {
    const { hello, letters, news, view, blocks, again, ping } = fromBytes(upHosted, bytes)
    if (hello && hello.life !== this.life) {
      this.life = hello.life
      this.series++
      this.heard = this.newsThere = 0
      this.news = []
      this.viewer.again()
      const world = capture.world
      this.say({
        kind: 'setup', match: 1, me: this.slot, steps: 30, letters: 30, settings: GameInfoToAsciiString(info), across: world.across, wide: world.cellsWide, high: world.cellsHigh,
        players: Array.from({ length: 8 }, (_, slot) => ({ slot, it: info.getConstSlot(slot)!, player: G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`)) })).filter(({ it, player }) => it.isOccupied() && player)
          .map(({ slot, it, player }) => ({ slot, index: player!.getPlayerIndex(), name: it.getName() || 'Computer', isComputer: it.isAI(), side: it.getPlayerTemplate() + 1, color: it.getColor() + 1, start: it.getStartPos() + 1, team: it.getTeamNumber() + 1 })),
      })
    }
    if (letters && letters.series === this.series) this.viewer.confirm(letters.newest, Array.from({ length: 64 }, (_, i) => (letters.before[i >> 3]! >> (i & 7) & 1) === 1))
    if (news !== undefined) this.newsThere = Math.max(this.newsThere, news)
    if (view) this.view = view
    if (again && again !== this.again) {
      this.again = again
      this.series++
      this.viewer.again()
    }
    if (blocks) for (const [i, block] of blocks.list.entries()) {
      if (blocks.first + i !== this.heard) continue
      this.heard++
      if (block.kind === 'order') this.order(block.letter, block.bytes)
      else console.log(JSON.stringify(block))
    }
    if (ping !== undefined) this.down({ pong: { id: ping, held: 0 } })
  }
  private again = 0
  private order(letter: number, bytes: Uint8Array): void {
    const order: GameMessage | null = orderFromBytes(bytes)
    if (!order) return console.log(`not an order: ${Buffer.from(bytes).toString('hex')}`)
    for (let i = 0; i < order.getArgumentCount(); i++) {
      if (order.getArgumentDataType(i) !== GameMessageArgumentDataType.ARGUMENTDATATYPE_OBJECTID) continue
      const name = order.getArgument(i).objectID - 1
      order.getArgument(i).objectID = name < 0 ? 0 : this.viewer.meant(name, letter)
    }
    order.friend_setPlayerIndex(this.place)
    G.TheCommandList!.appendMessage(order)
  }
  frame(world: World, at: number): void {
    this.viewer.look(world)
    if (this.life < 0) return
    const bytes = this.viewer.letter(world, this.view), now = performance.now()
    const isDue = this.newsThere < this.news.length && now - this.newsAt > 300
    if (isDue) this.newsAt = now
    this.down({ letter: { series: this.series, at, speed: 100, bytes }, heard: this.heard, ...(isDue && { news: { first: this.newsThere, list: this.news.slice(this.newsThere) } }) })
  }
}
const seats = new Map<number, Seat>()
// From the first frame on, in which everybody sees the houses of the map.
for (let slot = 0; slot < 8; slot++) if (info.getConstSlot(slot)!.isHuman()) seats.set(slot, new Seat(slot))

/** What the TypeScript engine knows of a player's own, in the form of src/seen/kinds.ts. */
function notes(): Note[] {
  const all: Note[] = []
  const word = (flags: { m_bits: Uint32Array | Int32Array }, at: number): number => (flags.m_bits[at] ?? 0) | 0
  const four = (flags: unknown): number[] => [0, 1, 2, 3].map(at => word(flags as { m_bits: Uint32Array }, at)), none = { things: [], names: [] }
  capture.things.forEach((thing, i) => {
    const player = thing.getControllingPlayer()?.getPlayerIndex() ?? 255, status = four(thing.m_status), ai = thing.getAI(), of = { about: i, isOfThing: true, player: capture.world.owner[i]!, ...none }
    all.push({ ...of, kind: NOTE.SEEMS, for: FOR.THING, words: Int32Array.of(...status, ...four(thing.m_disabledMask), thing.m_weaponBonusCondition & 0xff, 0, 0) })
    if (![...seats.values()].some(it => it.player === player)) return
    all.push({ ...of, kind: NOTE.STATE, for: FOR.ONE, things: [-1, -1], words: Int32Array.of(...status, ...four(thing.m_disabledMask), ...four(thing.m_objectUpgradesCompleted), (ai?.isIdle() ? 1 : 0) | (ai?.isMoving() ? 4 : 0), thing.m_weaponBonusCondition, word(thing.m_curWeaponSetFlags as never, 0), Math.round(thing.getBodyModule()?.getMaxHealth() ?? 0)) })
    const queue: number[] = []
    for (let it = thing.getProductionUpdateInterface()?.firstProduction() ?? null; it; it = thing.getProductionUpdateInterface()!.nextProduction(it)) {
      const what = it.m_objectOrUpgrade as unknown as { getTemplateID?: () => number } | null
      queue.push(it.m_type, what?.getTemplateID?.() ?? 0, it.m_productionID, Math.floor(it.m_percentComplete), it.m_framesUnderConstruction, it.m_productionQuantityTotal, it.m_productionQuantityProduced, it.m_exitDoor)
    }
    if (queue.length) all.push({ ...of, kind: NOTE.PRODUCTION, for: FOR.ONE, words: Int32Array.from(queue) })
  })
  for (const player of capture.players) {
    if (!player.isPlayableSide()) continue
    const index = player.getPlayerIndex(), of = { about: index, isOfThing: false, player: index, ...none }
    all.push({ ...of, kind: NOTE.PLAYER, for: FOR.ONE, words: Int32Array.of(player.m_rankLevel, player.m_skillPoints, player.m_sciencePurchasePoints, player.m_levelUp, player.m_levelDown, player.m_radarCount, player.m_disableProofRadarCount, player.m_radarDisabled ? 1 : 0, 0, ...four(player.m_upgradesCompleted), ...four(player.m_upgradesInProgress)) })
    all.push({ ...of, kind: NOTE.WHO, for: FOR.ALL, words: Int32Array.of(player.hasAnyObjects() ? 1 : 0, player.getPlayerTemplate() ? 1 : 0, 0, 0, 0) })
  }
  return all
}

/** The three lines of one page have one name. Whose they are says its first word. */
const groups = new Map<string, { lines: WebSocketLine[]; seat: Seat | null }>()
const server = createServer((_, answer) => answer.end('a host'))
server.on('upgrade', (request, socket, head) => {
  const name = /([0-9a-f]{32})[0-9]$/.exec(request.url ?? '')?.[1]
  if (!name) return socket.destroy()
  const group = groups.get(name) ?? { lines: [], seat: null }, line = new WebSocketLine(request, socket as Socket, head, 1 << 16, performance.now())
  groups.set(name, group)
  group.lines.push(line)
  line.onMessage = bytes => {
    const copy = Uint8Array.from(bytes)
    setTimeout(() => {
      const { hello } = fromBytes(upHosted, copy)
      if (hello && !group.seat) {
        console.log(`somebody comes to the place ${hello.ticket[15]}`)
        group.seat = seats.get(hello.ticket[15]!)!
        group.seat.lines = group.lines
      }
      group.seat?.receive(copy)
    }, half)
  }
  line.onGone = () => { group.lines.splice(group.lines.indexOf(line), 1) }
})
server.listen(Number(values.port), () => console.log(`the host is at ${values.port}`))

let frames = 0
const began = performance.now()
function round(): void {
  while (performance.now() - began >= frames * 1000 / 30) {
    step()
    const world = capture.frame()
    world.notes = notes()
    frames++
    for (const seat of seats.values()) seat.frame(world, Math.round(frames * 1000 / 30))
    if (frames % 300 === 0) console.log(`frame ${world.frame}, ${world.count} things, ${((performance.now() - began) / 1000 - frames / 30).toFixed(1)} s behind`)
  }
  setTimeout(round, 2)
}
round()
