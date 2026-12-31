// Plays a recording in the worker of a browser as judge/port.ts does it in Node, for tools/same.ts: no page of the game, no drawing, no sound.

import { G, HeadlessGameEngine, mountFolder, playGenerals, RecorderModeType, setStringInRegistry, Version } from '../src/engine/all.ts'
import { filesFolder } from '../src/browser/disk.ts'
import type { GameFile } from '../src/browser/page/folders.ts'
import { XferJudge } from './dump.ts'

export interface Order {
  files: GameFile[]
  recording: File
  isGenerals: boolean
  last: number
  every: number
  detail?: string
}
/** The dump in pieces, and at the end how it went. */
export type Answer = { text: string } | { frames: number; milliseconds: number } | { error: string }

const say = (answer: Answer): void => (self as unknown as Worker).postMessage(answer)

function play({ files, recording, isGenerals, last, every, detail }: Order): void {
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
  engine.init_int_char(2, ['port', '-headless'])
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

self.onmessage = ({ data }: MessageEvent<Order>) => {
  try {
    play(data)
  } catch (error) {
    say({ error: error instanceof Error ? `${error.message}\n${error.stack}` : String(error) })
  }
}
