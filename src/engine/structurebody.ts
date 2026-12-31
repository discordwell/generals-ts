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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/StructureBody.h. Take this line away when the file is translated.

import { ActiveBody, ActiveBodyModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, Xfer, untranslated } from './all.ts'

export class StructureBodyModuleData extends ActiveBodyModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ActiveBodyModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('StructureBodyModuleData::buildFieldParse') }
}

export class StructureBody extends ActiveBody {
  m_constructorObjectID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ActiveBody>)); untranslated('StructureBody::StructureBody') }
  override destroy(): void { return untranslated('StructureBody::~StructureBody') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('StructureBody::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('StructureBody::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('StructureBody::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('StructureBody::xfer') }
  override loadPostProcess(): void { return untranslated('StructureBody::loadPostProcess') }
  getStructureBodyModuleData(): StructureBodyModuleData | null { return untranslated('StructureBody::getStructureBodyModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('StructureBody::friend_newModuleData') }
  setConstructorObject(obj: Object | null): void { return untranslated('StructureBody::setConstructorObject') }
  getConstructorObjectID(): ObjectID { return untranslated('StructureBody::getConstructorObjectID') }
}
