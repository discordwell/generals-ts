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

// Translated to TypeScript and changed: ObjectRepulsorHelper.cpp and ObjectRepulsorHelper.h.

import {
  type INI, MAKE_OBJECT_STATUS_MASK, type Module, ModuleData, type NameKeyType, ObjectHelper, ObjectStatusTypes, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ObjectRepulsorHelper')

export class ObjectRepulsorHelperModuleData extends ModuleData {}

export class ObjectRepulsorHelper extends ObjectHelper {
  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
  }
  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ObjectRepulsorHelper(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getObjectRepulsorHelperModuleData(): ObjectRepulsorHelperModuleData {
    return this.getModuleData() as ObjectRepulsorHelperModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ObjectRepulsorHelperModuleData()
    if (ini) ini.initFromINIMultiProc(data, ObjectRepulsorHelperModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    // if we ever get here, clear this.
    this.getObject()!.clearStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_REPULSOR))

    // then go back to sleep until we are forcibly awakened.
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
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
