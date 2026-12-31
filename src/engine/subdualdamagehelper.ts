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

// Translated to TypeScript and changed: SubdualDamageHelper.cpp and SubdualDamageHelper.h.

import {
  DISABLEDMASK_ALL, DamageInfo, DamageType, type DisabledMaskType, type INI, type Module, ModuleData, type NameKeyType, ObjectHelper, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('SubdualDamageHelper')

export class SubdualDamageHelperModuleData extends ModuleData {}

export class SubdualDamageHelper extends ObjectHelper {
  m_healingStepCountdown: number = 0

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SubdualDamageHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSubdualDamageHelperModuleData(): SubdualDamageHelperModuleData {
    return this.getModuleData() as SubdualDamageHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SubdualDamageHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, SubdualDamageHelperModuleData.buildFieldParse)
    return data
  }

  override getDisabledTypesToProcess(): DisabledMaskType {
    return DISABLEDMASK_ALL
  }

  override update(): UpdateSleepTime {
    const body = this.getObject()!.getBodyModule()!

    this.m_healingStepCountdown = (this.m_healingStepCountdown - 1) >>> 0 // 0 becomes the largest number
    if (this.m_healingStepCountdown > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE

    this.m_healingStepCountdown = body.getSubdualDamageHealRate()

    const removeSubdueDamage = new DamageInfo()
    removeSubdueDamage.in.m_damageType = DamageType.DAMAGE_SUBDUAL_UNRESISTABLE
    removeSubdueDamage.in.m_amount = -body.getSubdualDamageHealAmount()
    body.attemptDamage(removeSubdueDamage)

    if (body.hasAnySubdualDamage()) return UpdateSleepTime.UPDATE_SLEEP_NONE
    else return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  notifySubdualDamage(amount: number): void {
    if (amount > 0) {
      this.m_healingStepCountdown = this.getObject()!.getBodyModule()!.getSubdualDamageHealRate()
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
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

    xfer!.xferUnsignedInt(refTo(this, 'm_healingStepCountdown'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
