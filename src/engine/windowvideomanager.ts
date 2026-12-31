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

// Translated to TypeScript and changed: WindowVideoManager.cpp and WindowVideoManager.h.
//
// Left out: hashConstGameWindowPtr, since the hash map of the playing videos is a Map. It was walked in the order of the windows' addresses, here in the order in which the videos began.

import { type GameWindow, G, SubsystemInterface, type VideoBuffer, type VideoStreamInterface, WindowVideoPlayType, WindowVideoStates } from './all.ts'

export class WindowVideo {
  m_playType: WindowVideoPlayType = WindowVideoPlayType.WINDOW_PLAY_MOVIE_ONCE
  m_win: GameWindow | null = null
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_movieName: string = ''
  m_state: WindowVideoStates = WindowVideoStates.WINDOW_VIDEO_STATE_STOP

  destroy(): void {
    // Don't Delete the window, only set it's video buffer to NULL
    if (this.m_win) this.m_win.winGetInstanceData()!.setVideoBuffer(null)
    this.m_win = null

    this.m_videoBuffer?.destroy()
    this.m_videoBuffer = null

    if (this.m_videoStream) this.m_videoStream.close()
    this.m_videoStream = null
  }

  init(win: GameWindow | null, movieName: string, playType: WindowVideoPlayType, videoBuffer: VideoBuffer | null, videoStream: VideoStreamInterface | null): void {
    this.m_win = win
    this.m_movieName = movieName
    this.m_playType = playType
    this.m_videoBuffer = videoBuffer
    this.m_videoStream = videoStream
    this.m_state = WindowVideoStates.WINDOW_VIDEO_STATE_PLAY
    if (this.m_win) this.m_win.winGetInstanceData()!.setVideoBuffer(this.m_videoBuffer)
  }

  setWindowState(state: WindowVideoStates): void {
    this.m_state = state

    if (this.m_state === WindowVideoStates.WINDOW_VIDEO_STATE_STOP && this.m_win) this.m_win.winGetInstanceData()!.setVideoBuffer(null)

    if ((this.m_state === WindowVideoStates.WINDOW_VIDEO_STATE_PLAY || this.m_state === WindowVideoStates.WINDOW_VIDEO_STATE_PAUSE) && this.m_win) {
      this.m_win.winGetInstanceData()!.setVideoBuffer(this.m_videoBuffer)
    }
  }

  getVideoStream(): VideoStreamInterface | null { return this.m_videoStream }
  getVideoBuffer(): VideoBuffer | null { return this.m_videoBuffer }
  getWin(): GameWindow | null { return this.m_win }
  getMovieName(): string { return this.m_movieName }
  getPlayType(): WindowVideoPlayType { return this.m_playType }
  getState(): WindowVideoStates { return this.m_state }

  setPlayType(playType: WindowVideoPlayType): void { this.m_playType = playType }
}

/**
 * Every window is setup to be able to draw a movie. The WindowVideoManager will take care of setting up the window, creating/destroying the buffers, and the ability to pause/stop movies.
 * It's important when destroying a window, that window is removed from the manager (Or call Reset if you know no other windows are playing a movie).
 */
export class WindowVideoManager extends SubsystemInterface {
  /** List of currently playing Videos */
  m_playingVideos: Map<GameWindow | null, WindowVideo> = new Map()
  /** Maintains is we're in a stop all Movies State */
  m_stopAllMovies: boolean = false
  /** Maintains if we're in a pause all movies state */
  m_pauseAllMovies: boolean = false

  override destroy(): void {
    for (const winVid of this.m_playingVideos.values()) winVid.destroy()
    this.m_playingVideos.clear()
    super.destroy()
  }

  override init(): void {
    this.m_playingVideos.clear()

    this.m_stopAllMovies = false
    this.m_pauseAllMovies = false
  }

  override reset(): void {
    for (const winVid of this.m_playingVideos.values()) winVid.destroy()
    this.m_playingVideos.clear()

    this.m_stopAllMovies = false
    this.m_pauseAllMovies = false
  }

  override update(): void {
    if (this.m_pauseAllMovies || this.m_stopAllMovies) return

    for (const winVid of this.m_playingVideos.values()) {
      const win = winVid.getWin()!

      if (winVid.getState() === WindowVideoStates.WINDOW_VIDEO_STATE_HIDDEN && !win.winIsHidden()) this.resumeMovie(win)

      if (winVid.getState() === WindowVideoStates.WINDOW_VIDEO_STATE_PLAY && win.winIsHidden()) this.hideMovie(win)

      // Only advance the frame if we're playing
      if (winVid.getState() !== WindowVideoStates.WINDOW_VIDEO_STATE_PLAY) continue

      // Get the Stream and the buffer to update for each animation
      const videoStream = winVid.getVideoStream()
      const videoBuffer = winVid.getVideoBuffer()

      if (videoStream && videoBuffer) {
        if (videoStream.isFrameReady()) {
          videoStream.frameDecompress()
          videoStream.frameRender(videoBuffer)
          videoStream.frameNext()

          // If we reach frame Index of 0, we might have to pause, or loop.
          if (videoStream.frameIndex() === 0) {
            if (winVid.getPlayType() === WindowVideoPlayType.WINDOW_PLAY_MOVIE_ONCE) this.stopMovie(win)
            else if (winVid.getPlayType() === WindowVideoPlayType.WINDOW_PLAY_MOVIE_SHOW_LAST_FRAME) this.pauseMovie(win)
          }
        }
      }
    }
  }

  playMovie(win: GameWindow | null, movieName: string, playType: WindowVideoPlayType): void {
    // if we already have a movie playing for that window, kill it.
    this.stopAndRemoveMovie(win)

    // create the new stream
    const videoStream = G.TheVideoPlayer!.open(movieName)
    if (videoStream === null) return

    // Create the new buffer
    const videoBuffer = G.TheDisplay!.createVideoBuffer()
    if (videoBuffer === null || !videoBuffer.allocate(videoStream.width(), videoStream.height())) {
      // If we failed to create the buffer...
      videoBuffer?.destroy()
      videoStream.close()
      return
    }

    // now that we have everything, create the new WindowVideo Structure
    const winVid = new WindowVideo()

    // init it.
    winVid.init(win, movieName, playType, videoBuffer, videoStream)

    // add it to our map.
    this.m_playingVideos.set(win, winVid)

    this.m_pauseAllMovies = false
    this.m_stopAllMovies = false
  }

  /** Pause a movie and display it's current frame */
  pauseMovie(win: GameWindow | null): void {
    this.m_playingVideos.get(win)?.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_PAUSE)
  }

  /** If the window becomes hidden while we're playing, stop the movie but test to see if we should resume */
  hideMovie(win: GameWindow | null): void {
    this.m_playingVideos.get(win)?.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_HIDDEN)
  }

  /** If a movie has been stopped, resume it. */
  resumeMovie(win: GameWindow | null): void {
    this.m_playingVideos.get(win)?.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_PLAY)
    this.m_pauseAllMovies = false
    this.m_stopAllMovies = false
  }

  stopMovie(win: GameWindow | null): void {
    this.m_playingVideos.get(win)?.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_STOP)
  }

  /** Stop a movie, and remove it from the manager */
  stopAndRemoveMovie(win: GameWindow | null): void {
    const winVid = this.m_playingVideos.get(win)
    if (winVid) {
      winVid.destroy()
      this.m_playingVideos.delete(win)
    }
  }

  stopAllMovies(): void {
    for (const winVid of this.m_playingVideos.values()) winVid.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_STOP)

    this.m_stopAllMovies = true
    this.m_pauseAllMovies = false
  }

  /** Pauses all movies on their current frame */
  pauseAllMovies(): void {
    for (const winVid of this.m_playingVideos.values()) winVid.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_PAUSE)

    this.m_pauseAllMovies = true
    this.m_stopAllMovies = false
  }

  resumeAllMovies(): void {
    for (const winVid of this.m_playingVideos.values()) winVid.setWindowState(WindowVideoStates.WINDOW_VIDEO_STATE_PLAY)

    this.m_stopAllMovies = false
    this.m_pauseAllMovies = false
  }

  /** return the current state of the window. */
  getWinState(win: GameWindow | null): WindowVideoStates {
    const winVid = this.m_playingVideos.get(win)
    if (winVid) return winVid.getState()
    return WindowVideoStates.WINDOW_VIDEO_STATE_STOP
  }
}
