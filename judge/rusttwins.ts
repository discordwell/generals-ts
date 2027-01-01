/**
 * The client of the engine in TypeScript over the one in Rust, as the page has them (src/rust/logic.ts), without a page: computers play, and the twins are held against the things in Rust.
 *
 *   FAST=1 rust/x wasm web && node judge/rusttwins.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;M=07maps/...;S=..." [--last 9000] [--every 30] [--threads 2] [--who 8710]
 *
 * --every: in which frames they are compared. --who: says when the thing with this number comes and goes at the page, and from where. --save 1800: in that frame the game is saved, goes on for ten seconds, and is loaded again.
 * --slow 300-1200: between these frames the machine is too slow for 60 steps a second, and the game goes on with 30 (src/rust/steps.ts)
 * --told 6: the client hears only of one in six frames at most, by chance, as on a machine that is late (GameEngine.updateLogic). --counts says how often each sound, effect, voice and line was asked for: with --told 6 and without it has to be the same.
 * --apart 4: the rules have a thread and a clock of their own, a frame in each 4 ms, and the client hears of them when it has time, as in the page. It ends some frames behind --last and says where.
 *   node judge/rusttwins.ts <folder> --many 64 [--map Meridian] [--seat 40] [--seed 1] ...      instead of --start: so many, everybody against everybody, and number 40 is the one who sits here
 * --from FILE: goes on from a state that `rust/x run line again "SETTINGS" steps=54000 state=FILE` has written of the same settings (--many says them at its beginning): so one is in the thirtieth minute of a match without waiting for it
 */
import './formany.ts'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { AvailableGameInfo, Drawable, FXList, G, GlobalDataFile, HeadlessGameEngine, KEYNAME, mountFolder, type Object as Thing, REPAIRS, SaveCode, SaveFileType, setStringInRegistry, Version, XferDisk } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string', default: '' }, last: { type: 'string', default: '9000' }, every: { type: 'string', default: '30' }, threads: { type: 'string', default: '1' }, who: { type: 'string' }, save: { type: 'string' }, from: { type: 'string' }, slow: { type: 'string', default: '' }, told: { type: 'string', default: '1' }, counts: { type: 'boolean', default: false }, apart: { type: 'string' },
  many: { type: 'string' }, map: { type: 'string', default: 'Meridian' }, seat: { type: 'string', default: '1' }, seed: { type: 'string', default: '1' },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/rusttwins.ts <folder of Zero Hour> --start "skirmish ..."') })())

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = await rustLogic([game, join(game, 'ZH_Generals')], Number(values.threads), undefined, values.apart !== undefined)
engine.init_int_char(2, ['port', '-headless'])
const everybody = Array.from({ length: Number(values.many ?? 0) }, (_, at) => (at + 1 === Number(values.seat) ? `HPlayer,0,0,TT,-1,-1,${at},-1,1` : `C${at % 2 ? 'M' : 'H'},-1,-1,${at},-1`))
const settings = `US=1;M=07maps/${values.map};MC=0;MS=0;SD=${values.seed};C=100;SR=0;SC=10000;O=N;S=${everybody.join(':')}${':X'.repeat(64 - everybody.length)}:R1:F${REPAIRS}:;`
if (everybody.length > 0) console.log(settings)
start(everybody.length === 0 ? values.start : `skirmish ${settings}`)
G.TheMessageStream!.propagateMessages()

const logic = G.TheGameLogic!
if (values.who) {
  const say = (what: string, it: Thing | null): void => {
    if (it && it.getID() === Number(values.who)) console.log(`frame ${logic.getFrame()}: ${it.getTemplate()!.getName()} ${what}${new Error().stack!.split('\n').slice(3, 9).join('\n')}`)
  }
  for (const name of ['addObjectToLookupTable', 'removeObjectFromLookupTable', 'destroyObject'] as const) {
    const act = logic[name]
    logic[name] = it => {
      say(name, it)
      act.call(logic, it)
    }
  }
}
/** What a loaded game has to bring back */
const stands = (): { things: number; money: string; seen: number } => {
  let things = 0
  for (let it = logic.getFirstObject(); it; it = it.getNextObject()) things++
  const players = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, at) => G.ThePlayerList!.getNthPlayer(at)!), here = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
  return { things, money: players.map(player => player.getMoney().countMoney()).join(' '), seen: G.ThePartitionManager!.m_cells.filter(cell => cell.getShroudStatusForPlayer(here) === 0).length }
}
let saved: ReturnType<typeof stands> | null = null
function saveOrLoad(frame: number): void {
  const at = Number(values.save)
  if (frame === at && !saved) {
    saved = stands()
    const code = G.TheGameState!.saveGame('twins.sav', 'twins', SaveFileType.SAVE_FILE_TYPE_NORMAL)
    console.log(`frame ${frame}: saved (code ${code}), ${JSON.stringify(saved)}`)
  }
  if (frame !== at + 300 || !saved) return
  const info = new AvailableGameInfo()
  info.filename = 'twins.sav'
  G.TheGameState!.getSaveGameInfoFromFile(G.TheGameState!.getFilePathInSaveDirectory('twins.sav'), info.saveGameInfo)
  const code = G.TheGameState!.loadGame(info)
  const ui = G.TheInGameUI!, { message_AsciiString: say } = ui
  let fallen = 0
  ui.message_AsciiString = (...words) => {
    if (words[0] === 'GUI:PlayerHasBeenDefeated') fallen++
    say.apply(ui, words)
  }
  G.TheGameClient!.updateHeadless()
  rust.UPDATE()
  Object.assign(ui, { message_AsciiString: say })
  console.log(`${fallen} are said to be beaten behind the load`)
  const now = stands(), isSame = code === SaveCode.SC_OK && Math.abs(now.things - saved.things) < 20 && Math.abs(now.seen - saved.seen) < 50 && logic.getFrame() < at + 10
  console.log(`frame ${logic.getFrame()}: loaded (code ${code}), ${JSON.stringify(now)}${isSame ? '' : ': THAT IS ANOTHER GAME'}`)
  if (!isSame) {
    different++
    mkdirSync('.audit', { recursive: true })
    writeFileSync('.audit/twins.sav', XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory('twins.sav'))!)
  }
  saved = null
  values.save = 'done'
}
/** How often something was to be seen or heard, by what it is */
const counts = new Map<string, number>()
if (values.counts) {
  // On a machine that is busy the game would go on with 30 steps, sooner or later, and be another one.
  Object.defineProperty(rust, 'says', { get: () => null, set() {} })
  const count = (what: string): void => void counts.set(what, (counts.get(what) ?? 0) + 1), audio = G.TheAudio!, ui = G.TheInGameUI!, eva = G.TheEva!, { addAudioEvent } = audio, { message } = ui, { setShouldPlay } = eva, { doFXObj, doFXPos } = FXList
  audio.addAudioEvent = event => (count(`sound ${event?.getEventName()}`), addAudioEvent.call(audio, event))
  ui.message = (...words) => (count(`line ${words.join(' ')}`), message.apply(ui, words))
  eva.setShouldPlay = what => (count(`voice ${what}`), setShouldPlay.call(eva, what))
  const nameOf = (list: FXList | null): string => list ? KEYNAME([...G.TheFXListStore!.m_fxmap].find(([, it]) => it === list)?.[0] ?? 0) : 'none'
  FXList.doFXObj = (list, ...words) => (count(`effect ${nameOf(list)}`), doFXObj(list, ...words))
  const { handleWeaponFireFX } = Drawable.prototype
  Drawable.prototype.handleWeaponFireFX = function (slot, barrel, fx, ...words) { return count(`shot ${nameOf(fx)}`), handleWeaponFireFX.call(this, slot, barrel, fx, ...words) }
  FXList.doFXPos = (list, ...words) => (count(`effect ${nameOf(list)}`), doFXPos(list, ...words))
}
/** So many frames more until the client is told again. By a sum and not by chance: the same each time */
let untold = 0, chance = 1
function isUntold(): boolean {
  if (untold === 0) untold = (chance = chance * 16807 % 2147483647) % Number(values.told) + 1
  return --untold > 0
}
let different = 0
const [from, until] = values.slow.split('-').map(Number)
const began = performance.now()
let looked = 0
do {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  if (values.apart && rust.goes(Number(values.apart))) {
    // Sometimes the client is busy for longer.
    await new Promise(done => setTimeout(done, (chance = chance * 16807 % 2147483647) % 20))
    rust.news()
    const frame = logic.getFrame()
    if (values.save) saveOrLoad(Math.floor(frame / 50) * 50)
    if (frame - looked < Number(values.every)) continue
    looked = frame
    const found = rust.differences()
    if (found.length > 0 && different++ < 20) console.log(`frame ${logic.getFrame()}: ${found.length} are not the same: ${found.slice(0, 5).join('; ')}`)
    continue
  }
  rust.least = logic.getFrame() >= from! && logic.getFrame() < until! ? 24 : 0
  const { steps } = rust, isFollowed = isUntold()
  rust.UPDATE(isFollowed)
  if (rust.steps !== steps) console.log(`frame ${logic.getFrame()}: ${rust.steps} steps a second`)
  if (values.from && logic.getFrame() > 2) {
    rust.goOn(new Uint8Array(readFileSync(values.from)))
    values.from = undefined
    console.log(`goes on from frame ${logic.getFrame()}, ${JSON.stringify(stands())}`)
  }
  if (values.save) saveOrLoad(logic.getFrame())
  if (isFollowed || logic.getFrame() < 3 || logic.getFrame() % Number(values.every) >= Number(values.told)) continue
  const found = rust.differences()
  if (found.length > 0 && different++ < 20) console.log(`frame ${logic.getFrame()}: ${found.length} are not the same: ${found.slice(0, 5).join('; ')}`)
} while (logic.getFrame() < Number(values.last) && logic.isInGame())
rust.catchUp()
for (const [what, count] of [...counts].sort(([a], [b]) => (a < b ? -1 : 1))) console.log(`${count}\t${what}`)
console.log(`${logic.getFrame()} frames in ${((performance.now() - began) / 1000).toFixed(0)} s: ${different === 0 ? 'the twins are always as Rust has them' : `in ${different} frames somebody is another`}`)
process.exit(different === 0 ? 0 : 1)
