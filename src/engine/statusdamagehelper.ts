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

// Translated to TypeScript and changed: StatusDamageHelper.cpp and StatusDamageHelper.h.

import {
  DISABLEDMASK_ALL, type DisabledMaskType, G, type INI, MAKE_OBJECT_STATUS_MASK, type Module, ModuleData, type NameKeyType, ObjectHelper, ObjectStatusTypes, REAL_TO_INT_FLOOR, StaticNameKey,
  type Thing, UPDATE_SLEEP, UpdateSleepTime, type Xfer, XferType, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('StatusDamageHelper')

export class StatusDamageHelperModuleData extends ModuleData {}

export class StatusDamageHelper extends ObjectHelper {
  m_statusToHeal: ObjectStatusTypes = ObjectStatusTypes.OBJECT_STATUS_NONE
  m_frameToHeal: number = 0

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StatusDamageHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStatusDamageHelperModuleData(): StatusDamageHelperModuleData {
    return this.getModuleData() as StatusDamageHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StatusDamageHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, StatusDamageHelperModuleData.buildFieldParse)
    return data
  }

  override getDisabledTypesToProcess(): DisabledMaskType {
    return DISABLEDMASK_ALL
  }

  override update(): UpdateSleepTime {
    this.clearStatusCondition() // We are sleep driven, so seeing an update means our timer is ready implicitly
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  clearStatusCondition(): void {
    if (this.m_statusToHeal !== ObjectStatusTypes.OBJECT_STATUS_NONE) {
      this.getObject()!.clearStatus(MAKE_OBJECT_STATUS_MASK(this.m_statusToHeal))
      this.m_statusToHeal = ObjectStatusTypes.OBJECT_STATUS_NONE
      this.m_frameToHeal = 0
    }
  }

  doStatusDamage(status: ObjectStatusTypes, duration: number): void {
    const durationAsInt = REAL_TO_INT_FLOOR(duration)

    // Clear any different status we may have.  Re-getting the same status will just reset the timer
    if (this.m_statusToHeal !== status) this.clearStatusCondition()

    this.getObject()!.setStatus(MAKE_OBJECT_STATUS_MASK(status))
    this.m_statusToHeal = status
    this.m_frameToHeal = (G.TheGameLogic!.getFrame() + durationAsInt) >>> 0

    this.setWakeFrame(this.getObject(), UPDATE_SLEEP(durationAsInt))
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

    xfer!.xferUser_Ref(refTo(this, 'm_statusToHeal'), XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_frameToHeal'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
