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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DieModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, DamageInfo, type FieldParse, INI, ModuleData, MultiIniFieldParse, Object, ObjectStatusMaskType, Thing, Xfer, blank, untranslated } from './all.ts'

export class DieModuleInterface {
  onDie(damageInfo: DamageInfo | null): void { return untranslated('DieModuleInterface::onDie = 0') }
}

export class DieMuxData {
  m_deathTypes: number = 0
  m_veterancyLevels: number = 0
  m_exemptStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_requiredStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor() {  }
  static getFieldParse(): readonly FieldParse[] { return untranslated('DieMuxData::getFieldParse') }
  isDieApplicable(obj: Object | null, damageInfo: DamageInfo | null): boolean { return untranslated('DieMuxData::isDieApplicable') }
}

export class DieModuleData extends BehaviorModuleData {
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DieModuleData::buildFieldParse') }
  isDieApplicable(obj: Object | null, damageInfo: DamageInfo | null): boolean { return untranslated('DieModuleData::isDieApplicable') }
}

export class DieModule extends BehaviorModule implements DieModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('DieModule::DieModule') }
  override destroy(): void { return untranslated('DieModule::~DieModule') }
  override crc(xfer: Xfer | null): void { return untranslated('DieModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DieModule::xfer') }
  override loadPostProcess(): void { return untranslated('DieModule::loadPostProcess') }
  getDieModuleData(): DieModuleData | null { return untranslated('DieModule::getDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DieModule::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('DieModule::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('DieModule::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('DieModule::onDie = 0') }
  isDieApplicable(damageInfo: DamageInfo | null): boolean { return untranslated('DieModule::isDieApplicable') }
}
