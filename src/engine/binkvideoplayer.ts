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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/VideoDevice/Bink/BinkVideoPlayer.h. Take this line away when the file is translated.

import { VideoBuffer, VideoPlayer, VideoStream, VideoStreamInterface, untranslated } from './all.ts'

export class BinkVideoStream extends VideoStream {
  m_handle: number = 0
  m_memFile: string | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof VideoStream>));  }
  override destroy(): void { return untranslated('BinkVideoStream::~BinkVideoStream') }
  override update(): void { return untranslated('BinkVideoStream::update') }
  override isFrameReady(): boolean { return untranslated('BinkVideoStream::isFrameReady') }
  override frameDecompress(): void { return untranslated('BinkVideoStream::frameDecompress') }
  override frameRender(buffer: VideoBuffer | null): void { return untranslated('BinkVideoStream::frameRender') }
  override frameNext(): void { return untranslated('BinkVideoStream::frameNext') }
  override frameIndex(): number { return untranslated('BinkVideoStream::frameIndex') }
  override frameCount(): number { return untranslated('BinkVideoStream::frameCount') }
  override frameGoto(index: number): void { return untranslated('BinkVideoStream::frameGoto') }
  override height(): number { return untranslated('BinkVideoStream::height') }
  override width(): number { return untranslated('BinkVideoStream::width') }
}

export class BinkVideoPlayer extends VideoPlayer {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof VideoPlayer>));  }
  createStream(handle: number): VideoStreamInterface | null { return untranslated('BinkVideoPlayer::createStream') }
  override init(): void { return untranslated('BinkVideoPlayer::init') }
  override reset(): void { return untranslated('BinkVideoPlayer::reset') }
  override update(): void { return untranslated('BinkVideoPlayer::update') }
  override deinit(): void { return untranslated('BinkVideoPlayer::deinit') }
  override destroy(): void { return untranslated('BinkVideoPlayer::~BinkVideoPlayer') }
  override loseFocus(): void { return untranslated('BinkVideoPlayer::loseFocus') }
  override regainFocus(): void { return untranslated('BinkVideoPlayer::regainFocus') }
  override open(movieTitle: string): VideoStreamInterface | null { return untranslated('BinkVideoPlayer::open') }
  override load(movieTitle: string): VideoStreamInterface | null { return untranslated('BinkVideoPlayer::load') }
  override notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void { return untranslated('BinkVideoPlayer::notifyVideoPlayerOfNewProvider') }
  initializeBinkWithMiles(): void { return untranslated('BinkVideoPlayer::initializeBinkWithMiles') }
}
