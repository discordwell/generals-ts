// Plays again what a player has handed over with F10: src/browser/page/fault.ts writes the file.
//
// THESE FILES HOLD A PICTURE AND TEXTS OF THE GAME. They never go into the repository, nor does anything that this tool takes out of them. Git ignores *.fault, and .audit/.
//
//   node tools/fault.ts FILE.fault FOLDER [options]
//
// FOLDER holds Zero Hour, with Generals in ZH_Generals, or Generals for a fault in the first game. Without options the game runs here without a screen up to where the file ends, and the tool says
// in which frame it has parted from the page's, or which exception came, or where it hangs. After an error or a silence it goes on for ten seconds of the game, since the round that broke is not in the file.
//   --game N          another game than the last one of the page. The list has their numbers
//   --look            says what is in the file, and plays nothing
//   --out FOLDER      where the picture goes, .audit/fault if it is not said

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import { gunzipSync } from 'node:zlib'
import { fromBase64, type FaultFile, type Log } from '../src/browser/page/faultfile.ts'

/** Rounds behind the end of the file when the worker had stopped or fallen silent. */
const BEHIND = 300
/** Seconds after which a round will never end. */
const HANGS = 60

const Modes = ['mission', 'network', 'skirmish', 'recording', 'battle behind the menu', 'internet', 'nothing']

function describe(file: FaultFile): void {
  const { details, browser } = file
  console.log(`${file.time}, program ${file.program}, by the ${file.reason}${file.isGenerals ? ', the first game' : ''}`)
  console.log(`${browser.name}, ${details?.graphics || 'graphics card unknown'}, picture ${details?.width}x${details?.height}`)
  console.log(`settings of the page: ${JSON.stringify(browser.settings)}`)
  if (details) {
    const times = details.times.toSorted((a, b) => a - b)
    console.log(`milliseconds of a frame: middle ${times[times.length >> 1] ?? '-'}, longest ${times.at(-1) ?? '-'}${details.memory === null ? '' : `, memory ${Math.round(details.memory / 1e6)} MB`}`)
    if (details.selected.length > 0) console.log(`selected: ${details.selected.map(({ id, name }) => `${name} ${id}`).join(', ')}`)
  }
  for (const text of file.said) console.log(`  ${text}`)
  if (file.error) console.log(`${file.error.message}\n${file.error.details}`)
  file.games.forEach(({ begin, end, orders }, i) => {
    const { camera } = end
    const what = begin.kind === 'load' ? 'saved game' : Modes[begin.mode]
    console.log(`game ${i}: ${what} ${begin.kind === 'load' ? '' : begin.pendingFile || begin.mapName}, ${end.rounds} rounds up to frame ${end.frame}, ${orders.length} orders${
      camera ? `, camera at ${camera.x.toFixed(0)}, ${camera.y.toFixed(0)}` : ''}`)
  })
}

/** The engine without a screen, as judge/port.ts starts it. */
async function startEngine(folder: string, isGenerals: boolean): Promise<typeof import('../src/engine/all.ts')> {
  const Engine = await import('../src/engine/all.ts')
  const { nodeFolder } = await import('../judge/disk.ts')
  const { G } = Engine
  Engine.mountFolder('', nodeFolder(resolve(folder)))
  if (isGenerals) Engine.playGenerals()
  else {
    Engine.mountFolder('ZH_Generals', nodeFolder(resolve(folder, 'ZH_Generals')))
    Engine.setStringInRegistry('HKEY_LOCAL_MACHINE', Engine.GENERALS_REGISTRY_PATH, 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Engine.Version()
  G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = new Engine.HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['fault', '-headless'])
  return Engine
}

/** Another thread looks at the number of the round. When it stands still, it stops the engine and says where it is. */
function watchForHanging(): Int32Array {
  const round = new Int32Array(new SharedArrayBuffer(4))
  new Worker(`
    const { workerData: { round, seconds } } = require('node:worker_threads')
    const { Session } = require('node:inspector')
    const { writeSync } = require('node:fs')
    let last = -1, since = Date.now()
    setInterval(() => {
      if (round[0] !== last) return void ([last, since] = [round[0], Date.now()])
      if (Date.now() - since < seconds * 1000) return
      since = Infinity
      const session = new Session()
      session.connectToMainThread()
      session.on('Debugger.paused', ({ params }) => {
        writeSync(1, 'It hangs in round ' + last + ':\\n' + params.callFrames.slice(0, 25).map(({ functionName, url, location }) => '    at ' + (functionName || '(no name)') + ' ' + url.split('/').at(-1) + ':' + (location.lineNumber + 1)).join('\\n') + '\\n')
        process.kill(process.pid, 'SIGKILL')
      })
      session.post('Debugger.enable')
      session.post('Debugger.pause')
    }, 1000)`, { eval: true, workerData: { round, seconds: HANGS } }).unref()
  return round
}

async function play(file: FaultFile, log: Log, folder: string): Promise<boolean> {
  const { CRC_RECALC, G } = await startEngine(folder, file.isGenerals)
  const { Replay } = await import('../src/browser/page/faultplay.ts')
  const replay = new Replay(log)
  const hasStopped = log === file.games.at(-1) && (file.reason === 'error' || file.reason === 'silence')
  const last = log.end.rounds + (hasStopped ? BEHIND : 0)
  const hanging = watchForHanging()
  try {
    while (replay.rounds < last && !replay.parting) {
      hanging[0] = replay.rounds
      G.TheGameClient!.updateHeadless()
      G.TheMessageStream!.propagateMessages()
      G.TheGameLogic!.UPDATE()
      if (replay.rounds !== log.end.rounds) continue
      const frame = G.TheGameLogic!.getFrame()
      const crc = log === file.games.at(-1) ? file.details?.crc ?? null : null
      const isSame = frame === log.end.frame && (crc === null || crc === G.TheGameLogic!.getCRC(CRC_RECALC) >>> 0)
      console.log(isSame ? `${replay.rounds} rounds up to frame ${frame}: the same as in the page.` : `It stands at frame ${frame} at the end and the page at ${log.end.frame}${frame === log.end.frame ? ', with another checksum' : ''}.`)
      if (!isSame) return false
    }
  } catch (error) {
    console.log(`An exception in round ${replay.rounds}, frame ${G.TheGameLogic!.getFrame()}: ${error instanceof Error ? error.stack : error}`)
    return true
  }
  if (replay.parting) console.log(`Here and the page part in round ${replay.parting.round}, frame ${replay.parting.frame}: ${replay.parting.what} differ.`)
  else if (hasStopped) console.log(`Nothing has stopped it in ${BEHIND} rounds more: the error does not come from the simulation.`)
  return replay.parting === null
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { game: { type: 'string' }, look: { type: 'boolean' }, out: { type: 'string', default: '.audit/fault' } } })
const [path, folder] = positionals
if (!path || (!folder && !values.look)) throw new Error('usage: node tools/fault.ts FILE.fault FOLDER [options], see the head of this file')
const file = JSON.parse(gunzipSync(readFileSync(path)).toString()) as FaultFile
if (file.form !== 1) throw new Error('this file is of another form')
describe(file)
mkdirSync(values.out, { recursive: true })
if (file.picture !== '') writeFileSync(join(values.out, 'theirs.png'), fromBase64(file.picture))
if (!values.look) {
  const log = file.games.at(Number(values.game ?? -1))
  if (!log) throw new Error('there is no such game in the file')
  process.exit((await play(file, log, folder!)) ? 0 : 1)
}
