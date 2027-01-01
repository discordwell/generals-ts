/**
 * Does a saved game go on as if nobody had saved it? Computers play, the game is saved, and plays on. Then the file is loaded, and the same minutes are played again: how everybody stands in both, side by side, and what stands still in one alone.
 *
 *   node judge/resume.ts <folder of Zero Hour, with Generals in ZH_Generals> [--map "Tournament Desert"] [--sides 2,3,4] [--at 300,600] [--on 180] [--every 60] [--engine rust|ts] [--original] [--seed 7] [--twice]
 *
 * --at: saved after so many seconds of the game, one file for each. --on: so many seconds behind it. --twice: loads the file twice and compares these two, which have to be the same to the last bit. For Rust: `FAST=1 rust/x wasm web` before it.
 */
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { AvailableGameInfo, G, GlobalDataFile, HeadlessGameEngine, KindOfType, mountFolder, type Object as Thing, ObjectStatusTypes, SaveCode, setStringInRegistry, Version, XferDisk } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { savedGame } from './saved.ts'
import { start } from './start.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  map: { type: 'string', default: 'Tournament Desert' }, sides: { type: 'string', default: '2,3' }, at: { type: 'string', default: '300' }, on: { type: 'string', default: '180' }, every: { type: 'string', default: '60' },
  engine: { type: 'string', default: 'rust' }, original: { type: 'boolean', default: false }, seed: { type: 'string', default: '7' }, twice: { type: 'boolean', default: false },
} })
if (!game) throw new Error('usage: node judge/resume.ts <folder of Zero Hour> [--map NAME]')
const zeroHour = resolve(game), generals = join(zeroHour, 'ZH_Generals')
GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(zeroHour))
mountFolder('ZH_Generals', nodeFolder(generals))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine(), rust = values.engine === 'rust' ? await rustLogic([zeroHour, generals], 1) : null
G.TheGameEngine = engine
engine.m_logicElsewhere = rust
engine.init_int_char(2, ['port', '-headless'])

const frame = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  ;(engine.m_logicElsewhere ?? G.TheGameLogic!).UPDATE()
}
const now = (): number => G.TheGameLogic!.getFrame()
const until = (wanted: number): void => {
  while (now() < wanted) {
    frame()
    // Behind it is the menu, and a file of that nobody can load.
    if (!G.TheGameLogic!.isInGame()) throw new Error(`the battle is over before ${wanted / 30} s: take an earlier --at, a shorter --on or another --seed`)
  }
}

interface Standing { text: Map<string, string>; still: Set<number> }
const places = new Map<number, string>()
/** How everybody stands, and who that can move has not done so since the last time. */
function standing(): Standing {
  const text = new Map<string, string>(), still = new Set<number>()
  for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
    const player = G.ThePlayerList!.getNthPlayer(i)!
    if (!player.isPlayableSide() || player.isPlayerObserver()) continue
    const counts = { buildings: 0, unfinished: 0, soldiers: 0, vehicles: 0, aircraft: 0, builders: 0, trucks: 0, 'still': 0 }
    player.iterateObjects((thing: Thing) => {
      if (thing.isEffectivelyDead()) return
      const is = (kind: KindOfType): boolean => thing.isKindOf(kind)
      if (is(KindOfType.KINDOF_STRUCTURE)) counts[thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ? 'unfinished' : 'buildings']++
      else if (is(KindOfType.KINDOF_DOZER)) counts.builders++
      else if (is(KindOfType.KINDOF_HARVESTER)) counts.trucks++
      else if (is(KindOfType.KINDOF_AIRCRAFT)) counts.aircraft++
      else if (is(KindOfType.KINDOF_VEHICLE)) counts.vehicles++
      else if (is(KindOfType.KINDOF_INFANTRY)) counts.soldiers++
      else return
      if (is(KindOfType.KINDOF_STRUCTURE) || thing.getContainedBy()) return
      const { x, y } = thing.getPosition()!, place = `${Math.round(x / 4)},${Math.round(y / 4)}`
      if (places.get(thing.getID()) === place) {
        counts.still++
        still.add(thing.getID())
      }
      places.set(thing.getID(), place)
    }, null)
    const score = player.getScoreKeeper()!
    text.set(`${i} ${player.getSide()}`, `money ${player.getMoney()!.countMoney()}, earned ${score.getTotalMoneyEarned()}, ${Object.entries(counts).filter(([, count]) => count).map(([name, count]) => `${count} ${name}`).join(', ')}`)
  }
  return { text, still }
}
/** So many seconds on from here, and how they stand each so often */
function play(from: number, seconds: number, every: number): { all: Standing[]; sums: string } {
  const all: Standing[] = []
  places.clear()
  for (let at = 0; at <= seconds; at += every) {
    until(from + at * 30)
    all.push(standing())
  }
  return { all, sums: rust?.sums().join('\n') ?? '' }
}
function load(name: string, bytes: Uint8Array): void {
  G.TheGameLogic!.clearGameData(false)
  const info = new AvailableGameInfo()
  info.filename = name
  const inside = G.TheGameState!.getFilePathInSaveDirectory(name)
  XferDisk.files.set(inside, bytes)
  G.TheGameState!.getSaveGameInfoFromFile(inside, info.saveGameInfo)
  if (G.TheGameState!.loadGame(info) !== SaveCode.SC_OK) throw new Error('the saved game cannot be loaded')
}

const sides = values.sides.split(','), slots = Array.from({ length: 8 }, (_, i) => (i < sides.length ? `CM,${i},${sides[i]},${i},-1` : 'X'))
start(`skirmish US=1;SR=0;SC=10000;O=N;M=07maps/${values.map};MC=0;MS=0;SD=${values.seed};C=100;S=${slots.join(':')}:${values.original ? '' : 'R1:'};`)
do frame()
while (!G.TheGameLogic!.isInGame() || now() < 2)
const every = Number(values.every), on = Number(values.on)
let wrong = 0
/** Of all players together at the end of each stretch: [goes on, loaded] */
const sums: Record<string, [number, number]> = {}
const count = (one: Standing, which: 0 | 1): void => {
  for (const text of one.text.values()) for (const part of text.split(', ')) {
    const [first, second] = part.split(' '), [name, number] = Number.isNaN(Number(first)) ? [first!, Number(second)] : [second!, Number(first)]
    ;(sums[name] ??= [0, 0])[which] += number
  }
}
for (const at of values.at.split(',').map(Number)) {
  until(at * 30)
  const name = `${at}.sav`, bytes = savedGame(name).slice(), before = standing(), whole = play(at * 30, on, every), lastOfWhole = savedGame('goes-on.sav').slice()
  load(name, bytes)
  const after = standing(), again = play(at * 30, on, every)
  console.log(`saved after ${at} s, ${bytes.length} bytes`)
  for (const [who, text] of before.text) if (after.text.get(who)?.replace(/, \d+ still/, '') !== text.replace(/, \d+ still/, '')) {
    wrong++
    console.log(`  LOADED OTHERWISE ${who}: ${text}  |  ${after.text.get(who)}`)
  }
  whole.all.forEach((one, i) => {
    for (const [who, text] of one.text) console.log(`  +${String(i * every).padStart(3)} s ${who}:\n      goes on: ${text}\n      loaded:  ${again.all[i]!.text.get(who)}`)
  })
  count(whole.all.at(-1)!, 0)
  count(again.all.at(-1)!, 1)
  if (values.twice) {
    load(name, bytes)
    const third = play(at * 30, on, every)
    if (third.sums !== again.sums) wrong++
    console.log(third.sums === again.sums ? '  loaded twice: the same to the last bit' : `  LOADED TWICE, NOT THE SAME: ${third.sums.split('\n').filter((line, i) => line !== again.sums.split('\n')[i]).slice(0, 5).join('; ')}`)
  }
  load('goes-on.sav', lastOfWhole)
}
console.log(`END ${JSON.stringify(sums)}`)
process.exit(wrong ? 1 : 0)
