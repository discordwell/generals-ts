// Plays the game of a fault again in Node: tools/fault.ts.

import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { Worker } from 'node:worker_threads'
import type { FaultFile, Log } from '../src/browser/page/faultfile.ts'
import { type Draw, Replay, type Watched } from '../src/browser/page/faultplay.ts'
import type { States } from '../src/browser/page/faultstate.ts'
import { installDirect3D } from '../src/browser/d3d8.ts'
import {
  Clock, CRC_RECALC, G, GENERALS_REGISTRY_PATH, GlobalDataFile, HeadlessGameEngine, mountFolder, playGenerals, setStringInRegistry, Snapshot, SnapshotType, Version, Win32GameEngine, WinMainFile, type Xfer, XferDisk, type XferLoad, XferMode,
} from '../src/engine/all.ts'
import { nodeFolder } from '../judge/disk.ts'
import { IdleCard } from './idlecard.ts'
import { idleFonts } from './idlefonts.ts'

/** Rounds behind the end of the file when the worker had stopped or fallen silent. */
const BEHIND = 300
/** Seconds after which a round will never end. */
const HANGS = 60

export interface Played {
  isSame: boolean
  /** Where it parted, and the random numbers of that round. */
  round: number | null
  draws: Draw[]
  states: States
  /** What Recorder.cpp has written of it: a skirmish, and in the first game also a mission. */
  recording: Uint8Array | null
}

/**
 * A run without a screen leaves the block of the ground in a saved game out, as the reference does. The simulation needs the heights in it: buildings have made the ground even.
 * Where waves of a flood stand before them they are left out.
 */
class Heights extends Snapshot {
  override crc(): void {}
  override loadPostProcess(): void {}
  override xfer(xfer: Xfer): void {
    if (xfer.getXferMode() !== XferMode.XFER_LOAD) return
    const file = (xfer as XferLoad).m_fileFP!
    const start = file.position
    file.seek(start - 4)
    const size = xfer.beginBlock()
    const bytes = new DataView(file.data.buffer, file.data.byteOffset + start, size)
    const [HAS_WAVES, COUNT, FIRST] = [2, 3, 7] // Behind the versions of the block and of its base class.
    if (bytes.getUint8(HAS_WAVES) === 0) G.TheTerrainVisual!.getLogicHeightMap()!.getDataPtr()!.set(file.data.subarray(start + FIRST, start + FIRST + bytes.getInt32(COUNT, true)))
    file.seek(start + size)
  }
}

/** Without a screen, as judge/port.ts, or with the page's whole client and a graphics card that does nothing. Gives the function for one round. */
function startEngine(folder: string, isGenerals: boolean, hasClient: boolean): () => void {
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents' // As in the page, for maps of the player's own.
  const inside = resolve(folder, 'ZH_Generals')
  mountFolder('', nodeFolder(isGenerals && existsSync(inside) ? inside : resolve(folder)))
  if (isGenerals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(inside))
    setStringInRegistry('HKEY_LOCAL_MACHINE', GENERALS_REGISTRY_PATH, 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  if (!hasClient) {
    const engine = new HeadlessGameEngine()
    G.TheGameEngine = engine
    engine.init_int_char(2, ['fault', '-headless'])
    G.TheGameState!.addSnapshotBlock('CHUNK_TerrainVisual', new Heights(), SnapshotType.SNAPSHOT_SAVELOAD)
    return () => {
      G.TheGameClient!.updateHeadless()
      G.TheMessageStream!.propagateMessages()
      G.TheGameLogic!.UPDATE()
    }
  }
  const [width, height] = [800, 600]
  const canvas = { width, height, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  installDirect3D({ canvas, present() {} })
  idleFonts()
  let clock = 0
  Clock.timeGetTime = () => Math.floor(clock)
  WinMainFile.clientWidth = width
  WinMainFile.clientHeight = height
  const engine = new Win32GameEngine()
  G.TheGameEngine = engine
  const words = ['fault', '-xres', String(width), '-yres', String(height), '-noshellmap', '-quickstart']
  engine.init_int_char(words.length, words)
  engine.update()
  G.TheDisplay!.draw = () => {}
  return () => {
    clock += 1000 / 30
    engine.update()
  }
}

const DONE = -1
/** Another thread looks at the number of the round, until it is DONE. When it stands still, it stops the engine and says where it is. */
function watchForHanging(): Int32Array {
  const round = new Int32Array(new SharedArrayBuffer(4))
  new Worker(`
    const { workerData: { round, seconds } } = require('node:worker_threads')
    const { Session } = require('node:inspector')
    const { writeSync } = require('node:fs')
    let last = -1, since = Date.now()
    setInterval(() => {
      if (round[0] < 0) process.exit()
      if (round[0] !== last) return void ([last, since] = [round[0], Date.now()])
      if (Date.now() - since < seconds * 1000) return
      since = Infinity
      const session = new Session()
      session.connectToMainThread()
      const files = new Map()
      session.on('Debugger.scriptParsed', ({ params }) => files.set(params.scriptId, params.url.split('/').at(-1)))
      session.on('Debugger.paused', ({ params }) => {
        writeSync(1, 'It hangs in round ' + last + ':\\n' + params.callFrames.slice(0, 25).map(({ functionName, location }) => '    at ' + functionName + ' ' + files.get(location.scriptId) + ':' + (location.lineNumber + 1)).join('\\n') + '\\n')
        process.kill(process.pid, 'SIGKILL')
      })
      session.post('Debugger.enable')
      session.post('Debugger.pause')
    }, 1000)`, { eval: true, workerData: { round, seconds: HANGS } }).unref()
  return round
}

function endRecording(): Uint8Array | null {
  const recorder = G.TheRecorder!
  if (recorder.m_file === null) return null
  const path = `${recorder.getReplayDir()}${recorder.getLastReplayFileName()}${recorder.getReplayExtention()}`
  recorder.stopRecording()
  return XferDisk.files.get(path) ?? null
}

/** Plays up to where the file ends, to where it parts, or to what stops it. Says what came of it. With `hasPast` the games before it in the same page come first, in the same engine. */
export function playHere(file: FaultFile, log: Log, folder: string, hasClient: boolean, hasPast: boolean, watched: Watched): Played {
  const playRound = startEngine(folder, file.isGenerals, hasClient)
  if (hasPast) {
    for (const [i, past] of file.games.slice(0, file.games.indexOf(log)).entries()) {
      const replay = new Replay(past)
      while (replay.rounds < past.end.rounds) playRound()
      replay.end()
      console.log(`game ${i} ${replay.parting ? `parts from the page in round ${replay.parting.round}` : 'is the same as in the page'}`)
    }
  }
  const replay = new Replay(log, watched)
  const isLast = log === file.games.at(-1)
  const hasStopped = isLast && (file.reason === 'error' || file.reason === 'silence')
  const last = log.end.rounds + (hasStopped ? BEHIND : 0)
  const hanging = watchForHanging()
  const played = (isSame: boolean): Played => ({ isSame, round: replay.parting?.round ?? null, draws: replay.parting ? replay.draws() : [], states: replay.states, recording: endRecording() })
  try {
    while (replay.rounds < last && !replay.parting) {
      hanging[0] = replay.rounds
      playRound()
      if (replay.rounds !== log.end.rounds) continue
      const frame = G.TheGameLogic!.getFrame()
      const crc = (isLast && file.details?.crc) || null
      const isSame = frame === log.end.frame && (crc === null || crc === G.TheGameLogic!.getCRC(CRC_RECALC) >>> 0)
      console.log(isSame ? `${replay.rounds} rounds up to frame ${frame}: the same as in the page.` : `It stands at frame ${frame} at the end and the page at ${log.end.frame}${frame === log.end.frame ? ', with another checksum' : ''}.`)
      if (!isSame) return played(false)
    }
  } catch (error) {
    console.log(`An exception in round ${replay.rounds}, frame ${G.TheGameLogic!.getFrame()}: ${error instanceof Error ? error.stack : error}`)
    return played(true)
  } finally {
    hanging[0] = DONE
  }
  if (replay.parting) console.log(`It parts from the page in round ${replay.parting.round}, frame ${replay.parting.frame}: ${replay.parting.what}.`)
  else if (hasStopped) console.log(`Nothing has stopped it in ${BEHIND} rounds more: the error does not come from the simulation.`)
  return played(replay.parting === null)
}
