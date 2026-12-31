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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ParkingPlaceBehavior.h. Take this line away when the file is translated.

import { Coord3D, DamageInfo, DieModuleInterface, ExitDoorType, ExitInterface, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParkingPlaceBehaviorInterface, ParkingPlaceBehaviorInterface_PPInfo, type Ref, RunwayReservationType, Team, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, mixin, untranslated } from './all.ts'

export class ParkingPlaceBehaviorModuleData extends UpdateModuleData {
  m_healAmount: number = 0
  m_numRows: number = 0
  m_numCols: number = 0
  m_approachHeight: number = 0
  m_landingDeckHeightOffset: number = 0
  m_hasRunways: boolean = false
  m_parkInHangars: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('ParkingPlaceBehaviorModuleData::buildFieldParse') }
}

export interface ParkingPlaceBehavior extends ExitInterface {}
export class ParkingPlaceBehavior extends UpdateModule implements DieModuleInterface, ParkingPlaceBehaviorInterface, ExitInterface {
  m_spaces: (ParkingPlaceBehavior_ParkingPlaceInfo)[] = []
  m_runways: (ParkingPlaceBehavior_RunwayInfo)[] = []
  m_healing: (ParkingPlaceBehavior_HealingInfo)[] = []
  m_nextHealFrame: number = 0
  m_gotInfo: boolean = false
  m_heliRallyPoint: Coord3D = blank(() => new Coord3D())
  m_heliRallyPointExists: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('ParkingPlaceBehavior::ParkingPlaceBehavior') }
  override destroy(): void { return untranslated('ParkingPlaceBehavior::~ParkingPlaceBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('ParkingPlaceBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('ParkingPlaceBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('ParkingPlaceBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParkingPlaceBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('ParkingPlaceBehavior::loadPostProcess') }
  getParkingPlaceBehaviorModuleData(): ParkingPlaceBehaviorModuleData | null { return untranslated('ParkingPlaceBehavior::getParkingPlaceBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('ParkingPlaceBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('ParkingPlaceBehavior::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('ParkingPlaceBehavior::getDie') }
  override getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return untranslated('ParkingPlaceBehavior::getParkingPlaceBehaviorInterface') }
  override getUpdateExitInterface(): ExitInterface | null { return untranslated('ParkingPlaceBehavior::getUpdateExitInterface') }
  isExitBusy(): boolean { return untranslated('ParkingPlaceBehavior::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('ParkingPlaceBehavior::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('ParkingPlaceBehavior::exitObjectViaDoor') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('ParkingPlaceBehavior::unreserveDoorForExit') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('ParkingPlaceBehavior::exitObjectByBudding') }
  getExitPosition(rallyPoint: Coord3D): boolean { return untranslated('ParkingPlaceBehavior::getExitPosition') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('ParkingPlaceBehavior::getNaturalRallyPoint') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('ParkingPlaceBehavior::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('ParkingPlaceBehavior::getRallyPoint') }
  override update(): UpdateSleepTime { return untranslated('ParkingPlaceBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('ParkingPlaceBehavior::onDie') }
  shouldReserveDoorWhenQueued(thing: ThingTemplate | null): boolean { return untranslated('ParkingPlaceBehavior::shouldReserveDoorWhenQueued') }
  hasAvailableSpaceFor(thing: ThingTemplate | null): boolean { return untranslated('ParkingPlaceBehavior::hasAvailableSpaceFor') }
  hasReservedSpace(id: ObjectID): boolean { return untranslated('ParkingPlaceBehavior::hasReservedSpace') }
  getSpaceIndex(id: ObjectID): number { return untranslated('ParkingPlaceBehavior::getSpaceIndex') }
  reserveSpace(id: ObjectID, parkingOffset: number, info: ParkingPlaceBehaviorInterface_PPInfo | null): boolean { return untranslated('ParkingPlaceBehavior::reserveSpace') }
  releaseSpace(id: ObjectID): void { return untranslated('ParkingPlaceBehavior::releaseSpace') }
  reserveRunway(id: ObjectID, forLanding: boolean): boolean { return untranslated('ParkingPlaceBehavior::reserveRunway') }
  releaseRunway(id: ObjectID): void { return untranslated('ParkingPlaceBehavior::releaseRunway') }
  calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void { return untranslated('ParkingPlaceBehavior::calcPPInfo') }
  getRunwayCount(): number { return untranslated('ParkingPlaceBehavior::getRunwayCount') }
  getRunwayReservation(r: number, type: RunwayReservationType): ObjectID { return untranslated('ParkingPlaceBehavior::getRunwayReservation') }
  transferRunwayReservationToNextInLineForTakeoff(id: ObjectID): void { return untranslated('ParkingPlaceBehavior::transferRunwayReservationToNextInLineForTakeoff') }
  getApproachHeight(): number { return untranslated('ParkingPlaceBehavior::getApproachHeight') }
  getLandingDeckHeightOffset(): number { return untranslated('ParkingPlaceBehavior::getLandingDeckHeightOffset') }
  setHealee(healee: Object | null, add: boolean): void { return untranslated('ParkingPlaceBehavior::setHealee') }
  killAllParkedUnits(): void { return untranslated('ParkingPlaceBehavior::killAllParkedUnits') }
  defectAllParkedUnits(newTeam: Team | null, detectionTime: number): void { return untranslated('ParkingPlaceBehavior::defectAllParkedUnits') }
  calcBestParkingAssignment(id: ObjectID, pos: Coord3D | null, oldIndex?: Ref<number> | null, newIndex?: Ref<number> | null): boolean { return untranslated('ParkingPlaceBehavior::calcBestParkingAssignment') }
  getTaxiLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('ParkingPlaceBehavior::getTaxiLocations') }
  getCreationLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('ParkingPlaceBehavior::getCreationLocations') }
  buildInfo(): void { return untranslated('ParkingPlaceBehavior::buildInfo') }
  purgeDead(): void { return untranslated('ParkingPlaceBehavior::purgeDead') }
  resetWakeFrame(): void { return untranslated('ParkingPlaceBehavior::resetWakeFrame') }
  findPPI(id: ObjectID): ParkingPlaceBehavior_ParkingPlaceInfo | null { return untranslated('ParkingPlaceBehavior::findPPI') }
  findEmptyPPI(): ParkingPlaceBehavior_ParkingPlaceInfo | null { return untranslated('ParkingPlaceBehavior::findEmptyPPI') }
}
mixin(ParkingPlaceBehavior, ExitInterface)

export class ParkingPlaceBehavior_ParkingPlaceInfo {
  m_hangarStart: Coord3D = blank(() => new Coord3D())
  m_hangarStartOrient: number = 0
  m_location: Coord3D = blank(() => new Coord3D())
  m_prep: Coord3D = blank(() => new Coord3D())
  m_orientation: number = 0
  m_runway: number = 0
  m_door: ExitDoorType = 0 as ExitDoorType
  m_objectInSpace: ObjectID = 0 as ObjectID
  m_reservedForExit: boolean = false
  constructor() {  }
}

export class ParkingPlaceBehavior_RunwayInfo {
  m_start: Coord3D = blank(() => new Coord3D())
  m_end: Coord3D = blank(() => new Coord3D())
  m_inUseBy: ObjectID = 0 as ObjectID
  m_nextInLineForTakeoff: ObjectID = 0 as ObjectID
  m_wasInLine: boolean = false
}

export class ParkingPlaceBehavior_HealingInfo {
  m_gettingHealedID: ObjectID = 0 as ObjectID
  m_healStartFrame: number = 0
}
