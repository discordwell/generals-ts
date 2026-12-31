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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SlavedUpdate.h. Take this line away when the file is translated.

import { Coord3D, DamageInfo, INI, ModelConditionFlagType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, RepairStates, SlavedUpdateInterface, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class SlavedUpdateModuleData extends UpdateModuleData {
  m_guardMaxRange: number = 0
  m_guardWanderRange: number = 0
  m_attackRange: number = 0
  m_attackWanderRange: number = 0
  m_scoutRange: number = 0
  m_scoutWanderRange: number = 0
  m_distToTargetToGrantRangeBonus: number = 0
  m_repairRange: number = 0
  m_repairMinAltitude: number = 0
  m_repairMaxAltitude: number = 0
  m_repairRatePerSecond: number = 0
  m_repairWhenHealthBelowPercentage: number = 0
  m_minReadyFrames: number = 0
  m_maxReadyFrames: number = 0
  m_minWeldFrames: number = 0
  m_maxWeldFrames: number = 0
  m_weldingSysName: string = ''
  m_weldingFXBone: string = ''
  m_stayOnSameLayerAsMaster: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SlavedUpdateModuleData::buildFieldParse') }
}

export class SlavedUpdate extends UpdateModule implements SlavedUpdateInterface {
  m_slaver: ObjectID = 0 as ObjectID
  m_guardPointOffset: Coord3D = blank(() => new Coord3D())
  m_framesToWait: number = 0
  m_repairState: RepairStates = 0 as RepairStates
  m_repairing: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SlavedUpdate::SlavedUpdate') }
  override destroy(): void { return untranslated('SlavedUpdate::~SlavedUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SlavedUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SlavedUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SlavedUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SlavedUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('SlavedUpdate::loadPostProcess') }
  getSlavedUpdateModuleData(): SlavedUpdateModuleData | null { return untranslated('SlavedUpdate::getSlavedUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SlavedUpdate::friend_newModuleData') }
  override getSlavedUpdateInterface(): SlavedUpdateInterface | null { return untranslated('SlavedUpdate::getSlavedUpdateInterface') }
  getSlaverID(): ObjectID { return untranslated('SlavedUpdate::getSlaverID') }
  onEnslave(slaver: Object | null): void { return untranslated('SlavedUpdate::onEnslave') }
  onSlaverDie(info: DamageInfo | null): void { return untranslated('SlavedUpdate::onSlaverDie') }
  onSlaverDamage(info: DamageInfo | null): void { return untranslated('SlavedUpdate::onSlaverDamage') }
  override onObjectCreated(): void { return untranslated('SlavedUpdate::onObjectCreated') }
  isSelfTasking(): boolean { return untranslated('SlavedUpdate::isSelfTasking') }
  doScoutLogic(mastersDestination: Coord3D | null): void { return untranslated('SlavedUpdate::doScoutLogic') }
  doAttackLogic(target: Object | null): void { return untranslated('SlavedUpdate::doAttackLogic') }
  doGuardLogic(pinnedPosition: Coord3D | null): void { return untranslated('SlavedUpdate::doGuardLogic') }
  doRepairLogic(): void { return untranslated('SlavedUpdate::doRepairLogic') }
  endRepair(): void { return untranslated('SlavedUpdate::endRepair') }
  setRepairState(repairState: RepairStates): void { return untranslated('SlavedUpdate::setRepairState') }
  setRepairModelConditionStates(flag: ModelConditionFlagType): void { return untranslated('SlavedUpdate::setRepairModelConditionStates') }
  moveToNewRepairSpot(): void { return untranslated('SlavedUpdate::moveToNewRepairSpot') }
  override update(): UpdateSleepTime { return untranslated('SlavedUpdate::update') }
  startSlavedEffects(slaver: Object | null): void { return untranslated('SlavedUpdate::startSlavedEffects') }
  stopSlavedEffects(): void { return untranslated('SlavedUpdate::stopSlavedEffects') }
}
