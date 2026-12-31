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

// Translated to TypeScript and changed: ObjectDefectionHelper.cpp and ObjectDefectionHelper.h.

import {
  DEFECTION_DETECTION_TIME_MAX, DISABLEDMASK_ALL, type DisabledMaskType, G, type INI, type Module, ModuleData, type NameKeyType, ObjectHelper, ObjectStatusTypes, RGBColor,
  StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ObjectDefectionHelper')

export class ObjectDefectionHelperModuleData extends ModuleData {}

export class ObjectDefectionHelper extends ObjectHelper {
  /** The timer: absolute frames, not counters */
  m_defectionDetectionStart: number = 0
  m_defectionDetectionEnd: number = 0
  /** Keeps track of the flashing rate */
  m_defectionDetectionFlashPhase: number = 0
  /** AmericaInfPilot uses defect to become temporarily "invulnerable" */
  m_doDefectorFX: boolean = false

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ObjectDefectionHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getObjectDefectionHelperModuleData(): ObjectDefectionHelperModuleData {
    return this.getModuleData() as ObjectDefectionHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ObjectDefectionHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, ObjectDefectionHelperModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const obj = this.getObject()!
    const draw = obj.getDrawable()

    // if we are here, we should be an undetected defector, but
    // just in case someone has changed us behind our backs...
    if (!obj.getIsUndetectedDefector()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_defectionDetectionEnd) {
      obj.friend_setUndetectedDefector(false)

      // timer has reached zero, so we flash white once
      if (draw && this.m_doDefectorFX) {
        const white = new RGBColor(1, 1, 1)
        draw.flashAsSelected(white)

        const defectorVulnerableSound = G.TheAudio!.getMiscAudio()!.m_defectorTimerDingSound.clone()
        defectorVulnerableSound.setObjectID(obj.getID())
        G.TheAudio!.addAudioEvent(defectorVulnerableSound)
      }
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER // hey, we're done.
    }

    // dead or attacking... our cover is blown.
    if (obj.isEffectivelyDead() || obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_IS_FIRING_WEAPON)) {
      // This only handles attacks with weapons. The groupDoSpecialPower...() functions clear the flag too.
      obj.friend_setUndetectedDefector(false)
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER // hey, we're done.
    }

    // skip fx if merely 'invulnerable'
    if (draw && this.m_doDefectorFX) {
      const lastPhase = (toInt(this.m_defectionDetectionFlashPhase) & 1) !== 0 // were we in a flashy phase last frame?
      const timeLeft = (this.m_defectionDetectionEnd - now) >>> 0
      this.m_defectionDetectionFlashPhase = fround(this.m_defectionDetectionFlashPhase + fround(0.5 * fround(1 - fround(fround(timeLeft) / DEFECTION_DETECTION_TIME_MAX))))
      const thisPhase = (toInt(this.m_defectionDetectionFlashPhase) & 1) !== 0 // are we in a flashy phase this frame?

      if (lastPhase && !thisPhase) {
        draw.flashAsSelected()

        const defectorTimerSound = G.TheAudio!.getMiscAudio()!.m_defectorTimerTickSound.clone()
        defectorTimerSound.setObjectID(obj.getID())
        G.TheAudio!.addAudioEvent(defectorTimerSound)
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** The defection helper must ignore all disabled types. */
  override getDisabledTypesToProcess(): DisabledMaskType {
    return DISABLEDMASK_ALL
  }

  startDefectionTimer(numFrames: number, withDefectorFX = true): void {
    const obj = this.getObject()!

    if (!obj.getIsUndetectedDefector()) {
      this.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_FOREVER)
      return
    }

    const now = G.TheGameLogic!.getFrame()
    this.m_defectionDetectionStart = now
    this.m_defectionDetectionEnd = (now + numFrames) >>> 0
    this.m_defectionDetectionFlashPhase = 0
    this.m_doDefectorFX = withDefectorFX

    this.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version 1: the initial version. */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_defectionDetectionStart'))
    xfer!.xferUnsignedInt(refTo(this, 'm_defectionDetectionEnd'))
    xfer!.xferReal(refTo(this, 'm_defectionDetectionFlashPhase'))
    xfer!.xferBool(refTo(this, 'm_doDefectorFX'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
