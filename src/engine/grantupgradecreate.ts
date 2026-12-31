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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/GrantUpgradeCreate.h. Take this line away when the file is translated.

import { CreateModule, CreateModuleData, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectStatusMaskType, Thing, Xfer, untranslated } from './all.ts'

export class GrantUpgradeCreateModuleData extends CreateModuleData {
  m_upgradeName: string = ''
  m_exemptStatus: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor() { super(...([] as unknown as ConstructorParameters<typeof CreateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('GrantUpgradeCreateModuleData::buildFieldParse') }
}

export class GrantUpgradeCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof CreateModule>)); untranslated('GrantUpgradeCreate::GrantUpgradeCreate') }
  override destroy(): void { return untranslated('GrantUpgradeCreate::~GrantUpgradeCreate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('GrantUpgradeCreate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('GrantUpgradeCreate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('GrantUpgradeCreate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GrantUpgradeCreate::xfer') }
  override loadPostProcess(): void { return untranslated('GrantUpgradeCreate::loadPostProcess') }
  getGrantUpgradeCreateModuleData(): GrantUpgradeCreateModuleData | null { return untranslated('GrantUpgradeCreate::getGrantUpgradeCreateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('GrantUpgradeCreate::friend_newModuleData') }
  override onCreate(): void { return untranslated('GrantUpgradeCreate::onCreate') }
  override onBuildComplete(): void { return untranslated('GrantUpgradeCreate::onBuildComplete') }
}
