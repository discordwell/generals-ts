/**
 * Plays one game over a line in several engines, one for each player and one that watches, and compares the whole state: nothing of one player's machine may reach the logic.
 *
 *   node judge/netplay.ts <folder of Zero Hour, with Generals in ZH_Generals> <map> [--slots H:H:CH] [--last 3000] [--seed 1] [--pace 0.3] [--wild 0.1] [--garbage 0.02] [--leave 1:2000] [--every 30] [--detail 77-79] [--out folder]
 *
 * The slots are those of judge/orders.ts. One engine makes the game: people whose choices follow from the seed give orders for all slots, and the orders go through the bytes of the line. --garbage is the part of the orders that is
 * spoilt on the way, as somebody would who means ill. --leave takes the player of a slot out in a frame. The others get the finished stream, each as another player with another machine: SEATS.
 */
import { execFile } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import {
  CachedFileInputStream, DataChunkInput, G, HeadlessGameEngine, MAX_PLAYER_COUNT, NAMEKEY, ParseAsciiStringToGameInfo, type Script, ScriptList, SkirmishGameInfo, Snapshot, Version, type Xfer, mountFolder, orderToBytes, refTo, setStringInRegistry, startNetworkGame,
} from '../src/engine/all.ts'
import type { FrameEntry, Line, LineEvent } from '../src/net/line.ts'
import { Dice } from './dice.ts'
import { nodeFolder, textFile } from './disk.ts'
import { XferJudge } from './dump.ts'
import { messageOf, Person, worldNow } from './people.ts'

/** The machine of a player: all of it that must make no difference. */
interface Seat { name: string; slot: number }
/** A frame of the stream in the file: slot and bytes, or slot and null for somebody who has gone. */
type Written = [slot: number, bytes: string | null][]
interface Stream { settings: string; frames: Written[] }

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    slots: { type: 'string', default: 'H:H' }, last: { type: 'string', default: '3000' }, seed: { type: 'string', default: '1' }, money: { type: 'string', default: '1000000' }, pace: { type: 'string', default: '0.3' },
    wild: { type: 'string', default: '0.1' }, garbage: { type: 'string', default: '0.02' }, leave: { type: 'string', default: '' }, every: { type: 'string', default: '30' }, detail: { type: 'string' },
    out: { type: 'string', default: 'build/netplay' }, seat: { type: 'string' },
  },
})
const [game, map] = positionals
if (!game || !map) throw new Error('usage: node judge/netplay.ts <folder of Zero Hour> <map> [--slots H:H:CH] [--last 3000] [--seed 1]')
const seed = Number(values.seed), last = Number(values.last)
const slots = values.slots.split(':').map(slot => slot.split(','))
const file = join(values.out, 'stream.json')

/** All that has been said until now, and what is said goes into the next frame. */
class OwnLine implements Line {
  readonly delay = 33
  readonly slot: number
  readonly frames: FrameEntry[][] = []
  private said: FrameEntry[] = []
  sums = new Map<number, number>()
  constructor(slot: number, frames: FrameEntry[][] | null) {
    this.slot = slot
    if (frames) this.frames = frames
    this.isMade = frames !== null
  }
  private readonly isMade: boolean
  say(entry: FrameEntry): void { this.said.push(entry) }
  take(frame: number): readonly FrameEntry[] | null {
    if (!this.isMade) {
      this.frames[frame - 1] = this.said
      this.said = []
    }
    return this.frames[frame - 1] ?? null
  }
  due(): number { return 1 }
  send(bytes: Uint8Array): void { if (!this.isMade) this.say({ slot: this.slot, bytes }) }
  ran(frame: number, sum: number | null): void { if (sum !== null) this.sums.set(frame, sum) }
  loaded(): void {}
  chat(): void {}
  askPause(): void {}
  leave(): void {}
  events(): LineEvent[] { return [] }
}

const scriptsOf = (list: ScriptList | null): Script[] => {
  const all: Script[] = []
  for (let script = list?.getScript() ?? null; script; script = script.getNext()) all.push(script)
  for (let group = list?.getScriptGroup() ?? null; group; group = group.getNext()) for (let script = group.getScript(); script; script = script.getNext()) all.push(script)
  return all
}

/**
 * The scripts of the map with their counters. Not those that the game adds to each game against others: they ask how the local player stands and whether his music is over, and show him that he has won.
 */
class MapScripts extends Snapshot {
  private readonly ofGame: Set<string>
  private readonly variables = new Set<string>()
  constructor() {
    super()
    const stream = new CachedFileInputStream()
    stream.open('Data\\Scripts\\MultiplayerScripts.scb')
    const chunks = new DataChunkInput(stream)
    chunks.registerParser('PlayerScriptsList', '', ScriptList.ParseScriptsDataChunk)
    chunks.parse(null)
    const lists: (ScriptList | null)[] = new Array(MAX_PLAYER_COUNT).fill(null)
    ScriptList.getReadScripts(lists)
    const scripts = scriptsOf(lists[0]!)
    this.ofGame = new Set(scripts.map(script => script.getName()))
    for (const script of scripts) for (let action = script.getAction(); action; action = action.getNext()) if (action.getNumParameters()) this.variables.add(action.getParameter(0)!.getString())
  }
  override crc(): void {}
  override loadPostProcess(): void {}
  override xfer(xfer: Xfer): void {
    for (let i = 0; i < G.TheSidesList!.getNumSides(); i++) for (const script of scriptsOf(G.TheSidesList!.getSideInfo(i)!.getScriptList())) if (!this.ofGame.has(script.getName())) xfer.xferSnapshot(script)
    const { m_counters, m_flags } = G.TheScriptEngine!
    for (const counter of m_counters) if (counter.name && !this.variables.has(counter.name)) xfer.xferInt(refTo(counter, 'value'))
    for (const flag of m_flags) if (flag.name && !this.variables.has(flag.name)) xfer.xferBool(refTo(flag, 'value'))
  }
}

class XferNetwork extends XferJudge {
  private readonly mapScripts = new MapScripts()
  protected override scripts(): [string, Snapshot | null][] { return [['MapScripts', this.mapScripts]] }
}

function startEngine(): void {
  mountFolder('', nodeFolder(resolve(game!)))
  mountFolder('ZH_Generals', nodeFolder(resolve(game!, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['port', '-headless'])
}

function settings(): string {
  const list = slots.map(([kind = 'H', template = '-1', start = '-1', team = '-1'], i) =>
    kind.startsWith('H') ? `H${'ABCDEFGH'[i]},0,0,TT,${i},${template},${start},${team},1` : `${kind},${i},${template},${start},${team}`)
  while (list.length < 8) list.push('X')
  return `US=1;M=07maps/${map};MC=0;MS=0;SD=${seed};C=100;SR=0;SC=${values.money};O=N;S=${list.join(':')}:;`
}

/** Plays until the last frame. `speak` comes behind each frame. */
function play(settings: string, line: OwnLine, dump: XferJudge, speak: () => void): void {
  const info = new SkirmishGameInfo()
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, settings)) throw new Error('these settings are not understood')
  startNetworkGame(info, line.slot, line)
  const logic = G.TheGameLogic!
  while (logic.getFrame() < last || !logic.isInGame()) {
    if (!logic.m_isWaitingForOthers) {
      G.TheGameClient!.updateHeadless()
      G.TheMessageStream!.propagateMessages()
      G.TheNetwork!.UPDATE()
      if (!G.TheNetwork!.isFrameDataReady()) break
    }
    logic.UPDATE()
    if (!G.TheNetwork) break
    if (logic.getFrame() === 0 || !G.TheNetwork.isInGame()) continue
    dump.frame()
    speak()
  }
}

/** A child of this program: one engine. The first one makes the stream. */
function sit(seat: Seat): void {
  startEngine()
  const isMaker = seat.name === 'maker'
  const stream: Stream = isMaker ? { settings: settings(), frames: [] } : JSON.parse(readFileSync(file, 'utf8')) as Stream
  const line = new OwnLine(seat.slot, isMaker ? null : stream.frames.map(entries => entries.map(([slot, bytes]): FrameEntry => (bytes === null ? { slot, change: 'left' } : { slot, bytes: Buffer.from(bytes, 'base64') }))))
  const dump = new XferNetwork(textFile(join(values.out, `${seat.name}.txt`)), values.detail, Number(values.every))
  const spoil = new Dice(seed + 77), garbage = Number(values.garbage), [leaver, leaves] = values.leave.split(':').map(Number)
  let people: Person[] | null = null
  let said = 0
  const speak = (): void => {
    people ??= slots.flatMap(([kind], slot) => {
      if (!kind!.startsWith('H')) return []
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!
      return [new Person(player, new Dice(seed * 1000 + slot), { pace: Number(kind!.slice(1)) || Number(values.pace), wild: Number(values.wild), leaves: Infinity }, (_, type, args) => {
        if (slot === leaver && G.TheGameLogic!.getFrame() > leaves!) return
        const bytes = orderToBytes(messageOf(player, type, args))
        if (!bytes) throw new Error(`an order of type ${type} has no way over the line`)
        said++
        if (spoil.chance(garbage)) bytes[spoil.below(bytes.length)] = spoil.below(256)
        line.say({ slot, bytes })
      })]
    })
    if (G.TheGameLogic!.getFrame() === leaves) line.say({ slot: leaver!, change: 'left' })
    const world = worldNow()
    for (const person of people) person.frame(world)
  }
  try {
    play(stream.settings, line, dump, isMaker ? speak : () => {})
  } finally {
    dump.finish()
    if (isMaker) writeFileSync(file, JSON.stringify({ settings: stream.settings, frames: line.frames.map(entries => entries.map(e => [e.slot, 'change' in e ? null : Buffer.from(e.bytes).toString('base64')])) } satisfies Stream))
  }
  const sums = [...line.sums].map(([, sum]) => sum.toString(16))
  console.log(`${seat.name}: frame ${G.TheGameLogic!.getFrame()}, ${isMaker ? `${said} orders, ` : ''}${sums.length} checksums, the last ${sums.at(-1)}`)
  for (const person of people ?? [] as Person[]) console.log(`  ${String(person).slice(0, 300)}`)
}

if (values.seat) sit(JSON.parse(values.seat) as Seat)
else {
  mkdirSync(values.out, { recursive: true })
  const run = promisify(execFile)
  const sitDown = async (seat: Seat): Promise<void> => {
    const { stdout } = await run(process.execPath, [import.meta.filename, ...process.argv.slice(2), '--seat', JSON.stringify(seat)], { maxBuffer: 1 << 28 }).catch((error: { stdout: string; stderr: string }) => ({ stdout: `${seat.name} FAILED: ${error.stdout}${error.stderr.slice(0, 3000)}` }))
    process.stdout.write(stdout)
  }
  await sitDown({ name: 'maker', slot: 0 })
  const seats: Seat[] = [...slots.flatMap(([kind], slot) => (kind!.startsWith('H') ? [{ name: `slot-${slot}`, slot }] : [])), { name: 'watcher', slot: -1 }]
  await Promise.all(seats.map(sitDown))
  for (const { name } of seats) {
    const { stdout } = await run(process.execPath, [join(import.meta.dirname, 'compare.ts'), join(values.out, 'maker.txt'), join(values.out, `${name}.txt`)]).catch((error: { stdout: string }) => ({ stdout: error.stdout }))
    console.log(`${name}: ${stdout.trim()}`)
  }
}
