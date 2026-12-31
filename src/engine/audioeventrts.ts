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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/AudioEventRTS.h. Take this line away when the file is translated.

import { AudioEventInfo, AudioPriority, AudioType, Coord3D, DrawableID, ObjectID, OwnerType, PortionToPlay, type Ref, TimeOfDay, blank, untranslated } from './all.ts'
import { G } from './globals.ts'

export class AudioEventRTS {
  m_filenameToLoad: string = ''
  m_eventInfo: AudioEventInfo | null = null
  m_playingHandle: number = 0
  m_killThisHandle: number = 0
  m_eventName: string = ''
  m_attackName: string = ''
  m_decayName: string = ''
  m_priority: AudioPriority = 0 as AudioPriority
  m_volume: number = 0
  m_timeOfDay: TimeOfDay = 0 as TimeOfDay
  m_positionOfAudio: Coord3D = blank(() => new Coord3D())
  m_ownerType: OwnerType = 0 as OwnerType
  m_shouldFade: boolean = false
  m_isLogicalAudio: boolean = false
  m_uninterruptable: boolean = false
  m_pitchShift: number = 0
  m_volumeShift: number = 0
  m_delay: number = 0
  m_loopCount: number = 0
  m_playingAudioIndex: number = 0
  m_allCount: number = 0
  m_playerIndex: number = 0
  m_portionToPlayNext: PortionToPlay = 0 as PortionToPlay
  constructor(eventName = '') { if (eventName !== '') untranslated('AudioEventRTS::AudioEventRTS(const AsciiString &)') }
  static of_ObjectID(eventName: string, ownerID: ObjectID): AudioEventRTS { return untranslated('AudioEventRTS::AudioEventRTS(const AsciiString &, ObjectID)') }
  static of_DrawableID(eventName: string, drawableID: DrawableID): AudioEventRTS { return untranslated('AudioEventRTS::AudioEventRTS(const AsciiString &, DrawableID)') }
  static of_Coord3D(eventName: string, positionOfAudio: Coord3D | null): AudioEventRTS { return untranslated('AudioEventRTS::AudioEventRTS(const AsciiString &, const Coord3D *)') }
  destroy(): void { return untranslated('AudioEventRTS::~AudioEventRTS') }
  set(right: AudioEventRTS): AudioEventRTS { return untranslated('AudioEventRTS::operator=') }
  clone(): AudioEventRTS { return untranslated('AudioEventRTS::AudioEventRTS(const AudioEventRTS &)') }
  setEventName(name: string): void { return untranslated('AudioEventRTS::setEventName') }
  getEventName(): string { return untranslated('AudioEventRTS::getEventName') }
  generateFilename(): void { return untranslated('AudioEventRTS::generateFilename') }
  getFilename(): string { return untranslated('AudioEventRTS::getFilename') }
  generatePlayInfo(): void { return untranslated('AudioEventRTS::generatePlayInfo') }
  getPitchShift(): number { return untranslated('AudioEventRTS::getPitchShift') }
  getVolumeShift(): number { return untranslated('AudioEventRTS::getVolumeShift') }
  getAttackFilename(): string { return untranslated('AudioEventRTS::getAttackFilename') }
  getDecayFilename(): string { return untranslated('AudioEventRTS::getDecayFilename') }
  getDelay(): number { return untranslated('AudioEventRTS::getDelay') }
  decrementDelay(timeToDecrement: number): void { return untranslated('AudioEventRTS::decrementDelay') }
  getNextPlayPortion(): PortionToPlay { return untranslated('AudioEventRTS::getNextPlayPortion') }
  advanceNextPlayPortion(): void { return untranslated('AudioEventRTS::advanceNextPlayPortion') }
  setNextPlayPortion(ptp: PortionToPlay): void { return untranslated('AudioEventRTS::setNextPlayPortion') }
  decreaseLoopCount(): void { return untranslated('AudioEventRTS::decreaseLoopCount') }
  hasMoreLoops(): boolean { return untranslated('AudioEventRTS::hasMoreLoops') }
  setAudioEventInfo(eventInfo: AudioEventInfo | null): void { return untranslated('AudioEventRTS::setAudioEventInfo') }
  getAudioEventInfo(): AudioEventInfo | null { return untranslated('AudioEventRTS::getAudioEventInfo') }
  setPlayingHandle(handle: number): void { return untranslated('AudioEventRTS::setPlayingHandle') }
  getPlayingHandle(): number { return untranslated('AudioEventRTS::getPlayingHandle') }
  setPosition(pos: Coord3D | null): void { return untranslated('AudioEventRTS::setPosition') }
  getPosition(): Coord3D | null { return untranslated('AudioEventRTS::getPosition') }
  setObjectID(objID: ObjectID): void { return untranslated('AudioEventRTS::setObjectID') }
  getObjectID(): ObjectID { return untranslated('AudioEventRTS::getObjectID') }
  isDead(): boolean { return untranslated('AudioEventRTS::isDead') }
  getOwnerType(): OwnerType { return untranslated('AudioEventRTS::getOwnerType') }
  setDrawableID(drawID: DrawableID): void { return untranslated('AudioEventRTS::setDrawableID') }
  getDrawableID(): DrawableID { return untranslated('AudioEventRTS::getDrawableID') }
  setTimeOfDay(tod: TimeOfDay): void { return untranslated('AudioEventRTS::setTimeOfDay') }
  getTimeOfDay(): TimeOfDay { return untranslated('AudioEventRTS::getTimeOfDay') }
  setHandleToKill(handleToKill: number): void { return untranslated('AudioEventRTS::setHandleToKill') }
  getHandleToKill(): number { return untranslated('AudioEventRTS::getHandleToKill') }
  setShouldFade(shouldFade: boolean): void { return untranslated('AudioEventRTS::setShouldFade') }
  getShouldFade(): boolean { return untranslated('AudioEventRTS::getShouldFade') }
  setIsLogicalAudio(isLogicalAudio: boolean): void { return untranslated('AudioEventRTS::setIsLogicalAudio') }
  getIsLogicalAudio(): boolean { return untranslated('AudioEventRTS::getIsLogicalAudio') }
  isPositionalAudio(): boolean { return untranslated('AudioEventRTS::isPositionalAudio') }
  isCurrentlyPlaying(): boolean { return untranslated('AudioEventRTS::isCurrentlyPlaying') }
  getAudioPriority(): AudioPriority { return untranslated('AudioEventRTS::getAudioPriority') }
  setAudioPriority(newPriority: AudioPriority): void { return untranslated('AudioEventRTS::setAudioPriority') }
  getVolume(): number { return untranslated('AudioEventRTS::getVolume') }
  setVolume(vol: number): void { return untranslated('AudioEventRTS::setVolume') }
  getPlayerIndex(): number { return untranslated('AudioEventRTS::getPlayerIndex') }
  setPlayerIndex(playerNdx: number): void { return untranslated('AudioEventRTS::setPlayerIndex') }
  getPlayingAudioIndex(): number { return untranslated('AudioEventRTS::getPlayingAudioIndex') }
  setPlayingAudioIndex(pai: number): void { return untranslated('AudioEventRTS::setPlayingAudioIndex') }
  getUninterruptable(): boolean { return untranslated('AudioEventRTS::getUninterruptable') }
  setUninterruptable(uninterruptable: boolean): void { return untranslated('AudioEventRTS::setUninterruptable') }
  getCurrentPosition(): Coord3D | null { return untranslated('AudioEventRTS::getCurrentPosition') }
  generateFilenamePrefix(audioTypeToPlay: AudioType, localized: boolean): string { return untranslated('AudioEventRTS::generateFilenamePrefix') }
  generateFilenameExtension(audioTypeToPlay: AudioType): string { return untranslated('AudioEventRTS::generateFilenameExtension') }
  adjustForLocalization(strToAdjust: Ref<string>): void { return untranslated('AudioEventRTS::adjustForLocalization') }
}

export class DynamicAudioEventRTS {
  m_event: AudioEventRTS = blank(() => new AudioEventRTS())
  /** The C++ has others: (const AudioEventRTS &) */
  constructor() {  }
  destroy(): void { return untranslated('DynamicAudioEventRTS::~DynamicAudioEventRTS') }
}

G.DynamicAudioEventRTS = DynamicAudioEventRTS
