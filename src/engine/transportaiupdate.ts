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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TransportAIUpdate.h. Take this line away when the file is translated.

import { AIFreeToExitType, AIStateMachine, AIUpdateInterface, CommandSourceType, Coord3D, Module, ModuleData, NameKeyType, Object, Thing, Xfer, untranslated } from './all.ts'

export class TransportAIUpdate extends AIUpdateInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('TransportAIUpdate::TransportAIUpdate') }
  override destroy(): void { return untranslated('TransportAIUpdate::~TransportAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TransportAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TransportAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TransportAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TransportAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('TransportAIUpdate::loadPostProcess') }
  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType { return untranslated('TransportAIUpdate::getAiFreeToExit') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('TransportAIUpdate::makeStateMachine') }
  override privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('TransportAIUpdate::privateAttackObject') }
  override privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('TransportAIUpdate::privateAttackPosition') }
  override privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void { return untranslated('TransportAIUpdate::privateForceAttackObject') }
}
