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

// Translated to TypeScript and changed: TempWeaponBonusHelper.cpp and TempWeaponBonusHelper.h.

import {
  DISABLEDMASK_ALL, type DisabledMaskType, G, type INI, type Module, ModuleData, type NameKeyType, ObjectHelper, StaticNameKey, type Thing, TintStatus, UPDATE_SLEEP, UpdateSleepTime,
  WeaponBonusConditionType, type Xfer, XferType, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('TempWeaponBonusHelper')

export class TempWeaponBonusHelperModuleData extends ModuleData {}

export class TempWeaponBonusHelper extends ObjectHelper {
  m_currentBonus: WeaponBonusConditionType = WeaponBonusConditionType.WEAPONBONUSCONDITION_INVALID
  m_frameToRemove: number = 0

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new TempWeaponBonusHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getTempWeaponBonusHelperModuleData(): TempWeaponBonusHelperModuleData {
    return this.getModuleData() as TempWeaponBonusHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TempWeaponBonusHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, TempWeaponBonusHelperModuleData.buildFieldParse)
    return data
  }

  override getDisabledTypesToProcess(): DisabledMaskType {
    return DISABLEDMASK_ALL
  }

  override update(): UpdateSleepTime {
    this.clearTempWeaponBonus() // We are sleep driven, so seeing an update means our timer is ready implicitly
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  clearTempWeaponBonus(): void {
    if (this.m_currentBonus !== WeaponBonusConditionType.WEAPONBONUSCONDITION_INVALID) {
      this.getObject()!.clearWeaponBonusCondition(this.m_currentBonus)
      this.m_currentBonus = WeaponBonusConditionType.WEAPONBONUSCONDITION_INVALID
      this.m_frameToRemove = 0

      if (this.getObject()!.getDrawable()) this.getObject()!.getDrawable()!.clearTintStatus(TintStatus.TINT_STATUS_FRENZY)
    }
  }

  doTempWeaponBonus(status: WeaponBonusConditionType, duration: number): void {
    // Clear any different status we may have.  Re-getting the same status will just reset the timer
    if (this.m_currentBonus !== status) this.clearTempWeaponBonus()

    this.getObject()!.setWeaponBonusCondition(status)
    this.m_currentBonus = status
    this.m_frameToRemove = (G.TheGameLogic!.getFrame() + duration) >>> 0

    if (this.getObject()!.getDrawable()) this.getObject()!.getDrawable()!.setTintStatus(TintStatus.TINT_STATUS_FRENZY)

    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(duration | 0))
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

    xfer!.xferUser_Ref(refTo(this, 'm_currentBonus'), XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_frameToRemove'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
