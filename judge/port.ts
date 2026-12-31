/**
 * Plays a recording in the port, without a screen, and writes a dump as the judge does.
 *
 *   node judge/port.ts <folder of Zero Hour, with Generals in ZH_Generals> <recording.rep> [--dump file] [--detail 77-79] [--every 30] [--from 70] [--last 100] [--fault "77 draw"]
 *   node judge/port.ts --generals <folder of Generals> <recording.rep> ...
 */
import { basename, dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GameLogicRandomValue, HeadlessGameEngine, mountFolder, playGenerals, RecorderModeType, setStringInRegistry } from '../src/engine/all.ts'
import { nodeFolder } from './disk.ts'
import { XferJudge } from './dump.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { generals: { type: 'boolean' }, dump: { type: 'string' }, detail: { type: 'string' }, every: { type: 'string' }, from: { type: 'string' }, last: { type: 'string' }, fault: { type: 'string' } } })
const [game, recording] = positionals
if (!game || !recording) throw new Error('usage: node judge/port.ts <folder of Zero Hour> <recording.rep> [--dump file] [--detail 77-79] [--every 30] [--from 70] [--last 100]')

mountFolder('', nodeFolder(resolve(game)))
if (values.generals) playGenerals()
else {
  mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
}

const start = performance.now()
const seconds = (): string => `${((performance.now() - start) / 1000).toFixed(1)} s`
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['port', '-headless'])
console.log(`engine ready after ${seconds()}`)

mountFolder(G.TheRecorder!.getReplayDir(), nodeFolder(dirname(resolve(recording))))
if (!G.TheRecorder!.playbackFile(basename(recording))) throw new Error('the recording cannot be opened')
// The order to begin lies in the message stream, which only GameEngine::update passes on. The reference puts it into the command list at once.
G.TheMessageStream!.propagateMessages()
const dump = values.dump ? new XferJudge(values.dump, values.detail, Number(values.every ?? 1), Number(values.from ?? Infinity)) : null
const last = Number(values.last ?? Infinity)
// A planted fault, as the judge's GENERALS_JUDGE_FAULT: "77 draw" draws once more, "77 move 146" moves an object a little.
const [when, what, id] = (values.fault ?? '').split(' ')
function plantFault(): void {
  if (what === 'draw') return void GameLogicRandomValue(0, 1)
  const moved = G.TheGameLogic!.findObjectByID(Number(id))
  const pos = moved?.getPosition()?.clone()
  if (!pos) return
  pos.x = Math.fround(pos.x + Math.fround(0.01))
  moved!.setPosition(pos)
}
let frames = 0
const playing = (): boolean => G.TheRecorder!.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && G.TheRecorder!.m_nextFrame !== -1
try {
  while (playing() && G.TheGameLogic!.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    G.TheGameLogic!.UPDATE()
    if (what && G.TheGameLogic!.getFrame() === Number(when)) plantFault()
    dump?.frame()
    frames++
  }
} finally {
  dump?.finish()
  console.log(`${frames} frames, the logic stands at frame ${G.TheGameLogic?.getFrame()}, after ${seconds()}`)
}
