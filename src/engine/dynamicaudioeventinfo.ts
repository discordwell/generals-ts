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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/DynamicAudioEventInfo.h. Take this line away when the file is translated.

import { AudioEventInfo, AudioPriority, Xfer, untranslated } from './all.ts'

export class DynamicAudioEventInfo extends AudioEventInfo {
  m_overriddenFields: unknown = null
  m_originalName: string = ''
  /** The C++ has others: (const AudioEventInfo &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AudioEventInfo>));  }
  override destroy(): void { return untranslated('DynamicAudioEventInfo::~DynamicAudioEventInfo') }
  override isLevelSpecific(): boolean { return untranslated('DynamicAudioEventInfo::isLevelSpecific') }
  override getDynamicAudioEventInfo(): DynamicAudioEventInfo | null { return untranslated('DynamicAudioEventInfo::getDynamicAudioEventInfo') }
  overrideAudioName(newName: string): void { return untranslated('DynamicAudioEventInfo::overrideAudioName') }
  overrideLoopFlag(newLoopFlag: boolean): void { return untranslated('DynamicAudioEventInfo::overrideLoopFlag') }
  overrideLoopCount(newLoopCount: number): void { return untranslated('DynamicAudioEventInfo::overrideLoopCount') }
  overrideVolume(newVolume: number): void { return untranslated('DynamicAudioEventInfo::overrideVolume') }
  overrideMinVolume(newMinVolume: number): void { return untranslated('DynamicAudioEventInfo::overrideMinVolume') }
  overrideMinRange(newMinRange: number): void { return untranslated('DynamicAudioEventInfo::overrideMinRange') }
  overrideMaxRange(newMaxRange: number): void { return untranslated('DynamicAudioEventInfo::overrideMaxRange') }
  overridePriority(newPriority: AudioPriority): void { return untranslated('DynamicAudioEventInfo::overridePriority') }
  wasAudioNameOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasAudioNameOverriden') }
  wasLoopFlagOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasLoopFlagOverriden') }
  wasLoopCountOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasLoopCountOverriden') }
  wasVolumeOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasVolumeOverriden') }
  wasMinVolumeOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasMinVolumeOverriden') }
  wasMinRangeOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasMinRangeOverriden') }
  wasMaxRangeOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasMaxRangeOverriden') }
  wasPriorityOverriden(): boolean { return untranslated('DynamicAudioEventInfo::wasPriorityOverriden') }
  getOriginalName(): string { return untranslated('DynamicAudioEventInfo::getOriginalName') }
  xferNoName(xfer: Xfer | null): void { return untranslated('DynamicAudioEventInfo::xferNoName') }
}
