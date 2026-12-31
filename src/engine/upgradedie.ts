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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/UpgradeDie.h. Take this line away when the file is translated.

import { DamageInfo, DieModule, DieModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class UpgradeDieModuleData extends DieModuleData {
  m_upgradeName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DieModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('UpgradeDieModuleData::buildFieldParse') }
}

export class UpgradeDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DieModule>)); untranslated('UpgradeDie::UpgradeDie') }
  override destroy(): void { return untranslated('UpgradeDie::~UpgradeDie') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('UpgradeDie::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('UpgradeDie::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('UpgradeDie::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('UpgradeDie::xfer') }
  override loadPostProcess(): void { return untranslated('UpgradeDie::loadPostProcess') }
  getUpgradeDieModuleData(): UpgradeDieModuleData | null { return untranslated('UpgradeDie::getUpgradeDieModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('UpgradeDie::friend_newModuleData') }
  override onDie(damageInfo: DamageInfo | null): void { return untranslated('UpgradeDie::onDie') }
}
