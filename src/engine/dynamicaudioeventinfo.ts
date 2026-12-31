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

// Translated to TypeScript and changed: DynamicAudioEventInfo.cpp and DynamicAudioEventInfo.h.

import { AudioControl, AudioEventInfo, AudioPriority, BitFlags, DynamicAudioEventInfo_OverriddenFields, type Xfer, XferMode, ref, refTo } from './all.ts'

const {
  OVERRIDE_NAME, OVERRIDE_LOOP_FLAG, OVERRIDE_LOOP_COUNT, OVERRIDE_VOLUME, OVERRIDE_MIN_VOLUME, OVERRIDE_MIN_RANGE, OVERRIDE_MAX_RANGE, OVERRIDE_PRIORITY, OVERRIDE_COUNT,
} = DynamicAudioEventInfo_OverriddenFields

/** Derivation of AudioEventInfo structure, for customized sounds */
export class DynamicAudioEventInfo extends AudioEventInfo {
  m_overriddenFields: BitFlags = new BitFlags(OVERRIDE_COUNT, [])
  /** Retain the original name so we can look it up later */
  m_originalName: string = ''

  /** Initialize AudioEventInfo portion of DynamicAudioEventInfo as copy. Without `baseInfo` the constructor without parameters. */
  constructor(baseInfo: AudioEventInfo | null = null) {
    super()
    if (baseInfo) this.set(baseInfo)
  }

  override destroy(): void {
    super.destroy()
  }

  /** Override; dynamic audio events are used only for level-specific stuff at the moment */
  override isLevelSpecific(): boolean {
    return true
  }

  /** Override; cheap dynamic casting */
  override getDynamicAudioEventInfo(): DynamicAudioEventInfo | null {
    return this
  }

  /** Override; change the name of this audio event */
  overrideAudioName(newName: string): void {
    // Record new name. Needed later for load & save
    this.m_originalName = this.m_audioName

    this.m_overriddenFields.set(OVERRIDE_NAME)

    this.m_audioName = newName
  }

  /** Override; change the looping property of this audio event */
  overrideLoopFlag(newLoopFlag: boolean): void {
    this.m_overriddenFields.set(OVERRIDE_LOOP_FLAG)

    if (newLoopFlag) this.m_control = (this.m_control | AudioControl.AC_LOOP) >>> 0
    else this.m_control = (this.m_control & ~AudioControl.AC_LOOP) >>> 0
  }

  /** Override; change the looping properties of this audio event */
  overrideLoopCount(newLoopCount: number): void {
    this.m_overriddenFields.set(OVERRIDE_LOOP_COUNT)

    this.m_loopCount = newLoopCount
  }

  /** Override; change the volume of this audio event */
  overrideVolume(newVolume: number): void {
    this.m_overriddenFields.set(OVERRIDE_VOLUME)

    this.m_volume = newVolume
  }

  /** Override; change the minimum volume of this audio event */
  overrideMinVolume(newMinVolume: number): void {
    this.m_overriddenFields.set(OVERRIDE_MIN_VOLUME)

    this.m_minVolume = newMinVolume
  }

  /** Override; change the minimum range of this audio event */
  overrideMinRange(newMinRange: number): void {
    this.m_overriddenFields.set(OVERRIDE_MIN_RANGE)

    this.m_minDistance = newMinRange
  }

  /** Override; change the maximum range of this audio event */
  overrideMaxRange(newMaxRange: number): void {
    this.m_overriddenFields.set(OVERRIDE_MAX_RANGE)

    this.m_maxDistance = newMaxRange
  }

  /** Override; change the priority of this audio event */
  overridePriority(newPriority: AudioPriority): void {
    this.m_overriddenFields.set(OVERRIDE_PRIORITY)

    this.m_priority = newPriority
  }

  /** Query: was overrideAudioName called? */
  wasAudioNameOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_NAME)
  }

  /** Query: was overrideLoopFlag called? */
  wasLoopFlagOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_LOOP_FLAG)
  }

  /** Query: was overrideLoopCount called? */
  wasLoopCountOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_LOOP_COUNT)
  }

  /** Query: was overrideVolume called? */
  wasVolumeOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_VOLUME)
  }

  /** Query: was overrideMinVolume called? */
  wasMinVolumeOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_MIN_VOLUME)
  }

  /** Query: was overrideMinRange called? */
  wasMinRangeOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_MIN_RANGE)
  }

  /** Query: was overrideMaxRange called? */
  wasMaxRangeOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_MAX_RANGE)
  }

  /** Query: was overridePriority called? */
  wasPriorityOverriden(): boolean {
    return this.m_overriddenFields.test(OVERRIDE_PRIORITY)
  }

  /** Get the name of the INI entry this event info was derived from */
  getOriginalName(): string {
    if (this.wasAudioNameOverriden()) {
      return this.m_originalName
    } else {
      return this.m_audioName
    }
  }

  /** Transfer all overridden fields except the customized name */
  xferNoName(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // The default BitFlags xfer function is really strange. It also requires us to name our
    // bits, which I don't want to do, since it forces anyone who has the same number of bits
    // as us to use our names. Instead, just transfer directly and count on our local version
    // to keep things straight, If you change the list, be sure to change this code too...
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const overriddenFlags = ref(0)
      xfer!.xferUnsignedByte(overriddenFlags)
      for (let field = 0; field < OVERRIDE_COUNT; field++) {
        this.m_overriddenFields.set(field, (overriddenFlags.value & (1 << field)) !== 0)
      }
    } else {
      const overriddenFlags = ref(0)
      for (let field = 0; field < OVERRIDE_COUNT; field++) {
        if (this.m_overriddenFields.test(field)) overriddenFlags.value |= 1 << field
      }
      xfer!.xferUnsignedByte(overriddenFlags)
    }

    if (this.wasLoopFlagOverriden()) {
      const loopFlag = ref((this.m_control & AudioControl.AC_LOOP) !== 0)
      xfer!.xferBool(loopFlag)
      if (loopFlag.value) {
        this.m_control = (this.m_control | AudioControl.AC_LOOP) >>> 0
      } else {
        this.m_control = (this.m_control & ~AudioControl.AC_LOOP) >>> 0
      }
    }

    if (this.wasLoopCountOverriden()) xfer!.xferInt(refTo(this, 'm_loopCount'))

    if (this.wasVolumeOverriden()) xfer!.xferReal(refTo(this, 'm_volume'))

    if (this.wasMinVolumeOverriden()) xfer!.xferReal(refTo(this, 'm_minVolume'))

    if (this.wasMinRangeOverriden()) xfer!.xferReal(refTo(this, 'm_minDistance'))

    if (this.wasMaxRangeOverriden()) xfer!.xferReal(refTo(this, 'm_maxDistance'))

    if (this.wasPriorityOverriden()) {
      const priority = ref(this.m_priority & 0xff)
      xfer!.xferUnsignedByte(priority)
      this.m_priority = priority.value as AudioPriority
    }
  }
}
