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

// Translated to TypeScript and changed: AudioEventInfo.h and INIAudioEventInfo.cpp.

import { AudioControl, AudioPriority, AudioType, type DynamicAudioEventInfo, type FieldParse, INI, type Ref, theAudioControlNames, theAudioPriorityNames, theSoundTypeNames } from './all.ts'

const fround = Math.fround

function parseDelay(ini: INI, _instance: unknown, store: Ref<AudioEventInfo>, _userData: unknown): void {
  const attribs = store.value

  const min = INI.scanInt(ini.getNextToken())
  const max = INI.scanInt(ini.getNextToken())

  attribs.m_delayMax = max
  attribs.m_delayMin = min
}

function parsePitchShift(ini: INI, _instance: unknown, store: Ref<AudioEventInfo>, _userData: unknown): void {
  const attribs = store.value

  const min = INI.scanReal(ini.getNextToken())
  const max = INI.scanReal(ini.getNextToken())

  attribs.m_pitchShiftMin = fround(1 + fround(min / 100))
  attribs.m_pitchShiftMax = fround(1 + fround(max / 100))
}

export class AudioEventInfo {
  /** This name matches the name of the AudioEventRTS */
  m_audioName: string = ''
  /** For music tracks, this is the filename of the track */
  m_filename: string = ''

  /** Desired volume of this audio */
  m_volume: number = 0
  /** Desired volume shift of the audio */
  m_volumeShift: number = 0
  /** Clamped minimum value, useful when muting sound effects */
  m_minVolume: number = 0
  /** minimum pitch shift value */
  m_pitchShiftMin: number = 0
  /** maximum pitch shift value */
  m_pitchShiftMax: number = 0
  /** minimum delay before we'll fire up another one of these */
  m_delayMin: number = 0
  /** maximum delay before we'll fire up another one of these */
  m_delayMax: number = 0
  /** Limit to the number of these sounds that can be fired up simultaneously */
  m_limit: number = 0
  /** number of times to loop this sound */
  m_loopCount: number = 0

  /** Priority of this sound */
  m_priority: AudioPriority = AudioPriority.AP_LOWEST
  /** Type of sound */
  m_type: number = 0
  /** control of sound */
  m_control: number = 0

  /** Sounds to play in the wee hours of the morning */
  m_soundsMorning: string[] = []
  /** Default sounds to play */
  m_sounds: string[] = []
  /** Sounds to play at night */
  m_soundsNight: string[] = []
  /** Sounds to play in the evening */
  m_soundsEvening: string[] = []

  m_attackSounds: string[] = []
  m_decaySounds: string[] = []

  /** When performing low pass filters, what is the maximum frequency heard, expressed as a percentage? */
  m_lowPassFreq: number = 0
  /** less than this distance and the sound behaves as though it is at minDistance */
  m_minDistance: number = 0
  /** greater than this distance and the sound behaves as though it is muted */
  m_maxDistance: number = 0

  /** This should be either Music, Streaming or SoundEffect */
  m_soundType: AudioType = AudioType.AT_Music

  /** the parse table for INI definition. Its last line is the reference's: with a wrong name the original reads on behind the table. */
  static readonly m_audioEventInfo: readonly FieldParse<AudioEventInfo>[] = [
    ['Filename', INI.parseAsciiString, null, 'm_filename'],
    ['Volume', INI.parsePercentToReal, null, 'm_volume'],
    ['VolumeShift', INI.parsePercentToReal, null, 'm_volumeShift'],
    ['MinVolume', INI.parsePercentToReal, null, 'm_minVolume'],
    ['PitchShift', parsePitchShift, null, 0],
    ['Delay', parseDelay, null, 0],
    ['Limit', INI.parseInt, null, 'm_limit'],
    ['LoopCount', INI.parseInt, null, 'm_loopCount'],
    ['Priority', INI.parseIndexList, theAudioPriorityNames, 'm_priority'],
    ['Type', INI.parseBitString32, theSoundTypeNames, 'm_type'],
    ['Control', INI.parseBitString32, theAudioControlNames, 'm_control'],
    ['Sounds', INI.parseSoundsList, null, 'm_sounds'],
    ['SoundsNight', INI.parseSoundsList, null, 'm_soundsNight'],
    ['SoundsEvening', INI.parseSoundsList, null, 'm_soundsEvening'],
    ['SoundsMorning', INI.parseSoundsList, null, 'm_soundsMorning'],
    ['Attack', INI.parseSoundsList, null, 'm_attackSounds'],
    ['Decay', INI.parseSoundsList, null, 'm_decaySounds'],
    ['MinRange', INI.parseReal, null, 'm_minDistance'],
    ['MaxRange', INI.parseReal, null, 'm_maxDistance'],
    ['LowPassCutoff', INI.parsePercentToReal, null, 'm_lowPassFreq'],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<AudioEventInfo>[] {
    return AudioEventInfo.m_audioEventInfo
  }

  destroy(): void {}

  /** If true, this sound is only defined on the current level and can be deleted when that level ends */
  isLevelSpecific(): boolean {
    return false
  }
  /** If this object is REALLY a DynamicAudioEventInfo, return a pointer to the derived class */
  getDynamicAudioEventInfo(): DynamicAudioEventInfo | null {
    return null
  }

  /**
   * Is this a permenant sound? That is, if I start this sound up, will it ever end
   * "on its own" or only if I explicitly kill it?
   */
  isPermanentSound(): boolean {
    return (this.m_control & AudioControl.AC_LOOP) !== 0 && this.m_loopCount === 0
  }
  /** operator=, which the compiler writes in the C++ */
  set(that: AudioEventInfo): this {
    this.m_audioName = that.m_audioName
    this.m_filename = that.m_filename
    this.m_volume = that.m_volume
    this.m_volumeShift = that.m_volumeShift
    this.m_minVolume = that.m_minVolume
    this.m_pitchShiftMin = that.m_pitchShiftMin
    this.m_pitchShiftMax = that.m_pitchShiftMax
    this.m_delayMin = that.m_delayMin
    this.m_delayMax = that.m_delayMax
    this.m_limit = that.m_limit
    this.m_loopCount = that.m_loopCount
    this.m_priority = that.m_priority
    this.m_type = that.m_type
    this.m_control = that.m_control
    this.m_soundsMorning = that.m_soundsMorning.slice()
    this.m_sounds = that.m_sounds.slice()
    this.m_soundsNight = that.m_soundsNight.slice()
    this.m_soundsEvening = that.m_soundsEvening.slice()
    this.m_attackSounds = that.m_attackSounds.slice()
    this.m_decaySounds = that.m_decaySounds.slice()
    this.m_lowPassFreq = that.m_lowPassFreq
    this.m_minDistance = that.m_minDistance
    this.m_maxDistance = that.m_maxDistance
    this.m_soundType = that.m_soundType
    return this
  }
  destroy(): void { return untranslated('AudioEventInfo::~AudioEventInfo') }
  isLevelSpecific(): boolean { return untranslated('AudioEventInfo::isLevelSpecific') }
  getDynamicAudioEventInfo(): DynamicAudioEventInfo | null { return untranslated('AudioEventInfo::getDynamicAudioEventInfo') }
  isPermanentSound(): boolean { return untranslated('AudioEventInfo::isPermanentSound') }
  getFieldParse(): FieldParse | null { return untranslated('AudioEventInfo::getFieldParse') }
}
