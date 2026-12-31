/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: BinkVideoPlayer.cpp and BinkVideoPlayer.h.

import { AudioAffect, BINKPRELOADALL, BINKSURFACE24, BINKSURFACE32, BINKSURFACE555, BINKSURFACE565, BINKW32, G, GetRegistryLanguage, type HBINK, type VideoBuffer, VideoBuffer_Type, VideoPlayer, VideoStream,
  type VideoStreamInterface } from './all.ts'

const fround = Math.fround

const VIDEO_PATH = 'Data\\Movies'
const VIDEO_EXT = 'bik'

/** Only BinkVideoPlayer creates these. */
export class BinkVideoStream extends VideoStream {
  /** Bink streaming handle */
  declare readonly m_handle: HBINK

  constructor(handle: HBINK) {
    super()
    this.m_handle = handle
  }

  override destroy(): void {
    BINKW32.dll!.BinkClose(this.m_handle)
    super.destroy()
  }

  override update(): void { BINKW32.dll!.BinkWait(this.m_handle) }

  /** Is the frame ready to be displayed */
  override isFrameReady(): boolean { return !BINKW32.dll!.BinkWait(this.m_handle) }

  override frameDecompress(): void { BINKW32.dll!.BinkDoFrame(this.m_handle) }

  /** Render current frame in to buffer */
  override frameRender(buffer: VideoBuffer | null): void {
    if (buffer) {
      const mem = buffer.lock()

      let flags: number

      switch (buffer.format()) {
        case VideoBuffer_Type.TYPE_X8R8G8B8:
          flags = BINKSURFACE32
          break

        case VideoBuffer_Type.TYPE_R8G8B8:
          flags = BINKSURFACE24
          break

        case VideoBuffer_Type.TYPE_R5G6B5:
          flags = BINKSURFACE565
          break

        case VideoBuffer_Type.TYPE_X1R5G5B5:
          flags = BINKSURFACE555
          break

        default:
          return
      }

      if (mem !== null) {
        BINKW32.dll!.BinkCopyToBuffer(this.m_handle, mem, buffer.pitch(), buffer.height(), buffer.xPos(), buffer.yPos(), flags)
        buffer.unlock()
      }
    }
  }

  override frameNext(): void { BINKW32.dll!.BinkNextFrame(this.m_handle) }

  /** Returns zero based index of current frame */
  override frameIndex(): number { return this.m_handle.FrameNum - 1 }

  override frameCount(): number { return this.m_handle.Frames }

  override frameGoto(index: number): void { BINKW32.dll!.BinkGoto(this.m_handle, index, 0) }

  override height(): number { return this.m_handle.Height }

  override width(): number { return this.m_handle.Width }
}

/** Bink video playback code. Without the library it has no films. */
export class BinkVideoPlayer extends VideoPlayer {
  override init(): void {
    // Need to load the stuff from the ini file.
    super.init()

    this.initializeBinkWithMiles()
  }

  override deinit(): void {
    G.TheAudio!.releaseHandleForBink()
    super.deinit()
  }

  override destroy(): void {
    BinkVideoPlayer.prototype.deinit.call(this)
    super.destroy()
  }

  createStream(handle: HBINK | null): VideoStreamInterface | null {
    if (handle === null) return null

    const stream = new BinkVideoStream(handle)
    stream.m_next = this.m_firstStream
    stream.m_player = this
    this.m_firstStream = stream

    // never let volume go to 0, as Bink will interpret that as "play at full volume".
    const mod = Math.trunc(fround(fround(G.TheAudio!.getVolume(AudioAffect.AudioAffect_Speech) * fround(0.8)) * 100)) + 1
    const volume = Math.trunc((32768 * mod) / 100)
    BINKW32.dll!.BinkSetVolume(stream.m_handle, 0, volume)

    return stream
  }

  /** Open video file for playback */
  override open(movieTitle: string): VideoStreamInterface | null {
    const dll = BINKW32.dll
    const pVideo = this.getVideo(movieTitle)
    if (!pVideo || !dll) return null

    const modDir = G.TheWritableGlobalData!.m_modDir
    if (modDir !== '') {
      const handle = dll.BinkOpen(`${modDir}${VIDEO_PATH}\\${pVideo.m_filename}.${VIDEO_EXT}`, BINKPRELOADALL)
      if (handle) return this.createStream(handle)
    }

    const handle = dll.BinkOpen(`Data/${GetRegistryLanguage()}/Movies/${pVideo.m_filename}.${VIDEO_EXT}`, BINKPRELOADALL)
    return this.createStream(handle ?? dll.BinkOpen(`${VIDEO_PATH}\\${pVideo.m_filename}.${VIDEO_EXT}`, BINKPRELOADALL))
  }

  /** load() used to have the same body as open(), so I'm combining them.  Munkee. */
  override load(movieTitle: string): VideoStreamInterface | null { return this.open(movieTitle) }

  override notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void {
    if (!nowHasValid) {
      G.TheAudio!.releaseHandleForBink()
      BINKW32.dll?.BinkSetSoundTrack(0, null)
    } else {
      this.initializeBinkWithMiles()
    }
  }

  initializeBinkWithMiles(): void {
    let retVal = 0
    const driver = G.TheAudio!.getHandleForBink()

    if (driver) retVal = BINKW32.dll?.BinkSoundUseDirectSound(driver) ?? 0
    if (!driver || retVal === 0) BINKW32.dll?.BinkSetSoundTrack(0, null)
  }
}
