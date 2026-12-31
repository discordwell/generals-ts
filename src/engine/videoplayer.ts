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

// Translated to TypeScript and changed: VideoPlayer.h and VideoPlayer.cpp. A VideoPlayer that is not a heir has no films: open and load give null.

import { type D3DPOINTER, type FieldParse, G, GameClient, type GameWindow, INI, INILoadType, RectClass, SubsystemInterface, VideoBuffer_Type } from './all.ts'

const fround = Math.fround

export class Video {
  m_filename: string = ''
  m_internalName: string = ''
  m_commentForWB: string = ''

  /** operator= */
  set(that: Video): this {
    this.m_filename = that.m_filename
    this.m_internalName = that.m_internalName
    this.m_commentForWB = that.m_commentForWB
    return this
  }
}

export abstract class VideoBuffer {
  m_xPos: number = 0
  m_yPos: number = 0
  m_width: number = 0
  m_height: number = 0
  m_textureWidth: number = 0
  m_textureHeight: number = 0
  m_pitch: number = 0
  m_format: VideoBuffer_Type = 0 as VideoBuffer_Type
  constructor(format: VideoBuffer_Type) {
    this.m_format = format

    if (this.m_format >= VideoBuffer_Type.NUM_TYPES || this.m_format < 0) {
      this.m_format = VideoBuffer_Type.TYPE_UNKNOWN
    }
  }
  destroy(): void {}
  abstract allocate(width: number, Height: number): boolean
  free(): void {
    this.m_width = 0
    this.m_height = 0
    this.m_textureWidth = 0
    this.m_textureHeight = 0
  }
  /** Where the pixels are written to, one row each `pitch()` bytes. */
  abstract lock(): D3DPOINTER | null
  abstract unlock(): void
  abstract valid(): boolean
  xPos(): number { return this.m_xPos }
  yPos(): number { return this.m_yPos }
  setPos(x: number, y: number): void {
    this.m_xPos = x
    this.m_yPos = y
  }
  width(): number { return this.m_width }
  height(): number { return this.m_height }
  textureWidth(): number { return this.m_textureWidth }
  textureHeight(): number { return this.m_textureHeight }
  pitch(): number { return this.m_pitch }
  format(): VideoBuffer_Type { return this.m_format }
  Rect(x1: number, y1: number, x2: number, y2: number): RectClass {
    if (!this.valid()) return new RectClass(0, 0, 0, 0)

    const x = fround(fround(this.m_width) / fround(this.m_textureWidth))
    const y = fround(fround(this.m_height) / fround(this.m_textureHeight))
    return new RectClass(fround(x * x1), fround(y * y1), fround(x * x2), fround(y * y2))
  }
}

export abstract class VideoStreamInterface {
  destroy(): void {}
  abstract next(): VideoStreamInterface | null
  abstract update(): void
  abstract close(): void
  abstract isFrameReady(): boolean
  abstract frameDecompress(): void
  abstract frameRender(buffer: VideoBuffer | null): void
  abstract frameNext(): void
  abstract frameIndex(): number
  abstract frameCount(): number
  abstract frameGoto(index: number): void
  abstract height(): number
  abstract width(): number
}

export class VideoStream extends VideoStreamInterface {
  m_player: VideoPlayer | null = null
  m_next: VideoStream | null = null
  override destroy(): void {
    if (this.m_player) {
      this.m_player.remove(this)
      this.m_player = null
    }
    super.destroy()
  }
  override next(): VideoStreamInterface | null { return this.m_next }
  override update(): void {}
  override close(): void { this.destroy() }
  override isFrameReady(): boolean { return true }
  override frameDecompress(): void {}
  override frameRender(buffer: VideoBuffer | null): void {}
  override frameNext(): void {}
  override frameIndex(): number { return 0 }
  override frameCount(): number { return 0 }
  override frameGoto(index: number): void {}
  override height(): number { return 0 }
  override width(): number { return 0 }
}

export abstract class VideoPlayerInterface extends SubsystemInterface {
  abstract override init(): void
  abstract override reset(): void
  abstract override update(): void
  abstract deinit(): void
  override destroy(): void { super.destroy() }
  abstract loseFocus(): void
  abstract regainFocus(): void
  abstract open(movieTitle: string): VideoStreamInterface | null
  abstract load(movieTitle: string): VideoStreamInterface | null
  abstract firstStream(): VideoStreamInterface | null
  abstract closeAllStreams(): void
  abstract addVideo(videoToAdd: Video | null): void
  abstract removeVideo(videoToRemove: Video | null): void
  abstract getNumVideos(): number
  abstract getVideo(movieTitle: string): Video | null
  abstract getVideo_Int(index: number): Video | null
  abstract getFieldParse(): readonly FieldParse<Video>[]
  abstract notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void
}

export class VideoPlayer extends VideoPlayerInterface {
  mVideosAvailableForPlay: Video[] = []
  m_firstStream: VideoStream | null = null
  static readonly m_videoFieldParseTable: readonly FieldParse<Video>[] = [
    ['Filename', INI.parseAsciiString, null, 'm_filename'],
    ['Comment', INI.parseAsciiString, null, 'm_commentForWB'],
    [null, null, null, 0],
  ]
  override init(): void {
    const ini = new INI()
    ini.load('Data\\INI\\Default\\Video.ini', INILoadType.INI_LOAD_OVERWRITE, null)
    ini.load('Data\\INI\\Video.ini', INILoadType.INI_LOAD_OVERWRITE, null)
  }
  override reset(): void { this.closeAllStreams() }
  override update(): void {
    let stream = this.firstStream()

    while (stream) {
      stream.update()
      stream = stream.next()
    }
  }
  override deinit(): void {}
  override destroy(): void {
    VideoPlayer.prototype.deinit.call(this)
    // Set the video player to null if its us. (WB requires this.)
    if (this === G.TheVideoPlayer) {
      G.TheVideoPlayer = null
    }
    super.destroy()
  }
  override loseFocus(): void {}
  override regainFocus(): void {}
  override open(movieTitle: string): VideoStreamInterface | null { return null }
  override load(movieTitle: string): VideoStreamInterface | null { return null }
  override firstStream(): VideoStreamInterface | null { return this.m_firstStream }
  override closeAllStreams(): void {
    let stream: VideoStreamInterface | null

    while ((stream = this.firstStream()) !== null) {
      stream.close()
    }
  }
  override addVideo(videoToAdd: Video | null): void {
    for (const it of this.mVideosAvailableForPlay) {
      if (it.m_internalName === videoToAdd!.m_internalName) {
        it.set(videoToAdd!)
        return
      }
    }

    // That internal name hasn't been used, so push a new entry on the back
    this.mVideosAvailableForPlay.push(new Video().set(videoToAdd!))
  }
  override removeVideo(videoToRemove: Video | null): void {
    const it = this.mVideosAvailableForPlay.findIndex(video => video.m_internalName === videoToRemove!.m_internalName)
    if (it !== -1) this.mVideosAvailableForPlay.splice(it, 1)
  }
  override getNumVideos(): number { return this.mVideosAvailableForPlay.length }
  override getVideo(movieTitle: string): Video | null { return this.mVideosAvailableForPlay.find(video => video.m_internalName === movieTitle) ?? null }
  override getVideo_Int(index: number): Video | null {
    if (index < 0 || index >= this.mVideosAvailableForPlay.length) {
      return null
    }

    return this.mVideosAvailableForPlay[index]!
  }
  override getFieldParse(): readonly FieldParse<Video>[] { return VideoPlayer.m_videoFieldParseTable }
  override notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void {}
  remove(streamToRemove: VideoStream | null): void {
    let last: VideoStream | null = null
    let stream = this.firstStream() as VideoStream | null

    while (stream !== null && stream !== streamToRemove) {
      last = stream
      stream = stream.next() as VideoStream | null
    }

    if (stream) {
      if (last) {
        last.m_next = stream.m_next
      } else {
        this.m_firstStream = stream.m_next
      }
    }
  }
}

/**
 * The loop of LoadScreen.cpp and ScoreScreen.cpp that shows a film in a window while nothing else goes on. As in the reference the film goes on while the game has not the focus, and Escape ends it.
 * `eachFrame` gets the number of each frame that comes next, `behind` is what follows the loop.
 */
export function playMovieAndWait(videoStream: VideoStreamInterface, videoBuffer: VideoBuffer, window: GameWindow, eachFrame: (frame: number) => void, behind: () => void): void {
  G.TheGameEngine!.waitWhile(() => {
    const isAborted = GameClient.isMovieAbortRequested()
    if (!isAborted && videoStream.isFrameReady()) {
      const frame = videoStream.frameIndex()
      videoStream.frameDecompress()
      videoStream.frameRender(videoBuffer)
      videoStream.frameNext()
      window.winGetInstanceData().setVideoBuffer(videoBuffer)

      // A film that has fallen behind leaves out pictures.
      for (let i = frame + 1; i <= videoStream.frameIndex(); i++) eachFrame(i)

      G.TheDisplay!.draw()
    }
    if (!isAborted && videoStream.frameIndex() < videoStream.frameCount() - 1) return true
    behind()
    return false
  })
}
