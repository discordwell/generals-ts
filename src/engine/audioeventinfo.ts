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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/AudioEventInfo.h. Take this line away when the file is translated.

import { AudioPriority, AudioType, DynamicAudioEventInfo, type FieldParse, untranslated } from './all.ts'

export class AudioEventInfo {
  m_audioName: string = ''
  m_filename: string = ''
  m_volume: number = 0
  m_volumeShift: number = 0
  m_minVolume: number = 0
  m_pitchShiftMin: number = 0
  m_pitchShiftMax: number = 0
  m_delayMin: number = 0
  m_delayMax: number = 0
  m_limit: number = 0
  m_loopCount: number = 0
  m_priority: AudioPriority = 0 as AudioPriority
  m_type: number = 0
  m_control: number = 0
  m_soundsMorning: (string)[] = []
  m_sounds: (string)[] = []
  m_soundsNight: (string)[] = []
  m_soundsEvening: (string)[] = []
  m_attackSounds: (string)[] = []
  m_decaySounds: (string)[] = []
  m_lowPassFreq: number = 0
  m_minDistance: number = 0
  m_maxDistance: number = 0
  m_soundType: AudioType = 0 as AudioType
  static m_audioEventInfo: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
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
