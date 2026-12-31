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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/NeutronBlastBehavior.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class NeutronBlastBehaviorModuleData extends UpdateModuleData {
  m_blastRadius: number = 0
  m_isAffectAirborne: boolean = false
  m_affectAllies: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('NeutronBlastBehaviorModuleData::buildFieldParse') }
}

export class NeutronBlastBehavior extends UpdateModule implements DieModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('NeutronBlastBehavior::NeutronBlastBehavior') }
  override destroy(): void { return untranslated('NeutronBlastBehavior::~NeutronBlastBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('NeutronBlastBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('NeutronBlastBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('NeutronBlastBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('NeutronBlastBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('NeutronBlastBehavior::loadPostProcess') }
  getNeutronBlastBehaviorModuleData(): NeutronBlastBehaviorModuleData | null { return untranslated('NeutronBlastBehavior::getNeutronBlastBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('NeutronBlastBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('NeutronBlastBehavior::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('NeutronBlastBehavior::getDie') }
  override update(): UpdateSleepTime { return untranslated('NeutronBlastBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('NeutronBlastBehavior::onDie') }
  neutronBlastToObject(obj: Object | null): void { return untranslated('NeutronBlastBehavior::neutronBlastToObject') }
}
