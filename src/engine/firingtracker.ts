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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/FiringTracker.h. Take this line away when the file is translated.

import { DisabledMaskType, INI, Module, ModuleData, NameKeyType, Object, ObjectID, SleepyUpdatePhase, Thing, UpdateModule, UpdateSleepTime, Weapon, Xfer, untranslated } from './all.ts'

export class FiringTrackerModuleData extends ModuleData {

}

export class FiringTracker extends UpdateModule {
  m_consecutiveShots: number = 0
  m_victimID: ObjectID = 0 as ObjectID
  m_frameToStartCooldown: number = 0
  m_frameToForceReload: number = 0
  m_frameToStopLoopingSound: number = 0
  m_audioHandle: number = 0
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('FiringTracker::FiringTracker') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FiringTracker::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FiringTracker::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FiringTracker::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FiringTracker::xfer') }
  override loadPostProcess(): void { return untranslated('FiringTracker::loadPostProcess') }
  getFiringTrackerModuleData(): FiringTrackerModuleData | null { return untranslated('FiringTracker::getFiringTrackerModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FiringTracker::friend_newModuleData') }
  override destroy(): void { return untranslated('FiringTracker::~FiringTracker') }
  shotFired(weaponFired: Weapon | null, victimID: ObjectID): void { return untranslated('FiringTracker::shotFired') }
  getLastShotVictim(): ObjectID { return untranslated('FiringTracker::getLastShotVictim') }
  getNumConsecutiveShotsAtVictim(victim: Object | null): number { return untranslated('FiringTracker::getNumConsecutiveShotsAtVictim') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('FiringTracker::getDisabledTypesToProcess') }
  override update(): UpdateSleepTime { return untranslated('FiringTracker::update') }
  override getUpdatePhase(): SleepyUpdatePhase { return untranslated('FiringTracker::getUpdatePhase') }
  speedUp(): void { return untranslated('FiringTracker::speedUp') }
  coolDown(): void { return untranslated('FiringTracker::coolDown') }
  calcTimeToSleep(): UpdateSleepTime { return untranslated('FiringTracker::calcTimeToSleep') }
}
