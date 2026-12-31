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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/WanderAIUpdate.h. Take this line away when the file is translated.

import { AIStateMachine, AIUpdateInterface, Module, ModuleData, NameKeyType, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class WanderAIUpdate extends AIUpdateInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('WanderAIUpdate::WanderAIUpdate') }
  override destroy(): void { return untranslated('WanderAIUpdate::~WanderAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('WanderAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('WanderAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('WanderAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WanderAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('WanderAIUpdate::loadPostProcess') }
  override update(): UpdateSleepTime { return untranslated('WanderAIUpdate::update') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('WanderAIUpdate::makeStateMachine') }
}
