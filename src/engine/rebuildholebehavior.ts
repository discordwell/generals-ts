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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/RebuildHoleBehavior.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class RebuildHoleBehaviorModuleData extends UpdateModuleData {
  m_workerRespawnDelay: number = 0
  m_holeHealthRegenPercentPerSecond: number = 0
  m_workerTemplateName: string = ''
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('RebuildHoleBehaviorModuleData::buildFieldParse') }
}

export class RebuildHoleBehaviorInterface {
  startRebuildProcess(rebuild: ThingTemplate | null, spawnerID: ObjectID): void { return untranslated('RebuildHoleBehaviorInterface::startRebuildProcess = 0') }
  getSpawnerID(): ObjectID { return untranslated('RebuildHoleBehaviorInterface::getSpawnerID = 0') }
  getReconstructedBuildingID(): ObjectID { return untranslated('RebuildHoleBehaviorInterface::getReconstructedBuildingID = 0') }
  getRebuildTemplate(): ThingTemplate | null { return untranslated('RebuildHoleBehaviorInterface::getRebuildTemplate = 0') }
}

export class RebuildHoleBehavior extends UpdateModule implements DieModuleInterface, RebuildHoleBehaviorInterface {
  m_workerID: ObjectID = 0 as ObjectID
  m_reconstructingID: ObjectID = 0 as ObjectID
  m_spawnerObjectID: ObjectID = 0 as ObjectID
  m_workerWaitCounter: number = 0
  m_workerTemplate: ThingTemplate | null = null
  m_rebuildTemplate: ThingTemplate | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('RebuildHoleBehavior::RebuildHoleBehavior') }
  override destroy(): void { return untranslated('RebuildHoleBehavior::~RebuildHoleBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('RebuildHoleBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('RebuildHoleBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('RebuildHoleBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RebuildHoleBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('RebuildHoleBehavior::loadPostProcess') }
  getRebuildHoleBehaviorModuleData(): RebuildHoleBehaviorModuleData | null { return untranslated('RebuildHoleBehavior::getRebuildHoleBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('RebuildHoleBehavior::friend_newModuleData') }
  override getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null { return untranslated('RebuildHoleBehavior::getRebuildHoleBehaviorInterface') }
  static override getInterfaceMask(): number { return untranslated('RebuildHoleBehavior::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('RebuildHoleBehavior::getDie') }
  override update(): UpdateSleepTime { return untranslated('RebuildHoleBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('RebuildHoleBehavior::onDie') }
  startRebuildProcess(rebuild: ThingTemplate | null, spawnerID: ObjectID): void { return untranslated('RebuildHoleBehavior::startRebuildProcess') }
  getSpawnerID(): ObjectID { return untranslated('RebuildHoleBehavior::getSpawnerID') }
  getReconstructedBuildingID(): ObjectID { return untranslated('RebuildHoleBehavior::getReconstructedBuildingID') }
  getRebuildTemplate(): ThingTemplate | null { return untranslated('RebuildHoleBehavior::getRebuildTemplate') }
  transferBombs(reconstruction: Object | null): void { return untranslated('RebuildHoleBehavior::transferBombs') }
  static getRebuildHoleBehaviorInterfaceFromObject(obj: Object | null): RebuildHoleBehaviorInterface | null { return untranslated('RebuildHoleBehavior::getRebuildHoleBehaviorInterfaceFromObject') }
  newWorkerRespawnProcess(existingWorker: Object | null): void { return untranslated('RebuildHoleBehavior::newWorkerRespawnProcess') }
}
