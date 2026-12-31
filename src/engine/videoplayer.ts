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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/VideoPlayer.h. Take this line away when the file is translated.

import { type FieldParse, type Int, SubsystemInterface, VideoBuffer_Type, format, untranslated } from './all.ts'

export class Video {
  m_filename: string = ''
  m_internalName: string = ''
  m_commentForWB: string = ''
}

export class VideoBuffer {
  m_xPos: number = 0
  m_yPos: number = 0
  m_width: number = 0
  m_height: number = 0
  m_textureWidth: number = 0
  m_textureHeight: number = 0
  m_pitch: number = 0
  m_format: VideoBuffer_Type = 0 as VideoBuffer_Type
  constructor(format: VideoBuffer_Type) { untranslated('VideoBuffer::VideoBuffer') }
  destroy(): void { return untranslated('VideoBuffer::~VideoBuffer') }
  allocate(width: number, Height: number): boolean { return untranslated('VideoBuffer::allocate = 0') }
  free(): void { return untranslated('VideoBuffer::free = 0') }
  lock(): void | null { return untranslated('VideoBuffer::lock = 0') }
  unlock(): void { return untranslated('VideoBuffer::unlock = 0') }
  valid(): boolean { return untranslated('VideoBuffer::valid = 0') }
  xPos(): number { return untranslated('VideoBuffer::xPos') }
  yPos(): number { return untranslated('VideoBuffer::yPos') }
  setPos(x: number, y: number): void { return untranslated('VideoBuffer::setPos') }
  width(): number { return untranslated('VideoBuffer::width') }
  height(): number { return untranslated('VideoBuffer::height') }
  textureWidth(): number { return untranslated('VideoBuffer::textureWidth') }
  textureHeight(): number { return untranslated('VideoBuffer::textureHeight') }
  pitch(): number { return untranslated('VideoBuffer::pitch') }
  format(): VideoBuffer_Type { return untranslated('VideoBuffer::format') }
  Rect(x1: number, y1: number, x2: number, y2: number): unknown { return untranslated('VideoBuffer::Rect') }
}

export class VideoStreamInterface {
  destroy(): void { return untranslated('VideoStreamInterface::~VideoStreamInterface') }
  next(): VideoStreamInterface | null { return untranslated('VideoStreamInterface::next = 0') }
  update(): void { return untranslated('VideoStreamInterface::update = 0') }
  close(): void { return untranslated('VideoStreamInterface::close = 0') }
  isFrameReady(): boolean { return untranslated('VideoStreamInterface::isFrameReady = 0') }
  frameDecompress(): void { return untranslated('VideoStreamInterface::frameDecompress = 0') }
  frameRender(buffer: VideoBuffer | null): void { return untranslated('VideoStreamInterface::frameRender = 0') }
  frameNext(): void { return untranslated('VideoStreamInterface::frameNext = 0') }
  frameIndex(): number { return untranslated('VideoStreamInterface::frameIndex = 0') }
  frameCount(): number { return untranslated('VideoStreamInterface::frameCount = 0') }
  frameGoto(index: number): void { return untranslated('VideoStreamInterface::frameGoto = 0') }
  height(): number { return untranslated('VideoStreamInterface::height = 0') }
  width(): number { return untranslated('VideoStreamInterface::width = 0') }
}

export class VideoStream extends VideoStreamInterface {
  m_player: VideoPlayer | null = null
  m_next: VideoStream | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof VideoStreamInterface>));  }
  override destroy(): void { return untranslated('VideoStream::~VideoStream') }
  override next(): VideoStreamInterface | null { return untranslated('VideoStream::next') }
  override update(): void { return untranslated('VideoStream::update') }
  override close(): void { return untranslated('VideoStream::close') }
  override isFrameReady(): boolean { return untranslated('VideoStream::isFrameReady') }
  override frameDecompress(): void { return untranslated('VideoStream::frameDecompress') }
  override frameRender(buffer: VideoBuffer | null): void { return untranslated('VideoStream::frameRender') }
  override frameNext(): void { return untranslated('VideoStream::frameNext') }
  override frameIndex(): number { return untranslated('VideoStream::frameIndex') }
  override frameCount(): number { return untranslated('VideoStream::frameCount') }
  override frameGoto(index: number): void { return untranslated('VideoStream::frameGoto') }
  override height(): number { return untranslated('VideoStream::height') }
  override width(): number { return untranslated('VideoStream::width') }
}

export class VideoPlayerInterface extends SubsystemInterface {
  override init(): void { return untranslated('VideoPlayerInterface::init = 0') }
  override reset(): void { return untranslated('VideoPlayerInterface::reset = 0') }
  override update(): void { return untranslated('VideoPlayerInterface::update = 0') }
  deinit(): void { return untranslated('VideoPlayerInterface::deinit = 0') }
  override destroy(): void { return untranslated('VideoPlayerInterface::~VideoPlayerInterface') }
  loseFocus(): void { return untranslated('VideoPlayerInterface::loseFocus = 0') }
  regainFocus(): void { return untranslated('VideoPlayerInterface::regainFocus = 0') }
  open(movieTitle: string): VideoStreamInterface | null { return untranslated('VideoPlayerInterface::open = 0') }
  load(movieTitle: string): VideoStreamInterface | null { return untranslated('VideoPlayerInterface::load = 0') }
  firstStream(): VideoStreamInterface | null { return untranslated('VideoPlayerInterface::firstStream = 0') }
  closeAllStreams(): void { return untranslated('VideoPlayerInterface::closeAllStreams = 0') }
  addVideo(videoToAdd: Video | null): void { return untranslated('VideoPlayerInterface::addVideo = 0') }
  removeVideo(videoToRemove: Video | null): void { return untranslated('VideoPlayerInterface::removeVideo = 0') }
  getNumVideos(): number { return untranslated('VideoPlayerInterface::getNumVideos = 0') }
  getVideo(movieTitle: string): Video | null { return untranslated('VideoPlayerInterface::getVideo = 0') }
  getVideo_Int(index: number): Video | null { return untranslated('VideoPlayerInterface::getVideo(Int) = 0') }
  getFieldParse(): readonly FieldParse<Video>[] { return untranslated('VideoPlayerInterface::getFieldParse = 0') }
  notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void { return untranslated('VideoPlayerInterface::notifyVideoPlayerOfNewProvider = 0') }
}

export class VideoPlayer extends VideoPlayerInterface {
  mVideosAvailableForPlay: (Video)[] = []
  m_firstStream: VideoStream | null = null
  static m_videoFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof VideoPlayerInterface>));  }
  override init(): void { return untranslated('VideoPlayer::init') }
  override reset(): void { return untranslated('VideoPlayer::reset') }
  override update(): void { return untranslated('VideoPlayer::update') }
  override deinit(): void { return untranslated('VideoPlayer::deinit') }
  override destroy(): void { return untranslated('VideoPlayer::~VideoPlayer') }
  override loseFocus(): void { return untranslated('VideoPlayer::loseFocus') }
  override regainFocus(): void { return untranslated('VideoPlayer::regainFocus') }
  override open(movieTitle: string): VideoStreamInterface | null { return untranslated('VideoPlayer::open') }
  override load(movieTitle: string): VideoStreamInterface | null { return untranslated('VideoPlayer::load') }
  override firstStream(): VideoStreamInterface | null { return untranslated('VideoPlayer::firstStream') }
  override closeAllStreams(): void { return untranslated('VideoPlayer::closeAllStreams') }
  override addVideo(videoToAdd: Video | null): void { return untranslated('VideoPlayer::addVideo') }
  override removeVideo(videoToRemove: Video | null): void { return untranslated('VideoPlayer::removeVideo') }
  override getNumVideos(): number { return untranslated('VideoPlayer::getNumVideos') }
  override getVideo(movieTitle: string): Video | null { return untranslated('VideoPlayer::getVideo') }
  override getVideo_Int(index: number): Video | null { return untranslated('VideoPlayer::getVideo(Int)') }
  override getFieldParse(): readonly FieldParse<Video>[] { return untranslated('VideoPlayer::getFieldParse') }
  override notifyVideoPlayerOfNewProvider(nowHasValid: boolean): void { return untranslated('VideoPlayer::notifyVideoPlayerOfNewProvider') }
  remove(stream: VideoStream | null): void { return untranslated('VideoPlayer::remove') }
}
