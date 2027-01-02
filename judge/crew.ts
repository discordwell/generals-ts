/**
 * A mission that several lead together (docs/together.md), without a page: people whose choices follow from a number give orders from each seat, and what has come over the line is played again by engines in other seats, by both engines, by one who only watches and by one who
 * comes in the middle with the state of another. All have to draw the same random numbers in every hundredth frame.
 *
 *   node judge/crew.ts <folder of Zero Hour, with Generals in ZH_Generals> [--missions "usa 1,china 2"] [--generals] [--people 2] [--armies 1] [--side -1] [--level 1] [--last 6000] [--seed 1] [--pace 0.3] [--maker rust] [--at-once 2] [--optimized] [--leaves 1500]
 *
 * --optimized: by the rules Optimized, which the engine in TypeScript has otherwise, so only engines in Rust play, and their whole states have to be the same.
 * --leaves: behind so many frames the one in the last seat leaves for good, and 20 seconds later a friend takes his seat. Where he had an army of his own it goes to another one, whom the friend helps then.
 * --missions: a campaign by its name in the game's files and the place of a mission in it, from 1 on, or a campaign alone, or all. --generals: of the first game, out of ZH_Generals. --armies 2: each his own army where the mission has it (docs/own-armies.md), and --side which general the second one has in the Challenge. 'rust/x wasm web' has to have made the engine in Rust before.
 */
import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import {
  type Campaign, G, GameMessage, HeadlessGameEngine, mountFolder, MSG_POPUP_VOTE, orderToBytes, ParseAsciiStringToGameInfo, PlayedBy, playGenerals, Pro, RandomValue, RULES_LARGE_BATTLES, setStringInRegistry, SkirmishGameInfo, startCrewGame, Version,
} from '../src/engine/all.ts'
import type { FrameEntry, Line, LineEvent } from '../src/net/line.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { messageOf, Person, worldNow } from './people.ts'
import { giveView } from './view.ts'

const { values, positionals: [given] } = parseArgs({ allowPositionals: true, options: {
  missions: { type: 'string', default: 'all' }, generals: { type: 'boolean', default: false }, people: { type: 'string', default: '2' }, armies: { type: 'string', default: '1' }, side: { type: 'string', default: '-1' }, level: { type: 'string', default: '1' }, last: { type: 'string', default: '6000' }, seed: { type: 'string', default: '1' }, pace: { type: 'string', default: '0.3' },
  maker: { type: 'string', default: 'rust' }, optimized: { type: 'boolean', default: false }, 'at-once': { type: 'string', default: '2' },
  leaves: { type: 'string', default: '0' },
  // What this program says to itself
  plays: { type: 'string' }, file: { type: 'string' }, seat: { type: 'string' }, engine: { type: 'string' }, comes: { type: 'string' },
} })
if (!given) throw new Error('usage: node judge/crew.ts <folder of Zero Hour>, see the head of this file')
const game = resolve(given), people = Number(values.people), last = Number(values.last), leaves = Number(values.leaves), EVERY = 100, UNTIL_A_FRIEND_COMES = 600
/** An opening that hangs is the same in every engine. None of the games' own is longer. */
const LONGEST_OPENING = 5400, NEVER_OPEN = ', AND THE OPENING NEVER ENDED: nobody could give an order'
/** What came over the line, and the random numbers of the one who made it. `state`: of this frame it lies beside the file. */
interface Stream { mission: string; frames: { slot: number; bytes: string; change?: 'left' | 'back' }[][]; random: [frame: number, numbers: string][]; state: number; end: string }

/** All that has been said until now goes into the next frame, or the frames are there already. */
class OwnLine implements Line {
  readonly delay = 33
  readonly slot: number
  readonly frames: FrameEntry[][]
  private readonly isMade: boolean
  private said: FrameEntry[] = []
  constructor(slot: number, frames: FrameEntry[][] | null) {
    this.slot = slot
    this.frames = frames ?? []
    this.isMade = frames !== null
  }
  say(slot: number, bytes: Uint8Array): void { this.said.push({ slot, bytes }) }
  changes(slot: number, change: 'left' | 'back'): void { this.said.push({ slot, change }) }
  take(frame: number): readonly FrameEntry[] | null {
    if (!this.isMade) this.frames[frame - 1] = this.said.splice(0)
    return this.frames[frame - 1] ?? null
  }
  send(...orders: Uint8Array[]): void { if (!this.isMade) for (const bytes of orders) this.say(this.slot, bytes) }
  due(): number { return 1 }
  wait(): number { return 0 }
  time(): number { return this.frames.length }
  ran(): void {}
  loaded(): void {}
  chat(): void {}
  askPause(): void {}
  leave(): void {}
  events(): LineEvent[] { return [] }
}

/** With the engine in Rust under it, or null. */
async function begin(engine: string): Promise<RustLogic | null> {
  Object.assign(globalThis, { addEventListener: () => {} })
  const folder = values.generals ? join(game, 'ZH_Generals') : game
  mountFolder('', nodeFolder(folder))
  if (values.generals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
  giveView()
  const headless = new HeadlessGameEngine(), rust = engine === 'rust' ? await rustLogic(values.generals ? [folder] : [folder, join(game, 'ZH_Generals')], 1) : null
  G.TheGameEngine = headless
  if (rust) headless.m_logicElsewhere = rust
  headless.init_int_char(2, ['port', '-headless'])
  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false, m_shellMapOn: false })
  return rust
}
/** The room, of which a mission knows only who is there and the seed. */
function room(): SkirmishGameInfo {
  const info = new SkirmishGameInfo(), slots = Array.from({ length: 8 }, (_, i) => (i < people ? `H${'ABCDEFGH'[i]},0,0,TT,${i},-1,-1,-1,1` : 'X'))
  info.init()
  info.clearSlotList()
  info.reset()
  info.enterGame()
  if (!ParseAsciiStringToGameInfo(info, `${values.generals ? '' : 'US=1;'}M=07maps/none;MC=0;MS=0;SD=${values.seed};C=100;${values.generals ? '' : 'SR=0;SC=10000;O=N;'}S=${slots.join(':')}:;`)) throw new Error('the room is not understood')
  info.setEngine(PlayedBy.engine)
  if (values.optimized) {
    info.setRules(RULES_LARGE_BATTLES)
    info.setRepairs(null) // Those of the rules: the text has said that there are none, and Rust goes by them.
  }
  return info
}
const missionsOf = (campaign: Campaign): string[] => {
  const all: string[] = []
  for (let mission = campaign.getNextMission(null); mission && all.length < 20; mission = campaign.getNextMission(mission)) if (G.TheFileSystem!.doesFileExist(mission.m_mapName)) all.push(`${campaign.m_name} ${mission.m_name}`) // Of one only the name is left.
  return all
}

/** Plays until the line has no more frames, or the mission is over. `behind` comes behind each frame. */
function play(rust: RustLogic | null, line: OwnLine, mission: string, behind: (frame: number) => void): void {
  // A page draws as often as it can, and its camera goes on with each picture: in the last seats sits somebody with a slow machine. What he sees must not count.
  const roundsToPicture = 1 + 2 * Math.max(0, line.slot)
  let round = 0
  const [campaign = '', name = ''] = mission.split(' '), logic = G.TheGameLogic!
  startCrewGame(room(), line.slot, line, { campaign, mission: name, difficulty: Number(values.level) as 1, rankPoints: 0, armies: Number(values.armies), side: Number(values.side) })
  while (G.TheNetwork) {
    if (logic.m_isWaitingForOthers) {
      logic.UPDATE()
      continue
    }
    G.TheGameClient!.updateHeadless()
    if (logic.isInGame() && logic.getFrame() > 0 && ++round % roundsToPicture === 0) G.TheTacticalView!.updateView()
    G.TheMessageStream!.propagateMessages()
    G.TheNetwork.UPDATE()
    if (!G.TheNetwork.isFrameDataReady()) return
    ;(rust ?? logic).UPDATE()
    if (logic.isInGame() && logic.getFrame() > 0 && (Pro.repairs !== 0) !== values.optimized) throw new Error('it goes by the other rules')
    if (logic.getFrame() > 0 && G.TheNetwork?.isInGame()) behind(G.TheNetwork.getLastFrame())
  }
}
const numbersNow = (rust: RustLogic | null): string => values.optimized && rust?.isPlaying ? rust.sums().join() : (rust?.isPlaying ? rust.random() : [...RandomValue.theGameLogicSeed]).map(it => (it >>> 0).toString(16)).join(' ')

async function make(mission: string, file: string): Promise<void> {
  const rust = await begin(values.maker), line = new OwnLine(0, null), random: Stream['random'] = [], logic = G.TheGameLogic!, state = Math.round(last / 2)
  let persons: Person[] | null = null, orders = 0, frames = 0, isOpen = false
  play(rust, line, mission, frame => {
    frames = frame
    if (frame % EVERY === 0) random.push([frame, numbersNow(rust)])
    if (rust && frame === state) writeFileSync(`${file}.state`, rust.state())
    if (frame >= last) return void logic.clearGameData(false)
    const crew = G.TheCrew!
    // Somebody who reads every window for which the time stands still
    if (crew.popupNow() !== 0 && frame % 60 === 0) for (let seat = 0; seat < people; seat++) line.say(seat, orderToBytes(readBy(crew.popupNow()))!)
    const sits = (seat: number): Person => new Person(crew.playerOf(seat), new Dice(Number(values.seed) * 1000 + seat), { pace: Number(values.pace), wild: 0.1, leaves: Infinity }, (player, type, args) => {
      const bytes = orderToBytes(messageOf(player, type, args))
      if (!bytes) throw new Error(`an order of type ${type} has no way over the line`)
      orders++
      line.say(seat, bytes)
    })
    persons ??= Array.from({ length: people }, (_, seat) => sits(seat))
    if (leaves > 0 && frame === leaves) {
      line.changes(people - 1, 'left')
      persons.pop()
    }
    if (leaves > 0 && frame === leaves + UNTIL_A_FRIEND_COMES) line.changes(people - 1, 'back')
    if (leaves > 0 && frame === leaves + UNTIL_A_FRIEND_COMES + 2) persons.push(sits(people - 1))
    if (!G.TheInGameUI!.getInputEnabled()) return
    isOpen = true
    const world = worldNow()
    for (const person of persons) person.frame(world)
  })
  const text = `${frames} frames, ${orders} orders, ${line.frames.flat().filter(entry => 'bytes' in entry).length - orders} answers${frames < last ? `, over${G.TheCampaignManager!.isVictorious() ? ' and won' : ''}` : ''}${isOpen || frames <= LONGEST_OPENING ? '' : NEVER_OPEN}`
  writeFileSync(file, JSON.stringify({ mission, frames: line.frames.map(entries => entries.map(entry => ({ slot: entry.slot, ...'bytes' in entry ? { bytes: Buffer.from(entry.bytes).toString('latin1') } : { bytes: '', change: entry.change as 'left' | 'back' } }))), random, state: rust && frames > state ? state : 0, end: text } satisfies Stream))
}
function readBy(number: number): GameMessage {
  const msg = new GameMessage(MSG_POPUP_VOTE)
  msg.appendIntegerArgument(number)
  msg.appendIntegerArgument(0)
  return msg
}
/** Of what a program has said at its end the error, with the lines behind it where the first one says nothing. */
function messageIn(said: string): string {
  const lines = said.split('\n').map(line => line.trim()).filter(Boolean), at = lines.findIndex(line => /^\w*Error\b|panicked/.test(line))
  return lines.slice(Math.max(at, 0), Math.max(at, 0) + 4).join(' | ').slice(0, 600)
}
async function again(file: string): Promise<string> {
  const { mission, frames, random, state } = JSON.parse(readFileSync(file, 'utf8')) as Stream, rust = await begin(values.engine!), known = new Map(random)
  const line = new OwnLine(Number(values.seat), frames.map(entries => entries.map(({ slot, bytes, change }): FrameEntry => (change ? { slot, change } : { slot, bytes: Uint8Array.from(Buffer.from(bytes, 'latin1')) }))))
  let compared = 0, differs = 0, comes = values.comes !== undefined && state > 0
  play(rust, line, mission, frame => {
    if (comes && frame === 30) {
      comes = false
      rust!.goOn(Uint8Array.from(readFileSync(`${file}.state`)))
      G.TheNetwork!.goOnFrom(state, Uint8Array.from({ length: 8 }, (_, slot) => Number(slot < people)))
    } else if (known.has(frame)) {
      compared++
      if (known.get(frame) !== numbersNow(rust)) differs ||= frame
    }
  })
  return compared === 0 ? 'NOTHING TO COMPARE' : differs === 0 ? `the same ${compared} times` : `DIFFERS at ${differs}`
}

if (values.plays) await make(values.plays, values.file!)
else if (values.file) console.log(await again(values.file))
else {
  await begin('ts')
  const campaigns = G.TheCampaignManager!.m_campaignList.filter(campaign => missionsOf(campaign).length > 0), folder = mkdtempSync(join(tmpdir(), 'crew-'))
  const wanted = values.missions === 'all' ? campaigns.flatMap(missionsOf) : values.missions.split(',').flatMap(words => {
    const [name, place] = words.trim().split(' '), all = campaigns.filter(({ m_name }) => m_name === name).flatMap(missionsOf)
    return place ? all.slice(Number(place) - 1, Number(place)) : all
  })
  const run = promisify(execFile), own = (...words: string[]): Promise<string> =>
    run(process.execPath, ['--no-warnings', '--max-old-space-size=4000', import.meta.filename, game, '--people', values.people, '--armies', values.armies, `--side=${values.side}`, '--level', values.level, '--last', values.last, '--seed', values.seed, '--pace', values.pace, '--maker', values.maker, '--leaves', values.leaves, ...(values.generals ? ['--generals'] : []), ...(values.optimized ? ['--optimized'] : []), ...words], { maxBuffer: 1e9 })
      .then(({ stdout }) => stdout.trim().split('\n').at(-1) ?? '', error => `STOPPED: ${messageIn(String(error.stderr || error))}`)
  let faults = 0
  const one = async (mission: string, number: number): Promise<void> => {
    const file = join(folder, `${number}.json`), stopped = await own('--plays', mission, '--file', file)
    if (stopped.startsWith('STOPPED')) {
      faults++
      return console.log(`${mission}: ${stopped}`)
    }
    const said: [who: string, what: string][] = []
    for (const [who, ...words] of [['Rust in the last seat', '--engine', 'rust', '--seat', String(people - 1)], ['Rust who watches', '--engine', 'rust', '--seat=-1'], ['Rust from the middle on', '--engine', 'rust', '--seat', '1', '--comes', ''], ['TypeScript in the last seat', '--engine', 'ts', '--seat', String(people - 1)]] as const) if (!values.optimized || words[1] !== 'ts') said.push([who, await own('--file', file, ...words)])
    const { end } = JSON.parse(readFileSync(file, 'utf8')) as Stream
    if (end.endsWith(NEVER_OPEN) || said.some(([, what]) => !what.startsWith('the same'))) faults++
    console.log(`${mission}: ${end}. ${said.map(words => words.join(' ')).join(', ')}`)
  }
  const waiting = [...wanted.entries()]
  await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => { for (let next = waiting.shift(); next; next = waiting.shift()) await one(next[1], next[0]) }))
  rmSync(folder, { recursive: true })
  console.log(faults === 0 ? `all ${wanted.length} are the same` : `${faults} of ${wanted.length} NOT`)
  process.exitCode = faults === 0 ? 0 : 1
}
process.exit()
