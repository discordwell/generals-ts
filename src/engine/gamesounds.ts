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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameSounds.h. Take this line away when the file is translated.

import { type AudioEventRTS, Coord3D, SubsystemInterface, untranslated } from './all.ts'

export class SoundManager extends SubsystemInterface {
  m_num2DSamples: number = 0
  m_num3DSamples: number = 0
  m_numPlaying2DSamples: number = 0
  m_numPlaying3DSamples: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('SoundManager::~SoundManager') }
  override init(): void { return untranslated('SoundManager::init') }
  override postProcessLoad(): void { return untranslated('SoundManager::postProcessLoad') }
  override update(): void { return untranslated('SoundManager::update') }
  override reset(): void { return untranslated('SoundManager::reset') }
  loseFocus(): void { return untranslated('SoundManager::loseFocus') }
  regainFocus(): void { return untranslated('SoundManager::regainFocus') }
  setListenerPosition(position: Coord3D | null): void { return untranslated('SoundManager::setListenerPosition') }
  setViewRadius(viewRadius: number): void { return untranslated('SoundManager::setViewRadius') }
  setCameraAudibleDistance(audibleDistance: number): void { return untranslated('SoundManager::setCameraAudibleDistance') }
  getCameraAudibleDistance(): number { return untranslated('SoundManager::getCameraAudibleDistance') }
  addAudioEvent(eventToAdd: AudioEventRTS | null): void { return untranslated('SoundManager::addAudioEvent') }
  notifyOf2DSampleStart(): void { return untranslated('SoundManager::notifyOf2DSampleStart') }
  notifyOf3DSampleStart(): void { return untranslated('SoundManager::notifyOf3DSampleStart') }
  notifyOf2DSampleCompletion(): void { return untranslated('SoundManager::notifyOf2DSampleCompletion') }
  notifyOf3DSampleCompletion(): void { return untranslated('SoundManager::notifyOf3DSampleCompletion') }
  getAvailableSamples(): number { return untranslated('SoundManager::getAvailableSamples') }
  getAvailable3DSamples(): number { return untranslated('SoundManager::getAvailable3DSamples') }
  getFilenameForPlayFromAudioEvent(eventToGetFrom: AudioEventRTS | null): string { return untranslated('SoundManager::getFilenameForPlayFromAudioEvent') }
  canPlayNow(event: AudioEventRTS | null): boolean { return untranslated('SoundManager::canPlayNow') }
  violatesVoice(event: AudioEventRTS | null): boolean { return untranslated('SoundManager::violatesVoice') }
  isInterrupting(event: AudioEventRTS | null): boolean { return untranslated('SoundManager::isInterrupting') }
}
