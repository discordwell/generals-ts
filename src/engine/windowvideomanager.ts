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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/WindowVideoManager.h. Take this line away when the file is translated.

import { GameWindow, SubsystemInterface, VideoBuffer, VideoStreamInterface, WindowVideoPlayType, WindowVideoStates, untranslated } from './all.ts'

export class WindowVideo {
  m_playType: WindowVideoPlayType = 0 as WindowVideoPlayType
  m_win: GameWindow | null = null
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_movieName: string = ''
  m_state: WindowVideoStates = 0 as WindowVideoStates
  constructor() {  }
  destroy(): void { return untranslated('WindowVideo::~WindowVideo') }
  getVideoStream(): VideoStreamInterface | null { return untranslated('WindowVideo::getVideoStream') }
  getVideoBuffer(): VideoBuffer | null { return untranslated('WindowVideo::getVideoBuffer') }
  getWin(): GameWindow | null { return untranslated('WindowVideo::getWin') }
  getMovieName(): string { return untranslated('WindowVideo::getMovieName') }
  getPlayType(): WindowVideoPlayType { return untranslated('WindowVideo::getPlayType') }
  getState(): WindowVideoStates { return untranslated('WindowVideo::getState') }
  setPlayType(playType: WindowVideoPlayType): void { return untranslated('WindowVideo::setPlayType') }
  setWindowState(state: WindowVideoStates): void { return untranslated('WindowVideo::setWindowState') }
  init(win: GameWindow | null, movieName: string, playType: WindowVideoPlayType, videoBuffer: VideoBuffer | null, videoStream: VideoStreamInterface | null): void { return untranslated('WindowVideo::init') }
}

export class WindowVideoManager extends SubsystemInterface {
  m_playingVideos: Map<GameWindow | null, WindowVideo | null> = new Map()
  m_stopAllMovies: boolean = false
  m_pauseAllMovies: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('WindowVideoManager::~WindowVideoManager') }
  override init(): void { return untranslated('WindowVideoManager::init') }
  override reset(): void { return untranslated('WindowVideoManager::reset') }
  override update(): void { return untranslated('WindowVideoManager::update') }
  playMovie(win: GameWindow | null, movieName: string, playType: WindowVideoPlayType): void { return untranslated('WindowVideoManager::playMovie') }
  hideMovie(win: GameWindow | null): void { return untranslated('WindowVideoManager::hideMovie') }
  pauseMovie(win: GameWindow | null): void { return untranslated('WindowVideoManager::pauseMovie') }
  resumeMovie(win: GameWindow | null): void { return untranslated('WindowVideoManager::resumeMovie') }
  stopMovie(win: GameWindow | null): void { return untranslated('WindowVideoManager::stopMovie') }
  stopAndRemoveMovie(win: GameWindow | null): void { return untranslated('WindowVideoManager::stopAndRemoveMovie') }
  stopAllMovies(): void { return untranslated('WindowVideoManager::stopAllMovies') }
  pauseAllMovies(): void { return untranslated('WindowVideoManager::pauseAllMovies') }
  resumeAllMovies(): void { return untranslated('WindowVideoManager::resumeAllMovies') }
  getWinState(win: GameWindow | null): number { return untranslated('WindowVideoManager::getWinState') }
}

export class WindowVideoManager_hashConstGameWindowPtr {
  call(p: GameWindow | null): number { return untranslated('WindowVideoManager::hashConstGameWindowPtr::operator()') }
}
