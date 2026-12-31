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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameAudio.h. Take this line away when the file is translated.

import { AudioAffect, AudioEventInfo, type AudioEventRTS, AudioRequest, AudioSettings, AudioType, Coord3D, type FieldParse, MiscAudio, MusicManager, SoundManager, SubsystemInterface, blank, untranslated } from './all.ts'

export class AudioManager extends SubsystemInterface {
  m_audioSettings: AudioSettings | null = null
  m_miscAudio: MiscAudio | null = null
  m_music: MusicManager | null = null
  m_sound: SoundManager | null = null
  m_listenerPosition: Coord3D = blank(() => new Coord3D())
  m_listenerOrientation: Coord3D = blank(() => new Coord3D())
  m_audioRequests: (AudioRequest | null)[] = []
  m_musicTracks: (string)[] = []
  m_allAudioEventInfo: Map<string, AudioEventInfo | null> = new Map()
  theAudioHandlePool: number = 0
  m_adjustedVolumes: ([string, number])[] = []
  m_musicVolume: number = 0
  m_soundVolume: number = 0
  m_sound3DVolume: number = 0
  m_speechVolume: number = 0
  m_scriptMusicVolume: number = 0
  m_scriptSoundVolume: number = 0
  m_scriptSound3DVolume: number = 0
  m_scriptSpeechVolume: number = 0
  m_systemMusicVolume: number = 0
  m_systemSoundVolume: number = 0
  m_systemSound3DVolume: number = 0
  m_systemSpeechVolume: number = 0
  m_zoomVolume: number = 0
  m_silentAudioEvent: AudioEventRTS | null = null
  m_savedValues: number | null = null
  m_speechOn: boolean = false
  m_soundOn: boolean = false
  m_sound3DOn: boolean = false
  m_musicOn: boolean = false
  m_volumeHasChanged: boolean = false
  m_hardwareAccel: boolean = false
  m_surroundSpeakers: boolean = false
  m_musicPlayingFromCD: boolean = false
  m_disallowSpeech: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('AudioManager::~AudioManager') }
  override init(): void { return untranslated('AudioManager::init') }
  override postProcessLoad(): void { return untranslated('AudioManager::postProcessLoad') }
  override reset(): void { return untranslated('AudioManager::reset') }
  override update(): void { return untranslated('AudioManager::update') }
  stopAudio(which: AudioAffect): void { return untranslated('AudioManager::stopAudio = 0') }
  pauseAudio(which: AudioAffect): void { return untranslated('AudioManager::pauseAudio = 0') }
  resumeAudio(which: AudioAffect): void { return untranslated('AudioManager::resumeAudio = 0') }
  pauseAmbient(shouldPause: boolean): void { return untranslated('AudioManager::pauseAmbient = 0') }
  loseFocus(): void { return untranslated('AudioManager::loseFocus') }
  regainFocus(): void { return untranslated('AudioManager::regainFocus') }
  addAudioEvent(eventToAdd: AudioEventRTS | null): number { return untranslated('AudioManager::addAudioEvent') }
  removeAudioEvent(audioEvent: number): void { return untranslated('AudioManager::removeAudioEvent') }
  killAudioEventImmediately(audioEvent: number): void { return untranslated('AudioManager::killAudioEventImmediately = 0') }
  isValidAudioEvent(eventToCheck: AudioEventRTS | null): boolean { return untranslated('AudioManager::isValidAudioEvent') }
  addTrackName(trackName: string): void { return untranslated('AudioManager::addTrackName') }
  nextTrackName(currentTrack: string): string { return untranslated('AudioManager::nextTrackName') }
  prevTrackName(currentTrack: string): string { return untranslated('AudioManager::prevTrackName') }
  nextMusicTrack(): void { return untranslated('AudioManager::nextMusicTrack = 0') }
  prevMusicTrack(): void { return untranslated('AudioManager::prevMusicTrack = 0') }
  isMusicPlaying(): boolean { return untranslated('AudioManager::isMusicPlaying = 0') }
  hasMusicTrackCompleted(trackName: string, numberOfTimes: number): boolean { return untranslated('AudioManager::hasMusicTrackCompleted = 0') }
  getMusicTrackName(): string { return untranslated('AudioManager::getMusicTrackName = 0') }
  setAudioEventEnabled(eventToAffect: string, enable: boolean): void { return untranslated('AudioManager::setAudioEventEnabled') }
  setAudioEventVolumeOverride(eventToAffect: string, newVolume: number): void { return untranslated('AudioManager::setAudioEventVolumeOverride') }
  removeAudioEvent_AsciiString(eventToRemove: string): void { return untranslated('AudioManager::removeAudioEvent(AsciiString)') }
  removeDisabledEvents(): void { return untranslated('AudioManager::removeDisabledEvents') }
  getInfoForAudioEvent(eventToFindAndFill: AudioEventRTS | null): void { return untranslated('AudioManager::getInfoForAudioEvent') }
  isCurrentlyPlaying(handle: number): boolean { return untranslated('AudioManager::isCurrentlyPlaying') }
  openDevice(): void { return untranslated('AudioManager::openDevice = 0') }
  closeDevice(): void { return untranslated('AudioManager::closeDevice = 0') }
  getDevice(): void | null { return untranslated('AudioManager::getDevice = 0') }
  notifyOfAudioCompletion(audioCompleted: number, flags: number): void { return untranslated('AudioManager::notifyOfAudioCompletion = 0') }
  getProviderCount(): number { return untranslated('AudioManager::getProviderCount = 0') }
  getProviderName(providerNum: number): string { return untranslated('AudioManager::getProviderName = 0') }
  getProviderIndex(providerName: string): number { return untranslated('AudioManager::getProviderIndex = 0') }
  selectProvider(providerNdx: number): void { return untranslated('AudioManager::selectProvider = 0') }
  unselectProvider(): void { return untranslated('AudioManager::unselectProvider = 0') }
  getSelectedProvider(): number { return untranslated('AudioManager::getSelectedProvider = 0') }
  setSpeakerType(speakerType: number): void { return untranslated('AudioManager::setSpeakerType = 0') }
  getSpeakerType(): number { return untranslated('AudioManager::getSpeakerType = 0') }
  translateSpeakerTypeToUnsignedInt(speakerType: string): number { return untranslated('AudioManager::translateSpeakerTypeToUnsignedInt') }
  translateUnsignedIntToSpeakerType(speakerType: number): string { return untranslated('AudioManager::translateUnsignedIntToSpeakerType') }
  getNum2DSamples(): number { return untranslated('AudioManager::getNum2DSamples = 0') }
  getNum3DSamples(): number { return untranslated('AudioManager::getNum3DSamples = 0') }
  getNumStreams(): number { return untranslated('AudioManager::getNumStreams = 0') }
  doesViolateLimit(event: AudioEventRTS | null): boolean { return untranslated('AudioManager::doesViolateLimit = 0') }
  isPlayingLowerPriority(event: AudioEventRTS | null): boolean { return untranslated('AudioManager::isPlayingLowerPriority = 0') }
  isPlayingAlready(event: AudioEventRTS | null): boolean { return untranslated('AudioManager::isPlayingAlready = 0') }
  isObjectPlayingVoice(objID: number): boolean { return untranslated('AudioManager::isObjectPlayingVoice = 0') }
  adjustVolumeOfPlayingAudio(eventName: string, newVolume: number): void { return untranslated('AudioManager::adjustVolumeOfPlayingAudio = 0') }
  removePlayingAudio(eventName: string): void { return untranslated('AudioManager::removePlayingAudio = 0') }
  removeAllDisabledAudio(): void { return untranslated('AudioManager::removeAllDisabledAudio = 0') }
  isOn(whichToGet: AudioAffect): boolean { return untranslated('AudioManager::isOn') }
  setOn(turnOn: boolean, whichToAffect: AudioAffect): void { return untranslated('AudioManager::setOn') }
  setVolume(volume: number, whichToAffect: AudioAffect): void { return untranslated('AudioManager::setVolume') }
  getVolume(whichToGet: AudioAffect): number { return untranslated('AudioManager::getVolume') }
  set3DVolumeAdjustment(volumeAdjustment: number): void { return untranslated('AudioManager::set3DVolumeAdjustment') }
  has3DSensitiveStreamsPlaying(): boolean { return untranslated('AudioManager::has3DSensitiveStreamsPlaying = 0') }
  getHandleForBink(): void | null { return untranslated('AudioManager::getHandleForBink = 0') }
  releaseHandleForBink(): void { return untranslated('AudioManager::releaseHandleForBink = 0') }
  friend_forcePlayAudioEventRTS(eventToPlay: AudioEventRTS | null): void { return untranslated('AudioManager::friend_forcePlayAudioEventRTS = 0') }
  setListenerPosition(newListenerPos: Coord3D | null, newListenerOrientation: Coord3D | null): void { return untranslated('AudioManager::setListenerPosition') }
  getListenerPosition(): Coord3D | null { return untranslated('AudioManager::getListenerPosition') }
  allocateAudioRequest(useAudioEvent: boolean): AudioRequest | null { return untranslated('AudioManager::allocateAudioRequest') }
  releaseAudioRequest(requestToRelease: AudioRequest | null): void { return untranslated('AudioManager::releaseAudioRequest') }
  appendAudioRequest(m_request: AudioRequest | null): void { return untranslated('AudioManager::appendAudioRequest') }
  processRequestList(): void { return untranslated('AudioManager::processRequestList') }
  newAudioEventInfo(newEventName: string): AudioEventInfo | null { return untranslated('AudioManager::newAudioEventInfo') }
  addAudioEventInfo(newEventInfo: AudioEventInfo | null): void { return untranslated('AudioManager::addAudioEventInfo') }
  findAudioEventInfo(eventName: string): AudioEventInfo | null { return untranslated('AudioManager::findAudioEventInfo') }
  getAudioSettings(): AudioSettings | null { return untranslated('AudioManager::getAudioSettings') }
  getMiscAudio(): MiscAudio | null { return untranslated('AudioManager::getMiscAudio') }
  releaseAudioEventRTS(eventToRelease: AudioEventRTS | null): void { return untranslated('AudioManager::releaseAudioEventRTS') }
  friend_getAudioSettings(): AudioSettings | null { return untranslated('AudioManager::friend_getAudioSettings') }
  friend_getMiscAudio(): MiscAudio | null { return untranslated('AudioManager::friend_getMiscAudio') }
  getFieldParseTable(): FieldParse | null { return untranslated('AudioManager::getFieldParseTable') }
  getValidSilentAudioEvent(): AudioEventRTS | null { return untranslated('AudioManager::getValidSilentAudioEvent') }
  setHardwareAccelerated(accel: boolean): void { return untranslated('AudioManager::setHardwareAccelerated') }
  getHardwareAccelerated(): boolean { return untranslated('AudioManager::getHardwareAccelerated') }
  setSpeakerSurround(surround: boolean): void { return untranslated('AudioManager::setSpeakerSurround') }
  getSpeakerSurround(): boolean { return untranslated('AudioManager::getSpeakerSurround') }
  refreshCachedVariables(): void { return untranslated('AudioManager::refreshCachedVariables') }
  setPreferredProvider(providerNdx: string): void { return untranslated('AudioManager::setPreferredProvider = 0') }
  setPreferredSpeaker(speakerType: string): void { return untranslated('AudioManager::setPreferredSpeaker = 0') }
  getAudioLengthMS(event: AudioEventRTS | null): number { return untranslated('AudioManager::getAudioLengthMS') }
  getFileLengthMS(strToLoad: string): number { return untranslated('AudioManager::getFileLengthMS = 0') }
  closeAnySamplesUsingFile(fileToClose: void | null): void { return untranslated('AudioManager::closeAnySamplesUsingFile = 0') }
  isMusicAlreadyLoaded(): boolean { return untranslated('AudioManager::isMusicAlreadyLoaded') }
  isMusicPlayingFromCD(): boolean { return untranslated('AudioManager::isMusicPlayingFromCD') }
  getDisallowSpeech(): boolean { return untranslated('AudioManager::getDisallowSpeech') }
  setDisallowSpeech(disallowSpeech: boolean): void { return untranslated('AudioManager::setDisallowSpeech') }
  findAllAudioEventsOfType(audioType: AudioType, allEvents: (AudioEventInfo | null)[]): void { return untranslated('AudioManager::findAllAudioEventsOfType') }
  getAllAudioEvents(): Map<string, AudioEventInfo | null> { return untranslated('AudioManager::getAllAudioEvents') }
  getZoomVolume(): number { return untranslated('AudioManager::getZoomVolume') }
  isCurrentProviderHardwareAccelerated(): boolean { return untranslated('AudioManager::isCurrentProviderHardwareAccelerated') }
  isCurrentSpeakerTypeSurroundSound(): boolean { return untranslated('AudioManager::isCurrentSpeakerTypeSurroundSound') }
  shouldPlayLocally(audioEvent: AudioEventRTS | null): boolean { return untranslated('AudioManager::shouldPlayLocally') }
  setDeviceListenerPosition(): void { return untranslated('AudioManager::setDeviceListenerPosition = 0') }
  allocateNewHandle(): number { return untranslated('AudioManager::allocateNewHandle') }
  removeLevelSpecificAudioEventInfos(): void { return untranslated('AudioManager::removeLevelSpecificAudioEventInfos') }
  removeAllAudioRequests(): void { return untranslated('AudioManager::removeAllAudioRequests') }
}
