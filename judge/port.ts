/**
 * Plays a recording in the port, or a game that nobody plays, without a screen, and writes a dump as the judge does.
 *
 *   node judge/port.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> [--dump file] [--detail 77-79] [--every 30] [--from 70] [--last 100] [--fault "77 draw"]
 *   node judge/port.ts <folder of Zero Hour> --start "mission <campaign> <mission> <level>" ...   judge/start.ts has all that a game can begin with, also a saved one
 *   node judge/port.ts --generals <folder of Generals> <recording.rep> ...
 *
 * With --speed 1000 a line for each 1000 frames says how long they took, and --profile 12000-14000:out.cpuprofile writes the processor profile of these frames.
 * With --slow 16 as well, each frame that takes the processor longer than 16 ms is named with what it spent its time on, and at the end what the frames have together: judge/slow.ts.
 * With --save 100,500 --to <folder> the game is saved at the end of these frames, as <folder>/100.sav and so on. --record <file.rep> keeps what the port has recorded. --client adds to the dump what the client puts into a saved game,
 * --client-draws how many random numbers it has drawn.
 * --orders <file> gives the player of a mission the orders that judge/orders.ts --mission has written.
 * --scripts 15:40 runs every script of the map, one in 15 frames, beginning with the 40th: judge/scripts.ts.
 * --view gives the game a camera, which its scripts move: judge/view.ts.
 * --maps maps lets a skirmish be played on the maps in that folder too, each in a folder with its name: those of tools/maps.ts.
 * --user-maps does the same with maps of a player: a recording asks for them by the name of their folder.
 * --sums <file> writes a line "frame checksum" for each checksum of a recording's game that the port makes, - prints it: judge/retail.ts.
 * --turns, --parts, --holes and --deeds leave parts of the engine out, to compare one that is not whole yet: judge/holes.ts.
 * --trace <file> writes each script that is asked and what it says, and each action that is done: judge/rustscripts.ts.
 * --rust 4 lets the engine in Rust play, with four threads, as ?rust does in a page: after `rust/x wasm web`. Of a recording of its own it says whether all checksums came out again. --game FILE keeps the game for `rust/x run line again FILE`.
 * --income <file> counts what each army lives on besides its supplies: judge/income.ts.
 * --watch <file> writes down who stands where, shoots at whom and was ordered what, each second of the game: judge/watch.ts.
 * --beside <file> writes what a saved game that is loaded does not say of its map: src/rust/beside.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GAME_REPLAY, GAME_SKIRMISH, GameInfoToAsciiString, GameLogicRandomValue, GlobalDataFile, HeadlessGameEngine, mountFolder, ParseAsciiStringToGameInfo, playGenerals, RecorderModeType, SaveCode, SaveFileType, setStringInRegistry, SkirmishGameInfo, Version, XferDisk } from '../src/engine/all.ts'
import { BESIDE, written } from '../src/rust/beside.ts'
import type { RustLogic } from '../src/rust/logic.ts'
import { nodeFolder, textFile } from './disk.ts'
import { XferJudge } from './dump.ts'
import { makeHoles } from './holes.ts'
import { Income } from './income.ts'
import { mountMaps } from './maps.ts'
import { Speed } from './speed.ts'
import { runScript, scriptsRun, traceScripts } from './scripts.ts'
import { giveOrders, recordMission, start as begin } from './start.ts'
import { giveView, updateView, viewState } from './view.ts'
import { Watch } from './watch.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean' }, maps: { type: 'string' }, 'user-maps': { type: 'string' }, sums: { type: 'string' }, dump: { type: 'string' }, detail: { type: 'string' }, every: { type: 'string' }, from: { type: 'string' }, last: { type: 'string' }, fault: { type: 'string' },
  start: { type: 'string' }, save: { type: 'string' }, to: { type: 'string' }, record: { type: 'string' }, client: { type: 'boolean' }, 'client-draws': { type: 'boolean' }, view: { type: 'boolean' }, orders: { type: 'string' }, scripts: { type: 'string' }, speed: { type: 'string' }, profile: { type: 'string' }, slow: { type: 'string' },
  turns: { type: 'string' }, parts: { type: 'string' }, holes: { type: 'string' }, deeds: { type: 'string' }, beside: { type: 'string' }, trace: { type: 'string' }, rust: { type: 'string' }, game: { type: 'string' }, income: { type: 'string' }, watch: { type: 'string' } } })
const [game, recording] = positionals
const what = values.start ?? (recording ? `replay ${recording}` : '')
if (!game || !what) throw new Error('usage: node judge/port.ts <folder of Zero Hour> <recording.rep> | --start "<what>" [--dump file] [--detail 77-79] [--every 30] [--from 70] [--last 100]')

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents' // As in the page. Without it the game's own maps would be the player's, and maps that it reads again give their names numbers.
mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}

if (values.maps) mountMaps(values.maps)
if (values['user-maps']) mountFolder(`C:\\Documents\\Command and Conquer Generals ${values.generals ? '' : 'Zero Hour '}Data\\Maps`, nodeFolder(resolve(values['user-maps'])))

const start = performance.now()
const seconds = (): string => `${((performance.now() - start) / 1000).toFixed(1)} s`
// WinMain.cpp
G.TheVersion = new Version()
G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
if (values.view) giveView()
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
let rust: RustLogic | null = null
if (values.rust) {
  const { rustLogic } = await import('../tools/rust/node-logic.ts')
  rust = await rustLogic(values.generals ? [resolve(game)] : [resolve(game), resolve(game, 'ZH_Generals')], Number(values.rust))
  engine.m_logicElsewhere = rust
}
engine.init_int_char(2, ['port', '-headless'])
console.log(`engine ready after ${seconds()}`)

begin(what)
// The order to begin lies in the message stream, which only GameEngine::update passes on. The reference puts it into the command list at once.
G.TheMessageStream!.propagateMessages()
if (values.record && /^(mission|map) /.test(what)) recordMission()
if (values.orders) giveOrders(values.orders)
const dump = values.dump ? new XferJudge(textFile(values.dump), values.detail, Number(values.every ?? 1), Number(values.from ?? Infinity), values.client, values['client-draws'], values.view ? viewState : null) : null
const deeds = values.deeds ? textFile(values.deeds) : undefined
if (values.turns || values.parts || values.holes) makeHoles({ turns: values.turns, parts: values.parts, holes: values.holes, out: deeds }, () => G.TheGameLogic!.isInGame() && (what.startsWith('load ') || G.TheGameLogic!.getFrame() > 0))
if (values.trace) { const write = textFile(values.trace); traceScripts(line => write(`${line}\n`)) }
const sums = values.sums === '-' ? (line: string) => void process.stdout.write(line) : values.sums ? textFile(values.sums) : undefined
const speed = values.speed ? new Speed(Number(values.speed), values.profile, values.slow) : null
const last = Number(values.last ?? Infinity)
const income = values.income ? new Income(textFile(values.income)) : null
const watch = values.watch ? new Watch(textFile(values.watch)) : null
// A planted fault, as the judge's GENERALS_JUDGE_FAULT: "77 draw" draws once more, "77 move 146" moves an object a little.
const [when, fault, id] = (values.fault ?? '').split(' ')
function plantFault(): void {
  if (fault === 'draw') return void GameLogicRandomValue(0, 1)
  const moved = G.TheGameLogic!.findObjectByID(Number(id))
  const pos = moved?.getPosition()?.clone()
  if (!pos) return
  pos.x = Math.fround(pos.x + Math.fround(0.01))
  moved!.setPosition(pos)
}
const saves = new Set((values.save ?? '').split(',').filter(Boolean).map(Number))
function save(frame: number): void {
  const name = `${frame}.sav`
  // A file of a recording says nothing of who plays, so nobody could load it. It goes on as a skirmish with the same players.
  const logic = G.TheGameLogic!, mode = logic.getGameMode(), info = G.TheSkirmishGameInfo
  if (mode === GAME_REPLAY) {
    G.TheSkirmishGameInfo = new SkirmishGameInfo()
    G.TheSkirmishGameInfo.init()
    ParseAsciiStringToGameInfo(G.TheSkirmishGameInfo, GameInfoToAsciiString(G.TheRecorder!.m_gameInfo))
    logic.setGameMode(GAME_SKIRMISH)
  }
  const result = G.TheGameState!.saveGame(name, `frame ${frame}`, SaveFileType.SAVE_FILE_TYPE_NORMAL)
  logic.setGameMode(mode)
  G.TheSkirmishGameInfo = info
  if (result !== SaveCode.SC_OK) throw new Error(`frame ${frame} cannot be saved`)
  mkdirSync(values.to ?? '.', { recursive: true })
  writeFileSync(join(values.to ?? '.', name), XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory(name))!)
}
let frames = 0
let played: Uint8Array | null = null
const replay = what.startsWith('replay ')
const playing = (): boolean => replay ? G.TheRecorder!.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder!.m_nextFrame !== 0xffffffff : frames === 0 || G.TheGameLogic!.isInGame()
try {
  // A saved game begins with the state in which it was loaded.
  if (what.startsWith('load ')) {
    dump?.frame()
    if (values.beside) {
      writeFileSync(values.beside, written(BESIDE))
      G.TheWritableGlobalData!.m_clientRetaliationModeEnabled = false // No saved game has it, and the Rust engine has nobody here who orders it anew.
    }
    const frame = G.TheGameLogic!.getFrame()
    if (saves.delete(frame)) save(frame)
  }
  while (playing() && G.TheGameLogic!.getFrame() <= last) {
    speed?.begin()
    // In the last round of a recording the game is cleared away.
    if (values.game && rust?.isPlaying) played = rust.history()
    G.TheGameClient!.updateHeadless()
    if (values.view && G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() > 0) updateView()
    if (values.scripts && G.TheGameLogic!.isInGame()) runScript(values.scripts)
    if (!replay || rust) G.TheMessageStream!.propagateMessages() // The page does it in each round, and by this way its own checksum comes to be compared with that of the recording.
    ;(engine.m_logicElsewhere ?? G.TheGameLogic!).UPDATE()
    if (speed) await speed.end()
    const frame = G.TheGameLogic!.getFrame()
    if (fault && frame === Number(when)) plantFault()
    dump?.frame()
    income?.frame()
    watch?.frame()
    if (sums && G.TheGameInfo && (frame - 1) % G.TheGameInfo.getCRCInterval() === 0) sums(`${frame - 1} ${(G.TheGameLogic!.m_CRC >>> 0).toString(16)}\n`)
    frames++
    if (saves.delete(frame)) save(frame)
  }
} finally {
  dump?.finish()
  await speed?.finish()
  console.log(`${frames} frames, the logic stands at frame ${G.TheGameLogic?.getFrame()}, after ${seconds()}`)
  if (scriptsRun()) console.log(scriptsRun())
  if (replay) console.log(G.TheRecorder!.m_crcInfo?.sawCRCMismatch() ? 'the checksums are not those of the recording' : 'the checksums are those of the recording')
}
if (values.record) {
  G.TheRecorder!.stopRecording()
  writeFileSync(values.record, XferDisk.files.get(`${G.TheRecorder!.getReplayDir()}${G.TheRecorder!.getLastReplayFileName()}${G.TheRecorder!.getReplayExtention()}`)!)
}
if (values.game && played) writeFileSync(values.game, played)
