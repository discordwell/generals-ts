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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/GarrisonContain.h. Take this line away when the file is translated.

import { BodyDamageType, Coord3D, DamageInfo, EvacDisposition, ExitDoorType, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, OpenContain, OpenContainModuleData, Player, Team, Thing, UpdateSleepTime, Weapon, Xfer, blank, untranslated } from './all.ts'

export class GarrisonContainModuleData extends OpenContainModuleData {
  m_doIHealObjects: boolean = false
  m_framesForFullHeal: number = 0
  m_mobileGarrison: boolean = false
  m_immuneToClearBuildingAttacks: boolean = false
  m_isEnclosingContainer: boolean = false
  m_initialRoster: GarrisonContainModuleData_InitialRoster = blank(() => new GarrisonContainModuleData_InitialRoster())
  constructor() { super(...([] as unknown as ConstructorParameters<typeof OpenContainModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('GarrisonContainModuleData::buildFieldParse') }
  static parseInitialRoster(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('GarrisonContainModuleData::parseInitialRoster') }
}

export class GarrisonContainModuleData_InitialRoster {
  templateName: string = ''
  count: number = 0
}

export class GarrisonContain extends OpenContain {
  m_originalTeam: Team | null = null
  m_garrisonPointData: (GarrisonContain_GarrisonPointData)[] = Array.from({ length: 40 }, () => blank(() => new GarrisonContain_GarrisonPointData()))
  m_garrisonPointsInUse: number = 0
  m_garrisonPoint: ((Coord3D)[])[] = Array.from({ length: 3 }, () => Array.from({ length: 40 }, () => blank(() => new Coord3D())))
  m_exitRallyPoint: Coord3D = blank(() => new Coord3D())
  m_stationPointList: (GarrisonContain_StationPointData)[] = []
  m_stationGarrisonPointsInitialized: boolean = false
  m_garrisonPointsInitialized: boolean = false
  m_hideGarrisonedStateFromNonallies: boolean = false
  m_rallyValid: boolean = false
  m_evacDisposition: EvacDisposition = 0 as EvacDisposition
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof OpenContain>)); untranslated('GarrisonContain::GarrisonContain') }
  override destroy(): void { return untranslated('GarrisonContain::~GarrisonContain') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('GarrisonContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('GarrisonContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('GarrisonContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GarrisonContain::xfer') }
  override loadPostProcess(): void { return untranslated('GarrisonContain::loadPostProcess') }
  getGarrisonContainModuleData(): GarrisonContainModuleData | null { return untranslated('GarrisonContain::getGarrisonContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('GarrisonContain::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('GarrisonContain::update') }
  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('GarrisonContain::isValidContainerFor') }
  override isGarrisonable(): boolean { return untranslated('GarrisonContain::isGarrisonable') }
  override isBustable(): boolean { return untranslated('GarrisonContain::isBustable') }
  override isImmuneToClearBuildingAttacks(): boolean { return untranslated('GarrisonContain::isImmuneToClearBuildingAttacks') }
  override isHealContain(): boolean { return untranslated('GarrisonContain::isHealContain') }
  override isTunnelContain(): boolean { return untranslated('GarrisonContain::isTunnelContain') }
  override isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('GarrisonContain::isPassengerAllowedToFire') }
  override isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('GarrisonContain::isEnclosingContainerFor') }
  override isSpecialOverlordStyleContainer(): boolean { return untranslated('GarrisonContain::isSpecialOverlordStyleContainer') }
  override removeAllContained(exposeStealthUnits: boolean): void { return untranslated('GarrisonContain::removeAllContained') }
  override exitObjectViaDoor(exitObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('GarrisonContain::exitObjectViaDoor') }
  override exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('GarrisonContain::exitObjectByBudding') }
  override onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('GarrisonContain::onContaining') }
  override onRemoving(obj: Object | null): void { return untranslated('GarrisonContain::onRemoving') }
  override onSelling(): void { return untranslated('GarrisonContain::onSelling') }
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('GarrisonContain::onBodyDamageStateChange') }
  override getApparentControllingPlayer(observingPlayer: Player | null): Player | null { return untranslated('GarrisonContain::getApparentControllingPlayer') }
  override recalcApparentControllingPlayer(): void { return untranslated('GarrisonContain::recalcApparentControllingPlayer') }
  override isDisplayedOnControlBar(): boolean { return untranslated('GarrisonContain::isDisplayedOnControlBar') }
  override onDamage(info: DamageInfo | null): void { return untranslated('GarrisonContain::onDamage') }
  override setEvacDisposition(disp: EvacDisposition): void { return untranslated('GarrisonContain::setEvacDisposition') }
  override redeployOccupants(): void { return untranslated('GarrisonContain::redeployOccupants') }
  override onObjectCreated(): void { return untranslated('GarrisonContain::onObjectCreated') }
  validateRallyPoint(): void { return untranslated('GarrisonContain::validateRallyPoint') }
  override calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean { return untranslated('GarrisonContain::calcBestGarrisonPosition') }
  override attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean { return untranslated('GarrisonContain::attemptBestFirePointPosition') }
  override attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean { return untranslated('GarrisonContain::attemptBestFirePointPosition(Object *, Weapon *, const Coord3D *)') }
  updateEffects(): void { return untranslated('GarrisonContain::updateEffects') }
  loadGarrisonPoints(): void { return untranslated('GarrisonContain::loadGarrisonPoints') }
  putObjectAtBestGarrisonPoint(obj: Object | null, target: Object | null, targetPos: Coord3D | null): void { return untranslated('GarrisonContain::putObjectAtBestGarrisonPoint') }
  putObjectAtGarrisonPoint(obj: Object | null, targetID: ObjectID, conditionIndex: number, index: number): void { return untranslated('GarrisonContain::putObjectAtGarrisonPoint') }
  removeObjectFromGarrisonPoint(obj: Object | null, index?: number): void { return untranslated('GarrisonContain::removeObjectFromGarrisonPoint') }
  addValidObjectsToGarrisonPoints(): void { return untranslated('GarrisonContain::addValidObjectsToGarrisonPoints') }
  removeInvalidObjectsFromGarrisonPoints(): void { return untranslated('GarrisonContain::removeInvalidObjectsFromGarrisonPoints') }
  trackTargets(): void { return untranslated('GarrisonContain::trackTargets') }
  matchObjectsToGarrisonPoints(): void { return untranslated('GarrisonContain::matchObjectsToGarrisonPoints') }
  positionObjectsAtStationGarrisonPoints(): void { return untranslated('GarrisonContain::positionObjectsAtStationGarrisonPoints') }
  loadStationGarrisonPoints(): void { return untranslated('GarrisonContain::loadStationGarrisonPoints') }
  pickAStationForMe(pbj: Object | null): boolean { return untranslated('GarrisonContain::pickAStationForMe') }
  removeObjectFromStationPoint(obj: Object | null): void { return untranslated('GarrisonContain::removeObjectFromStationPoint') }
  findConditionIndex(): number { return untranslated('GarrisonContain::findConditionIndex') }
  getObjectGarrisonPointIndex(obj: Object | null): number { return untranslated('GarrisonContain::getObjectGarrisonPointIndex') }
  findClosestFreeGarrisonPointIndex(conditionIndex: number, targetPos: Coord3D | null): number { return untranslated('GarrisonContain::findClosestFreeGarrisonPointIndex') }
  healObjects(): void { return untranslated('GarrisonContain::healObjects') }
  healSingleObject(obj: Object | null, frames: number): void { return untranslated('GarrisonContain::healSingleObject') }
  moveObjectsWithMe(): void { return untranslated('GarrisonContain::moveObjectsWithMe') }
}

export class GarrisonContain_GarrisonPointData {
  targetID: ObjectID = 0 as ObjectID
  placeFrame: number = 0
  lastEffectFrame: number = 0
}

export class GarrisonContain_StationPointData {
  occupantID: ObjectID = 0 as ObjectID
  position: Coord3D = blank(() => new Coord3D())
}
