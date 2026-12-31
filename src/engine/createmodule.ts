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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/CreateModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, ModuleData, MultiIniFieldParse, Thing, Xfer, untranslated } from './all.ts'

export class CreateModuleInterface {
  onCreate(): void { return untranslated('CreateModuleInterface::onCreate = 0') }
  onBuildComplete(): void { return untranslated('CreateModuleInterface::onBuildComplete = 0') }
  shouldDoOnBuildComplete(): boolean { return untranslated('CreateModuleInterface::shouldDoOnBuildComplete = 0') }
}

export class CreateModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('CreateModuleData::buildFieldParse') }
}

export class CreateModule extends BehaviorModule implements CreateModuleInterface {
  m_needToRunOnBuildComplete: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('CreateModule::CreateModule') }
  override destroy(): void { return untranslated('CreateModule::~CreateModule') }
  override crc(xfer: Xfer | null): void { return untranslated('CreateModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('CreateModule::xfer') }
  override loadPostProcess(): void { return untranslated('CreateModule::loadPostProcess') }
  static override getInterfaceMask(): number { return untranslated('CreateModule::getInterfaceMask') }
  override getCreate(): CreateModuleInterface | null { return untranslated('CreateModule::getCreate') }
  onCreate(): void { return untranslated('CreateModule::onCreate = 0') }
  onBuildComplete(): void { return untranslated('CreateModule::onBuildComplete') }
  shouldDoOnBuildComplete(): boolean { return untranslated('CreateModule::shouldDoOnBuildComplete') }
}
