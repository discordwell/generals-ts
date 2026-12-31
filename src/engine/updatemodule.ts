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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/UpdateModule.h. Take this line away when the file is translated.

import { BehaviorModule, BehaviorModuleData, Coord3D, DamageInfo, DisabledMaskType, ExitDoorType, INI, ModuleData, MultiIniFieldParse, Object, ObjectID, ParticleSystemTemplate, type Ref, SleepyUpdatePhase, Thing, ThingTemplate, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class UpdateModuleInterface {
  update(): UpdateSleepTime { return untranslated('UpdateModuleInterface::update = 0') }
  getDisabledTypesToProcess(): DisabledMaskType { return untranslated('UpdateModuleInterface::getDisabledTypesToProcess = 0') }
}

export class UpdateModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('UpdateModuleData::buildFieldParse') }
}

export class UpdateModule extends BehaviorModule implements UpdateModuleInterface {
  m_nextCallFrameAndPhase: number = 0
  m_indexInLogic: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BehaviorModule>)); untranslated('UpdateModule::UpdateModule') }
  override destroy(): void { return untranslated('UpdateModule::~UpdateModule') }
  override crc(xfer: Xfer | null): void { return untranslated('UpdateModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('UpdateModule::xfer') }
  override loadPostProcess(): void { return untranslated('UpdateModule::loadPostProcess') }
  getUpdateModuleData(): UpdateModuleData | null { return untranslated('UpdateModule::getUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('UpdateModule::friend_newModuleData') }
  setWakeFrame(obj: Object | null, wakeDelay: UpdateSleepTime): void { return untranslated('UpdateModule::setWakeFrame') }
  getWakeFrame(): UpdateSleepTime { return untranslated('UpdateModule::getWakeFrame') }
  getUpdatePhase(): SleepyUpdatePhase { return untranslated('UpdateModule::getUpdatePhase') }
  frameToSleepTime(frame1: number, frame2?: number, frame3?: number, frame4?: number): UpdateSleepTime { return untranslated('UpdateModule::frameToSleepTime') }
  static override getInterfaceMask(): number { return untranslated('UpdateModule::getInterfaceMask') }
  override getUpdate(): UpdateModuleInterface | null { return untranslated('UpdateModule::getUpdate') }
  update(): UpdateSleepTime { return untranslated('UpdateModule::update = 0') }
  getDisabledTypesToProcess(): DisabledMaskType { return untranslated('UpdateModule::getDisabledTypesToProcess') }
  friend_getPriority(): number { return untranslated('UpdateModule::friend_getPriority') }
  friend_getNextCallFrame(): number { return untranslated('UpdateModule::friend_getNextCallFrame') }
  friend_getNextCallPhase(): SleepyUpdatePhase { return untranslated('UpdateModule::friend_getNextCallPhase') }
  friend_setNextCallFrame(frame: number): void { return untranslated('UpdateModule::friend_setNextCallFrame') }
  friend_getIndexInLogic(): number { return untranslated('UpdateModule::friend_getIndexInLogic') }
  friend_setIndexInLogic(i: number): void { return untranslated('UpdateModule::friend_setIndexInLogic') }
  friend_getObject(): Object | null { return untranslated('UpdateModule::friend_getObject') }
}

export class SlavedUpdateInterface {
  getSlaverID(): ObjectID { return untranslated('SlavedUpdateInterface::getSlaverID = 0') }
  onEnslave(slaver: Object | null): void { return untranslated('SlavedUpdateInterface::onEnslave = 0') }
  onSlaverDie(info: DamageInfo | null): void { return untranslated('SlavedUpdateInterface::onSlaverDie = 0') }
  onSlaverDamage(info: DamageInfo | null): void { return untranslated('SlavedUpdateInterface::onSlaverDamage = 0') }
  isSelfTasking(): boolean { return untranslated('SlavedUpdateInterface::isSelfTasking = 0') }
}

export class ProjectileUpdateInterface {
  projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('ProjectileUpdateInterface::projectileLaunchAtObjectOrPosition = 0') }
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('ProjectileUpdateInterface::projectileFireAtObjectOrPosition = 0') }
  projectileIsArmed(): boolean { return untranslated('ProjectileUpdateInterface::projectileIsArmed = 0') }
  projectileGetLauncherID(): ObjectID { return untranslated('ProjectileUpdateInterface::projectileGetLauncherID = 0') }
  projectileHandleCollision(other: Object | null): boolean { return untranslated('ProjectileUpdateInterface::projectileHandleCollision = 0') }
  setFramesTillCountermeasureDiversionOccurs(frames: number): void { return untranslated('ProjectileUpdateInterface::setFramesTillCountermeasureDiversionOccurs = 0') }
  projectileNowJammed(): void { return untranslated('ProjectileUpdateInterface::projectileNowJammed = 0') }
}

export class DockUpdateInterface {
  isClearToApproach(docker: Object | null): boolean { return untranslated('DockUpdateInterface::isClearToApproach = 0') }
  reserveApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean { return untranslated('DockUpdateInterface::reserveApproachPosition = 0') }
  advanceApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean { return untranslated('DockUpdateInterface::advanceApproachPosition = 0') }
  isClearToEnter(docker: Object | null): boolean { return untranslated('DockUpdateInterface::isClearToEnter = 0') }
  isClearToAdvance(docker: Object | null, dockerIndex: number): boolean { return untranslated('DockUpdateInterface::isClearToAdvance = 0') }
  getEnterPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdateInterface::getEnterPosition = 0') }
  getDockPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdateInterface::getDockPosition = 0') }
  getExitPosition(docker: Object | null, position: Coord3D | null): void { return untranslated('DockUpdateInterface::getExitPosition = 0') }
  onApproachReached(docker: Object | null): void { return untranslated('DockUpdateInterface::onApproachReached = 0') }
  onEnterReached(docker: Object | null): void { return untranslated('DockUpdateInterface::onEnterReached = 0') }
  onDockReached(docker: Object | null): void { return untranslated('DockUpdateInterface::onDockReached = 0') }
  onExitReached(docker: Object | null): void { return untranslated('DockUpdateInterface::onExitReached = 0') }
  action(docker: Object | null, drone?: Object | null): boolean { return untranslated('DockUpdateInterface::action = 0') }
  cancelDock(docker: Object | null): void { return untranslated('DockUpdateInterface::cancelDock = 0') }
  isDockOpen(): boolean { return untranslated('DockUpdateInterface::isDockOpen = 0') }
  setDockOpen(open: boolean): void { return untranslated('DockUpdateInterface::setDockOpen = 0') }
  setDockCrippled(setting: boolean): void { return untranslated('DockUpdateInterface::setDockCrippled = 0') }
  isAllowPassthroughType(): boolean { return untranslated('DockUpdateInterface::isAllowPassthroughType = 0') }
  isRallyPointAfterDockType(): boolean { return untranslated('DockUpdateInterface::isRallyPointAfterDockType = 0') }
}

export class ExitInterface {
  isExitBusy(): boolean { return untranslated('ExitInterface::isExitBusy = 0') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('ExitInterface::reserveDoorForExit = 0') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('ExitInterface::exitObjectViaDoor = 0') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('ExitInterface::exitObjectByBudding = 0') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('ExitInterface::unreserveDoorForExit = 0') }
  exitObjectInAHurry(newObj: Object | null): void { return untranslated('ExitInterface::exitObjectInAHurry') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('ExitInterface::setRallyPoint = 0') }
  getRallyPoint(): Coord3D | null { return untranslated('ExitInterface::getRallyPoint = 0') }
  useSpawnRallyPoint(): boolean { return untranslated('ExitInterface::useSpawnRallyPoint') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('ExitInterface::getNaturalRallyPoint') }
  getExitPosition(exitPosition: Coord3D): boolean { return untranslated('ExitInterface::getExitPosition') }
}
