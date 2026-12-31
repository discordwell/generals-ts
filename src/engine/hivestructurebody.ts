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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/HiveStructureBody.h. Take this line away when the file is translated.

import { DamageInfo, DamageTypeFlags, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, StructureBody, StructureBodyModuleData, Thing, Xfer, untranslated } from './all.ts'

export class HiveStructureBodyModuleData extends StructureBodyModuleData {
  m_damageTypesToPropagateToSlaves: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_damageTypesToSwallow: DamageTypeFlags = null as unknown as DamageTypeFlags
  constructor() { super(...([] as unknown as ConstructorParameters<typeof StructureBodyModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('HiveStructureBodyModuleData::buildFieldParse') }
}

export class HiveStructureBody extends StructureBody {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof StructureBody>)); untranslated('HiveStructureBody::HiveStructureBody') }
  override destroy(): void { return untranslated('HiveStructureBody::~HiveStructureBody') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('HiveStructureBody::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('HiveStructureBody::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('HiveStructureBody::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('HiveStructureBody::xfer') }
  override loadPostProcess(): void { return untranslated('HiveStructureBody::loadPostProcess') }
  getHiveStructureBodyModuleData(): HiveStructureBodyModuleData | null { return untranslated('HiveStructureBody::getHiveStructureBodyModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('HiveStructureBody::friend_newModuleData') }
  override attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('HiveStructureBody::attemptDamage') }
}
