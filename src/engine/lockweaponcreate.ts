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

// Translated to TypeScript and changed: LockWeaponCreate.cpp and LockWeaponCreate.h.

import {
  CreateModule, CreateModuleData, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, TheWeaponSlotTypeNamesLookupList, WeaponLockType,
  WeaponSlotType, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('LockWeaponCreate')

const dataFieldParse: readonly FieldParse<LockWeaponCreateModuleData>[] = [
  ['SlotToLock', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_slotToLock'],
  [null, null, null, 0],
]

export class LockWeaponCreateModuleData extends CreateModuleData {
  /** slot to lock */
  m_slotToLock: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CreateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Locks the weapon choice to the slot specified on creation */
export class LockWeaponCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new LockWeaponCreate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getLockWeaponCreateModuleData(): LockWeaponCreateModuleData { return this.getModuleData() as LockWeaponCreateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new LockWeaponCreateModuleData()
    if (ini) ini.initFromINIMultiProc(data, LockWeaponCreateModuleData.buildFieldParse)
    return data
  }

  override onCreate(): void {}

  override onBuildComplete(): void {
    super.onBuildComplete() // extend

    const me = this.getObject()!
    const slot = this.getLockWeaponCreateModuleData().m_slotToLock
    me.setWeaponLock(slot, WeaponLockType.LOCKED_PERMANENTLY)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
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
