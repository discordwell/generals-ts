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

// Translated to TypeScript and changed: StructureBody.cpp and StructureBody.h.

import {
  ActiveBody, ActiveBodyModuleData, type FieldParse, type INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, StaticNameKey, type Thing, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('StructureBody')

const dataFieldParse: readonly FieldParse<StructureBodyModuleData>[] = [
  [null, null, null, 0],
]

export class StructureBodyModuleData extends ActiveBodyModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    ActiveBodyModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class StructureBody extends ActiveBody {
  /** object that built this structure */
  m_constructorObjectID: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new StructureBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  getStructureBodyModuleData(): StructureBodyModuleData { return this.getModuleData() as StructureBodyModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StructureBodyModuleData()
    if (ini) ini.initFromINIMultiProc(data, StructureBodyModuleData.buildFieldParse)
    return data
  }

  getConstructorObjectID(): ObjectID { return this.m_constructorObjectID }

  setConstructorObject(obj: Object | null): void {
    if (obj) this.m_constructorObjectID = obj.getID()
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    // constructor object id
    xfer.xferObjectID(refTo(this, 'm_constructorObjectID'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
