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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/AssaultTransportAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AIUpdateInterface, AIUpdateModuleData, AssaultStateTypes, Coord3D, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class AssaultTransportAIUpdateModuleData extends AIUpdateModuleData {
  m_membersGetHealedAtLifeRatio: number = 0
  m_clearRangeRequiredToContinueAttackMove: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('AssaultTransportAIUpdateModuleData::buildFieldParse') }
}

export class AssaultTransportAIInterface {
  beginAssault(designatedTarget: Object | null): void { return untranslated('AssaultTransportAIInterface::beginAssault = 0') }
}

export class AssaultTransportAIUpdate extends AIUpdateInterface implements AssaultTransportAIInterface {
  m_memberIDs: (ObjectID)[] = Array.from({ length: 10 }, () => 0 as ObjectID)
  m_memberHealing: (boolean)[] = Array.from({ length: 10 }, () => false)
  m_newMember: (boolean)[] = Array.from({ length: 10 }, () => false)
  m_attackMoveGoalPos: Coord3D = blank(() => new Coord3D())
  m_designatedTarget: ObjectID = 0 as ObjectID
  m_state: AssaultStateTypes = 0 as AssaultStateTypes
  m_framesRemaining: number = 0
  m_currentMembers: number = 0
  m_isAttackMove: boolean = false
  m_isAttackObject: boolean = false
  m_newOccupantsAreNewMembers: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('AssaultTransportAIUpdate::AssaultTransportAIUpdate') }
  override destroy(): void { return untranslated('AssaultTransportAIUpdate::~AssaultTransportAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('AssaultTransportAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('AssaultTransportAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('AssaultTransportAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('AssaultTransportAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('AssaultTransportAIUpdate::loadPostProcess') }
  getAssaultTransportAIUpdateModuleData(): AssaultTransportAIUpdateModuleData | null { return untranslated('AssaultTransportAIUpdate::getAssaultTransportAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('AssaultTransportAIUpdate::friend_newModuleData') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('AssaultTransportAIUpdate::aiDoCommand') }
  override isIdle(): boolean { return untranslated('AssaultTransportAIUpdate::isIdle') }
  override update(): UpdateSleepTime { return untranslated('AssaultTransportAIUpdate::update') }
  override getAssaultTransportAIInterface(): AssaultTransportAIInterface | null { return untranslated('AssaultTransportAIUpdate::getAssaultTransportAIInterface') }
  beginAssault(designatedTarget: Object | null): void { return untranslated('AssaultTransportAIUpdate::beginAssault') }
  calcSleepTime(): UpdateSleepTime { return untranslated('AssaultTransportAIUpdate::calcSleepTime') }
  reset(): void { return untranslated('AssaultTransportAIUpdate::reset') }
  isMemberWounded(member: Object | null): boolean { return untranslated('AssaultTransportAIUpdate::isMemberWounded') }
  isMemberHealthy(member: Object | null): boolean { return untranslated('AssaultTransportAIUpdate::isMemberHealthy') }
  retrieveMembers(): void { return untranslated('AssaultTransportAIUpdate::retrieveMembers') }
  giveFinalOrders(): void { return untranslated('AssaultTransportAIUpdate::giveFinalOrders') }
  isAttackPointless(): boolean { return untranslated('AssaultTransportAIUpdate::isAttackPointless') }
}
