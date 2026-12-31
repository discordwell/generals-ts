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

// Translated to TypeScript and changed: NullAudioManager.h of GeneralsX. Sound for a game without a screen: nothing is heard, and every sound has the length 0.

import { type AudioAffect, type AudioEventRTS, AudioManager } from './all.ts'

const PROVIDER_ERROR = 0xffffffff

export class NullAudioManager extends AudioManager {
  override stopAudio(_which: AudioAffect): void {}
  override pauseAudio(_which: AudioAffect): void {}
  override resumeAudio(_which: AudioAffect): void {}
  override pauseAmbient(_shouldPause: boolean): void {}
  override killAudioEventImmediately(_audioEvent: number): void {}
  override nextMusicTrack(): void {}
  override prevMusicTrack(): void {}
  override isMusicPlaying(): boolean { return false }
  override hasMusicTrackCompleted(_trackName: string, _numberOfTimes: number): boolean { return false }
  override getMusicTrackName(): string { return '' }
  override openDevice(): void {}
  override closeDevice(): void {}
  override getDevice(): unknown { return null }
  override notifyOfAudioCompletion(_audioCompleted: number, _flags: number): void {}
  override getProviderCount(): number { return 0 }
  override getProviderName(_providerNum: number): string { return '' }
  override getProviderIndex(_providerName: string): number { return PROVIDER_ERROR }
  override selectProvider(_providerNdx: number): void {}
  override unselectProvider(): void {}
  override getSelectedProvider(): number { return PROVIDER_ERROR }
  override setSpeakerType(_speakerType: number): void {}
  override getSpeakerType(): number { return 0 }
  override getNum2DSamples(): number { return 0 }
  override getNum3DSamples(): number { return 0 }
  override getNumStreams(): number { return 0 }
  override doesViolateLimit(_event: AudioEventRTS | null): boolean { return false }
  override isPlayingLowerPriority(_event: AudioEventRTS | null): boolean { return false }
  override isPlayingAlready(_event: AudioEventRTS | null): boolean { return false }
  override isObjectPlayingVoice(_objID: number): boolean { return false }
  override adjustVolumeOfPlayingAudio(_eventName: string, _newVolume: number): void {}
  override removePlayingAudio(_eventName: string): void {}
  override removeAllDisabledAudio(): void {}
  override has3DSensitiveStreamsPlaying(): boolean { return false }
  override getHandleForBink(): unknown { return null }
  override releaseHandleForBink(): void {}
  override friend_forcePlayAudioEventRTS(_eventToPlay: AudioEventRTS | null): void {}
  override setPreferredProvider(_providerNdx: string): void {}
  override setPreferredSpeaker(_speakerType: string): void {}
  override getFileLengthMS(_strToLoad: string): number { return 0 }
  override closeAnySamplesUsingFile(_fileToClose: unknown): void {}
  override setDeviceListenerPosition(): void {}
  override isMusicAlreadyLoaded(): boolean { return true }
}
