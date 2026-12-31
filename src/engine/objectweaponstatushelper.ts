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

// Translated to TypeScript and changed: ObjectWeaponStatusHelper.cpp and ObjectWeaponStatusHelper.h.

import {
  type INI, type Module, ModuleData, type NameKeyType, ObjectHelper, SleepyUpdatePhase, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ObjectWeaponStatusHelper')

export class ObjectWeaponStatusHelperModuleData extends ModuleData {}

export class ObjectWeaponStatusHelper extends ObjectHelper {
  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    // unlike other helpers, this one needs to start active.
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ObjectWeaponStatusHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getObjectWeaponStatusHelperModuleData(): ObjectWeaponStatusHelperModuleData {
    return this.getModuleData() as ObjectWeaponStatusHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ObjectWeaponStatusHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, ObjectWeaponStatusHelperModuleData.buildFieldParse)
    return data
  }

  /** Its update has to run after all "normal" update modules of the user. */
  override getUpdatePhase(): SleepyUpdatePhase {
    return SleepyUpdatePhase.PHASE_FINAL
  }

  override update(): UpdateSleepTime {
    this.getObject()!.adjustModelConditionForWeaponStatus()
    // unlike other helpers, this one must run every frame.
    return UpdateSleepTime.UPDATE_SLEEP_NONE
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
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
