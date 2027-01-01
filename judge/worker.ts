// The engine in the worker of a browser as judge/port.ts has it in Node: no page of the game, no drawing, no sound. It plays a recording for tools/same.ts, or a game over a relay for tools/netrobot.ts.

import '../src/browser/page/many.ts' // before the engine
import { G, HeadlessGameEngine, mountFolder, PlayedBy, playGenerals, RecorderModeType, setStringInRegistry, Version } from '../src/engine/all.ts'
import { filesFolder } from '../src/browser/disk.ts'
import type { GameFile } from '../src/browser/page/folders.ts'
import { neverIdle } from '../src/browser/page/neveridle.ts'
import { RustLogic } from '../src/rust/logic.ts'
import { XferJudge } from './dump.ts'
import { playInRoom, type PlayerOptions, type Saying } from './netplayer.ts'

interface Folder { files: GameFile[]; isGenerals: boolean }
export interface Recording extends Folder {
  recording: File
  last: number
  every: number
  detail?: string
}
/** `isForMany`: more than eight play, and the worker has ?many behind its address. `hasOurMaps`: our own maps are among the files. */
export interface InRoom extends Folder { player: PlayerOptions; isForMany: boolean; hasOurMaps: boolean }
/** The dump in pieces, and at the end how it went. */
export type Answer = { text: string } | { frames: number; milliseconds: number } | { error: string } | Saying

const say = (answer: Answer): void => (self as unknown as Worker).postMessage(answer)

/** `hasRust`: the logic is the engine in Rust, on one thread, as tools/workerpage.ts hands it out. */
async function startEngine({ files, isGenerals }: Folder, hasRust: boolean): Promise<void> {
  const inside = (folder: string): GameFile[] => files.filter(({ path }) => path.startsWith(folder)).map(file => ({ ...file, path: file.path.slice(folder.length) }))
  if (isGenerals) {
    mountFolder('', filesFolder(files))
    playGenerals()
  } else {
    mountFolder('', filesFolder(files.filter(({ path }) => !path.startsWith('ZH_Generals/'))))
    mountFolder('ZH_Generals', filesFolder(inside('ZH_Generals/')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, isGenerals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  if (hasRust) {
    const build = await (await fetch('web.build')).text()
    engine.m_logicElsewhere = await RustLogic.load({ one: 'web.wasm', several: 'web.wasm', helper: '', build }, isGenerals ? [files, []] : [files.filter(({ path }) => !path.startsWith('ZH_Generals/')), inside('ZH_Generals/')], 1, () => {})
  }
  engine.init_int_char(2, ['port', '-headless'])
}

function play({ recording, last, every, detail }: Recording): void {
  const recorder = G.TheRecorder!
  mountFolder(recorder.getReplayDir(), filesFolder([{ path: 'game.rep', size: recording.size, time: 0, source: recording }]))
  if (!recorder.playbackFile('game.rep')) throw new Error('the recording cannot be opened')
  G.TheMessageStream!.propagateMessages()

  const dump = new XferJudge(text => say({ text }), detail, every)
  const begun = performance.now()
  let frames = 0
  while (recorder.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK && recorder.m_nextFrame !== 0xffffffff && G.TheGameLogic!.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    G.TheGameLogic!.UPDATE()
    dump.frame()
    frames++
  }
  dump.finish()
  say({ frames, milliseconds: performance.now() - begun })
}

self.onmessage = async ({ data }: MessageEvent<Recording | InRoom>) => {
  try {
    await startEngine(data, 'player' in data && (data.player.rust ?? '0') !== '0')
    if ('player' in data) say({ kind: 'engine', engine: PlayedBy.engine })
    if ('player' in data) {
      neverIdle(() => G.TheGameLogic!.isInGame()) // as in the page
      await playInRoom(data.player, say)
    }
    else play(data)
  } catch (error) {
    say({ error: error instanceof Error ? `${error.message}\n${error.stack}` : String(error) })
  }
}
