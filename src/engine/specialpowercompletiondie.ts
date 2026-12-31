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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SpecialPowerCompletionDie.h. Take this line away when the file is translated.

import { DamageInfo, DieModule, DieModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectID, SpecialPowerTemplate, Thing, Xfer, untranslated } from './all.ts'

export class SpecialPowerCompletionDieModuleData extends DieModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DieModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SpecialPowerCompletionDieModuleData::buildFieldParse') }
}

export class SpecialPowerCompletionDie extends DieModule {
  m_creatorID: ObjectID = 0 as ObjectID
  m_creatorSet: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('SpecialPowerCompletionDie::SpecialPowerCompletionDie') }
  override destroy(): void { return untranslated('SpecialPowerCompletionDie::~SpecialPowerCompletionDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SpecialPowerCompletionDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SpecialPowerCompletionDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SpecialPowerCompletionDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SpecialPowerCompletionDie::xfer') }
  override loadPostProcess(): void { return untranslated('SpecialPowerCompletionDie::loadPostProcess') }
  getSpecialPowerCompletionDieModuleData(): SpecialPowerCompletionDieModuleData | null { return untranslated('SpecialPowerCompletionDie::getSpecialPowerCompletionDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SpecialPowerCompletionDie::friend_newModuleData') }
  setCreator(creatorID: ObjectID): void { return untranslated('SpecialPowerCompletionDie::setCreator') }
  notifyScriptEngine(): void { return untranslated('SpecialPowerCompletionDie::notifyScriptEngine') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('SpecialPowerCompletionDie::onDie') }
}
