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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameMusic.h. Take this line away when the file is translated.

import { type AudioEventRTS, type FieldParse, untranslated } from './all.ts'

export class MusicTrack {
  index: number = 0
  name: string = ''
  filename: string = ''
  volume: number = 0
  ambient: boolean = false
  next: MusicTrack | null = null
  prev: MusicTrack | null = null
  static m_musicTrackFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() {  }
  destroy(): void { return untranslated('MusicTrack::~MusicTrack') }
  getFieldParse(): FieldParse | null { return untranslated('MusicTrack::getFieldParse') }
}

export class MusicManager {
  constructor() {  }
  destroy(): void { return untranslated('MusicManager::~MusicManager') }
  playTrack(eventToUse: AudioEventRTS | null): void { return untranslated('MusicManager::playTrack') }
  stopTrack(eventToRemove: number): void { return untranslated('MusicManager::stopTrack') }
  addAudioEvent(eventToAdd: AudioEventRTS | null): void { return untranslated('MusicManager::addAudioEvent') }
  removeAudioEvent(eventToRemove: number): void { return untranslated('MusicManager::removeAudioEvent') }
  setVolume(m_volume: number): void { return untranslated('MusicManager::setVolume') }
}
