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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CommandButtonHuntUpdate.h. Take this line away when the file is translated.

import { AIUpdateInterface, CommandButton, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, Thing, UpdateModule, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class CommandButtonHuntUpdateModuleData extends ModuleData {
  m_scanFrames: number = 0
  m_scanRange: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CommandButtonHuntUpdateModuleData::buildFieldParse') }
}

export class CommandButtonHuntUpdate extends UpdateModule {
  m_commandButtonName: string = ''
  m_commandButton: CommandButton | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('CommandButtonHuntUpdate::CommandButtonHuntUpdate') }
  override destroy(): void { return untranslated('CommandButtonHuntUpdate::~CommandButtonHuntUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('CommandButtonHuntUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('CommandButtonHuntUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('CommandButtonHuntUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CommandButtonHuntUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('CommandButtonHuntUpdate::loadPostProcess') }
  getCommandButtonHuntUpdateModuleData(): CommandButtonHuntUpdateModuleData | null { return untranslated('CommandButtonHuntUpdate::getCommandButtonHuntUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('CommandButtonHuntUpdate::friend_newModuleData') }
  override onObjectCreated(): void { return untranslated('CommandButtonHuntUpdate::onObjectCreated') }
  override update(): UpdateSleepTime { return untranslated('CommandButtonHuntUpdate::update') }
  setCommandButton(buttonName: string): void { return untranslated('CommandButtonHuntUpdate::setCommandButton') }
  scanClosestTarget(): Object | null { return untranslated('CommandButtonHuntUpdate::scanClosestTarget') }
  huntSpecialPower(ai: AIUpdateInterface | null): UpdateSleepTime { return untranslated('CommandButtonHuntUpdate::huntSpecialPower') }
  huntWeapon(ai: AIUpdateInterface | null): UpdateSleepTime { return untranslated('CommandButtonHuntUpdate::huntWeapon') }
  huntEnter(ai: AIUpdateInterface | null): UpdateSleepTime { return untranslated('CommandButtonHuntUpdate::huntEnter') }
}
