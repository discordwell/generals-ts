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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FlightDeckBehavior.h. Take this line away when the file is translated.

import { AICommandParms, AICommandType, AIUpdateInterface, AIUpdateModuleData, Coord3D, DamageInfo, DieModuleInterface, ExitDoorType, ExitInterface, INI, Matrix3D, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParkingPlaceBehaviorInterface, ParkingPlaceBehaviorInterface_PPInfo, ParticleSystemTemplate, type Ref, RunwayReservationType, Team, Thing, ThingTemplate, UpdateSleepTime, Xfer, blank, mixin, untranslated } from './all.ts'

export class RunwayDefinition {
  m_spacesBoneNames: (string)[] = []
  m_taxiBoneNames: (string)[] = []
  m_creationBoneNames: (string)[] = []
  m_takeoffBoneNames: (string)[] = Array.from({ length: 2 }, () => '')
  m_landingBoneNames: (string)[] = Array.from({ length: 2 }, () => '')
  m_catapultParticleSystem: ParticleSystemTemplate | null = null
  constructor() {  }
}

export class FlightDeckBehaviorModuleData extends AIUpdateModuleData {
  m_runwayInfo: (RunwayDefinition)[] = Array.from({ length: 2 }, () => blank(() => new RunwayDefinition()))
  m_thingTemplateName: string = ''
  m_healAmount: number = 0
  m_approachHeight: number = 0
  m_landingDeckHeightOffset: number = 0
  m_numRows: number = 0
  m_numCols: number = 0
  m_cleanupFrames: number = 0
  m_humanFollowFrames: number = 0
  m_replacementFrames: number = 0
  m_dockAnimationFrames: number = 0
  m_launchWaveFrames: number = 0
  m_launchRampFrames: number = 0
  m_lowerRampFrames: number = 0
  m_catapultFireFrames: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FlightDeckBehaviorModuleData::buildFieldParse') }
  static parseRunwayStrip(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('FlightDeckBehaviorModuleData::parseRunwayStrip') }
}

export interface FlightDeckBehavior extends ExitInterface {}
export class FlightDeckBehavior extends AIUpdateInterface implements ParkingPlaceBehaviorInterface, DieModuleInterface, ExitInterface {
  m_thingTemplate: ThingTemplate | null = null
  m_spaces: (FlightDeckBehavior_FlightDeckInfo)[] = []
  m_runways: (FlightDeckBehavior_RunwayInfo)[] = []
  m_healing: (FlightDeckBehavior_HealingInfo)[] = []
  m_nextHealFrame: number = 0
  m_nextCleanupFrame: number = 0
  m_startedProductionFrame: number = 0
  m_nextAllowedProductionFrame: number = 0
  m_nextLaunchWaveFrame: (number)[] = Array.from({ length: 2 }, () => 0)
  m_rampUpFrame: (number)[] = Array.from({ length: 2 }, () => 0)
  m_catapultSystemFrame: (number)[] = Array.from({ length: 2 }, () => 0)
  m_lowerRampFrame: (number)[] = Array.from({ length: 2 }, () => 0)
  m_designatedTarget: ObjectID = 0 as ObjectID
  m_designatedCommand: AICommandType = 0 as AICommandType
  m_designatedPosition: Coord3D = blank(() => new Coord3D())
  m_gotInfo: boolean = false
  m_rampUp: (boolean)[] = Array.from({ length: 2 }, () => false)
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('FlightDeckBehavior::FlightDeckBehavior') }
  override destroy(): void { return untranslated('FlightDeckBehavior::~FlightDeckBehavior') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FlightDeckBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FlightDeckBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FlightDeckBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FlightDeckBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('FlightDeckBehavior::loadPostProcess') }
  getFlightDeckBehaviorModuleData(): FlightDeckBehaviorModuleData | null { return untranslated('FlightDeckBehavior::getFlightDeckBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FlightDeckBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('FlightDeckBehavior::getInterfaceMask') }
  override getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return untranslated('FlightDeckBehavior::getParkingPlaceBehaviorInterface') }
  override getUpdateExitInterface(): ExitInterface | null { return untranslated('FlightDeckBehavior::getUpdateExitInterface') }
  override getDie(): DieModuleInterface | null { return untranslated('FlightDeckBehavior::getDie') }
  isExitBusy(): boolean { return untranslated('FlightDeckBehavior::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('FlightDeckBehavior::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('FlightDeckBehavior::exitObjectViaDoor') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('FlightDeckBehavior::unreserveDoorForExit') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('FlightDeckBehavior::exitObjectByBudding') }
  getExitPosition(rallyPoint: Coord3D): boolean { return untranslated('FlightDeckBehavior::getExitPosition') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('FlightDeckBehavior::getNaturalRallyPoint') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('FlightDeckBehavior::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('FlightDeckBehavior::getRallyPoint') }
  override update(): UpdateSleepTime { return untranslated('FlightDeckBehavior::update') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('FlightDeckBehavior::onDie') }
  shouldReserveDoorWhenQueued(thing: ThingTemplate | null): boolean { return untranslated('FlightDeckBehavior::shouldReserveDoorWhenQueued') }
  hasAvailableSpaceFor(thing: ThingTemplate | null): boolean { return untranslated('FlightDeckBehavior::hasAvailableSpaceFor') }
  hasReservedSpace(id: ObjectID): boolean { return untranslated('FlightDeckBehavior::hasReservedSpace') }
  getSpaceIndex(id: ObjectID): number { return untranslated('FlightDeckBehavior::getSpaceIndex') }
  reserveSpace(id: ObjectID, parkingOffset: number, info: ParkingPlaceBehaviorInterface_PPInfo | null): boolean { return untranslated('FlightDeckBehavior::reserveSpace') }
  releaseSpace(id: ObjectID): void { return untranslated('FlightDeckBehavior::releaseSpace') }
  reserveRunway(id: ObjectID, forLanding: boolean): boolean { return untranslated('FlightDeckBehavior::reserveRunway') }
  releaseRunway(id: ObjectID): void { return untranslated('FlightDeckBehavior::releaseRunway') }
  calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void { return untranslated('FlightDeckBehavior::calcPPInfo') }
  getRunwayCount(): number { return untranslated('FlightDeckBehavior::getRunwayCount') }
  getRunwayReservation(r: number, type: RunwayReservationType): ObjectID { return untranslated('FlightDeckBehavior::getRunwayReservation') }
  transferRunwayReservationToNextInLineForTakeoff(id: ObjectID): void { return untranslated('FlightDeckBehavior::transferRunwayReservationToNextInLineForTakeoff') }
  getApproachHeight(): number { return untranslated('FlightDeckBehavior::getApproachHeight') }
  getLandingDeckHeightOffset(): number { return untranslated('FlightDeckBehavior::getLandingDeckHeightOffset') }
  setHealee(healee: Object | null, add: boolean): void { return untranslated('FlightDeckBehavior::setHealee') }
  killAllParkedUnits(): void { return untranslated('FlightDeckBehavior::killAllParkedUnits') }
  defectAllParkedUnits(newTeam: Team | null, detectionTime: number): void { return untranslated('FlightDeckBehavior::defectAllParkedUnits') }
  calcBestParkingAssignment(id: ObjectID, pos: Coord3D | null, oldIndex?: Ref<number> | null, newIndex?: Ref<number> | null): boolean { return untranslated('FlightDeckBehavior::calcBestParkingAssignment') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('FlightDeckBehavior::aiDoCommand') }
  getTaxiLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('FlightDeckBehavior::getTaxiLocations') }
  getCreationLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('FlightDeckBehavior::getCreationLocations') }
  isAbleToGiveUpParkingSpace(jet: Object | null): boolean { return untranslated('FlightDeckBehavior::isAbleToGiveUpParkingSpace') }
  isAbleToMoveForward(jet: Object): boolean { return untranslated('FlightDeckBehavior::isAbleToMoveForward') }
  isInPositionToTakeoff(jet: Object): boolean { return untranslated('FlightDeckBehavior::isInPositionToTakeoff') }
  validateAssignments(): void { return untranslated('FlightDeckBehavior::validateAssignments') }
  propagateOrdersToPlanes(): void { return untranslated('FlightDeckBehavior::propagateOrdersToPlanes') }
  propagateOrderToSpecificPlane(jet: Object | null): void { return untranslated('FlightDeckBehavior::propagateOrderToSpecificPlane') }
  hasTakeoffOrders(): boolean { return untranslated('FlightDeckBehavior::hasTakeoffOrders') }
  buildInfo(createUnits?: boolean): void { return untranslated('FlightDeckBehavior::buildInfo') }
  purgeDead(): void { return untranslated('FlightDeckBehavior::purgeDead') }
  resetWakeFrame(): void { return untranslated('FlightDeckBehavior::resetWakeFrame') }
  findPPI(id: ObjectID): FlightDeckBehavior_FlightDeckInfo | null { return untranslated('FlightDeckBehavior::findPPI') }
  findEmptyPPI(): FlightDeckBehavior_FlightDeckInfo | null { return untranslated('FlightDeckBehavior::findEmptyPPI') }
}
mixin(FlightDeckBehavior, ExitInterface)

export class FlightDeckBehavior_FlightDeckInfo {
  m_prep: Coord3D = blank(() => new Coord3D())
  m_orientation: number = 0
  m_runway: number = 0
  m_objectInSpace: ObjectID = 0 as ObjectID
  constructor() {  }
}

export class FlightDeckBehavior_RunwayInfo {
  m_start: Coord3D = blank(() => new Coord3D())
  m_startTransform: Matrix3D = blank(() => new Matrix3D())
  m_end: Coord3D = blank(() => new Coord3D())
  m_landingStart: Coord3D = blank(() => new Coord3D())
  m_landingEnd: Coord3D = blank(() => new Coord3D())
  m_taxi: (Coord3D)[] = []
  m_creation: (Coord3D)[] = []
  m_startOrient: number = 0
  m_inUseByForTakeoff: ObjectID = 0 as ObjectID
  m_inUseByForLanding: ObjectID = 0 as ObjectID
}

export class FlightDeckBehavior_HealingInfo {
  m_gettingHealedID: ObjectID = 0 as ObjectID
  m_healStartFrame: number = 0
}
