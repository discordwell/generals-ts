// The Bink library, binkw32.dll, as BinkVideoPlayer calls it. src/browser/bink.ts plays. Without a screen there is none: then BINKW32.dll is null.

import type { D3DPOINTER } from './d3d8.ts'

export const BINKSURFACE24 = 1
export const BINKSURFACE32 = 3
export const BINKSURFACE555 = 9
export const BINKSURFACE565 = 10
export const BINKPRELOADALL = 0x00002000

/** What the game reads of the structure BINK. */
export interface BINK {
  readonly Width: number
  readonly Height: number
  readonly Frames: number
  /** The frame that comes next, from 1 to Frames. */
  readonly FrameNum: number
}
export type HBINK = BINK

export interface BinkLibrary {
  /** NULL if there is no such film. */
  BinkOpen(name: string, flags: number): HBINK | null
  BinkClose(bnk: HBINK): void
  /** 0 when it is time for the next frame. */
  BinkWait(bnk: HBINK): number
  /** Decodes the picture and the sound of the frame FrameNum. */
  BinkDoFrame(bnk: HBINK): number
  /** Behind the last frame comes the first. */
  BinkNextFrame(bnk: HBINK): void
  BinkGoto(bnk: HBINK, frame: number, flags: number): void
  BinkCopyToBuffer(bnk: HBINK, dest: D3DPOINTER, destpitch: number, destheight: number, destx: number, desty: number, flags: number): number
  /** 32768 is the volume that the film has by itself. */
  BinkSetVolume(bnk: HBINK, trackid: number, volume: number): void
  /** Which sounds of its file a film plays that is opened from now on: with 0 it is silent. */
  BinkSetSoundTrack(total_tracks: number, tracks: readonly number[] | null): void
  /** Films that are opened from now on have their first sound. 0 if that cannot be. */
  BinkSoundUseDirectSound(lpDS: unknown): number
}

export const BINKW32: { dll: BinkLibrary | null } = { dll: null }
