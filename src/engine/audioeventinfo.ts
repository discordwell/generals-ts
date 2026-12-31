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
  destroy(): void { return untranslated('AudioEventInfo::~AudioEventInfo') }
  isLevelSpecific(): boolean { return untranslated('AudioEventInfo::isLevelSpecific') }
  getDynamicAudioEventInfo(): DynamicAudioEventInfo | null { return untranslated('AudioEventInfo::getDynamicAudioEventInfo') }
  isPermanentSound(): boolean { return untranslated('AudioEventInfo::isPermanentSound') }
  getFieldParse(): FieldParse | null { return untranslated('AudioEventInfo::getFieldParse') }
}
