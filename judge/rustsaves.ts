/**
 * Saved games of the engine in Rust, as the page has them, without a page: computers play, again and again the game is saved and loaded, and goes on from what was loaded. Each block of the file has to be read to its end and not
 * further, and behind the loading everybody has to be there as before.
 *
 *   FAST=1 rust/x wasm web && node judge/rustsaves.ts <folder of Zero Hour, with Generals in ZH_Generals> [--sides 2,3] [--map "tournament desert"] [--level H] [--last 54000] [--every 900] [--original] [--keep FOLDER] [--states FOLDER]
 *
 * --balance FILE: with a balance set or the events of a pack (docs/balance.md).
 * --sides: two of the twelve armies by their numbers, 2 to 13; "all" plays six games in which each of them is once. --keep: a file that is not read right is kept there. Nothing of it may go into the repository.
 * --states: Rust's whole state before each saving and behind the loading. `rust/x run line loaded FOLDER/900-before FOLDER/900-after` names each field that is another one then.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { AvailableGameInfo, G, GlobalDataFile, HeadlessGameEngine, KindOfType, mountFolder, REPAIRS, SaveCode, SaveFileType, setStringInRegistry, Snapshot, Version, XferDisk, XferLoad } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { listOfFile } from './balances.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  sides: { type: 'string', default: 'all' }, map: { type: 'string', default: 'tournament desert' }, level: { type: 'string', default: 'H' }, last: { type: 'string', default: '27000' }, every: { type: 'string', default: '900' },
  original: { type: 'boolean', default: false }, balance: { type: 'string' }, seed: { type: 'string', default: '1' }, keep: { type: 'string' }, states: { type: 'string' },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/rustsaves.ts <folder of Zero Hour>, see the head of this file') })())

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = engine.m_logicElsewhere = await rustLogic([game, join(game, 'ZH_Generals')], 1)
engine.init_int_char(2, ['port', '-headless'])
const logic = G.TheGameLogic!, state = G.TheGameState!

/** The blocks that are being read, the innermost last. */
const open: { from: number; size: number; whose: string }[] = []
/** By what is wrong: how often, and where first. */
const wrong = new Map<string, { count: number; first: string }>()
let where = ''
function note(what: string): void {
  const known = wrong.get(what)
  if (known) return void known.count++
  wrong.set(what, { count: 1, first: where })
  console.log(`  ${where}: ${what}`)
}
const { beginBlock, xferSnapshot } = XferLoad.prototype, placeOf = (xfer: XferLoad): number => xfer.m_fileFP!.position
XferLoad.prototype.beginBlock = function () {
  const size = beginBlock.call(this)
  open.push({ from: placeOf(this), size, whose: '' })
  return size
}
XferLoad.prototype.endBlock = function () {
  const { from, size, whose } = open.pop()!, read = placeOf(this) - from
  if (read !== size) note(`${whose} has ${size} bytes, and ${read} are read${open.length > 0 ? `, in ${open.at(-1)!.whose}` : ''}`)
}
XferLoad.prototype.xferSnapshot = function (snapshot: Snapshot | null) {
  const block = open.at(-1)
  if (block && snapshot && block.whose === '') block.whose = snapshot.constructor.name
  xferSnapshot.call(this, snapshot)
}

const MAY_CHANGE = 5
/** Everybody, by his number. What goes in the very next frame anyway is not among them. */
function everybody(): Map<number, string> {
  const things = new Map<number, string>()
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (!it.isEffectivelyDead() && !it.isKindOf(KindOfType.KINDOF_PROJECTILE)) things.set(it.getID(), it.getTemplate()!.getName())
  return things
}
const moneyOfAll = (): string => Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!.getMoney().countMoney()).join()
function frame(): void {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  rust.UPDATE()
}
/** What `rust/x run line loaded A B` holds against each other. */
function writeState(when: string): void {
  if (!values.states) return
  mkdirSync(values.states, { recursive: true })
  const name = join(values.states, `${logic.getFrame()}-${when}`)
  writeFileSync(`${name}.game`, rust.history())
  writeFileSync(`${name}.state`, rust.state())
}
function again(): void {
  const before = everybody(), money = moneyOfAll(), count = wrong.size
  if (state.saveGame('judge.sav', 'judge', SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) return note('it cannot be saved')
  writeState('before')
  const path = state.getFilePathInSaveDirectory('judge.sav'), file = XferDisk.files.get(path)!.slice(), info = new AvailableGameInfo()
  info.filename = 'judge.sav'
  state.getSaveGameInfoFromFile(path, info.saveGameInfo)
  open.length = 0
  const code = state.loadGame(info)
  if (values.states && code === SaveCode.SC_OK) {
    // Else Rust takes the game over in the first frame.
    rust['begin'](logic)
    writeState('after')
  }
  if (code === SaveCode.SC_OK) {
    if (moneyOfAll() !== money) note('the money is another')
    // What loading makes here beside the things of the file, such as a second turret, goes with the first frame of Rust.
    frame()
    const after = everybody()
    // In one frame somebody may be born or die anyway. And behind loading a computer's scripts are all asked at once, so a plane may come with all who will jump out of it.
    const sits = (id: number): boolean => logic.findObjectByID(id)?.getContainedBy() != null
    const gone = [...before].filter(([id]) => !after.has(id)), born = [...after].filter(([id]) => !before.has(id) && !sits(id))
    for (const [what, all] of [['gone', gone], ['new', born]] as const) if (all.length > MAY_CHANGE) for (const [, name] of all) note(`${name} is ${what}`)
    for (const line of rust.differences()) note(`the twin of ${after.get(Number(/^\d+/.exec(line)?.[0])) ?? 'somebody'} is another: ${line.replace(/[-\d.]+/g, '#')}`)
  } else note(`it does not load: ${code}`)
  if (wrong.size > count && values.keep) {
    mkdirSync(values.keep, { recursive: true })
    writeFileSync(join(values.keep, `${where.replace(/\W+/g, '-')}.sav`), file)
  }
  if (code !== SaveCode.SC_OK) throw new Error('the game has gone')
}

const pairs = values.sides === 'all' ? [[2, 3], [4, 5], [6, 7], [8, 9], [10, 11], [12, 13]] : [values.sides.split(',').map(Number)]
let saves = 0
for (const [a, b] of pairs) {
  const began = performance.now()
  start(`skirmish US=1;M=07maps/${values.map};MC=0;MS=0;SD=${values.seed};C=100;SR=0;SC=50000;O=N;S=C${values.level},1,${a},0,-1:C${values.level},2,${b},1,-1:X:X:X:X:X:X:${values.original ? '' : `R1:F${REPAIRS}:`}${values.balance ? listOfFile(values.balance) : ''};`)
  G.TheMessageStream!.propagateMessages()
  const levels = new Set<number>()
  try {
    do {
      frame()
      const now = logic.getFrame()
      where = `${a} against ${b}, frame ${now}`
      if (now < 30 || now % Number(values.every) !== 0) continue
      for (let it = logic.getFirstObject(); it; it = it.getNextObject()) levels.add(it.getVeterancyLevel())
      again()
      saves++
    } while (logic.getFrame() < Number(values.last) && logic.isInGame())
  } catch (error) { note(String((error as Error).stack).slice(0, 600)) }
  console.log(`${where}: in ${((performance.now() - began) / 1000).toFixed(0)} s, with the levels ${[...levels].sort().join()}`)
  if (logic.isInGame()) logic.clearGameData(false)
}
console.log(`${saves} times saved and loaded: ${wrong.size === 0 ? 'all as it was' : `${wrong.size} things are wrong`}`)
for (const [what, { count, first }] of [...wrong].sort(([, a], [, b]) => b.count - a.count)) console.log(`  ${count} times, first ${first}: ${what}`)
process.exit(wrong.size === 0 ? 0 : 1)
