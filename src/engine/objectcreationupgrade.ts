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

// Translated to TypeScript and changed: ObjectCreationUpgrade.cpp and ObjectCreationUpgrade.h.

import {
  type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('ObjectCreationUpgrade')

const dataFieldParse: readonly FieldParse<ObjectCreationUpgradeModuleData>[] = [
  ['UpgradeObject', INI.parseObjectCreationList, null, 'm_ocl'],
  [null, null, null, 0],
]

export class ObjectCreationUpgradeModuleData extends UpgradeModuleData {
  /** the object creation list to make */
  m_ocl: ObjectCreationList | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Makes the objects of an ObjectCreationList. */
export class ObjectCreationUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ObjectCreationUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getObjectCreationUpgradeModuleData(): ObjectCreationUpgradeModuleData { return this.getModuleData() as ObjectCreationUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ObjectCreationUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, ObjectCreationUpgradeModuleData.buildFieldParse)
    return data
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override onDelete(): void {}

  override upgradeImplementation(): void {
    // spawn everything in the OCL
    const data = this.getObjectCreationUpgradeModuleData()
    if (data && data.m_ocl) ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(data.m_ocl, this.getObject(), null)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
