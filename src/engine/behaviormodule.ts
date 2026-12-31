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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BehaviorModule.h. Take this line away when the file is translated.

import { AIUpdateInterface, BodyModuleInterface, BridgeBehaviorInterface, BridgeScaffoldBehaviorInterface, BridgeTowerBehaviorInterface, CollideModuleInterface, ContainModuleInterface, Coord3D, CountermeasuresBehaviorInterface, CreateModuleInterface, DamageModuleInterface, DestroyModuleInterface, DieModuleInterface, DockUpdateInterface, ExitInterface, HordeUpdateInterface, ModuleData, ModuleType, MultiIniFieldParse, Object, ObjectID, ObjectModule, OverchargeBehaviorInterface, PowerPlantUpdateInterface, ProductionUpdateInterface, ProjectileUpdateInterface, RailedTransportDockUpdateInterface, RebuildHoleBehaviorInterface, type Ref, RunwayReservationType, SlavedUpdateInterface, SlowDeathBehaviorInterface, SpawnBehaviorInterface, SpecialPowerModuleInterface, SpecialPowerUpdateInterface, SpyVisionUpdate, StealthUpdate, Team, Thing, ThingTemplate, UpdateModuleInterface, UpgradeModuleInterface, Xfer, blank, untranslated } from './all.ts'

export class BehaviorModuleData extends ModuleData {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BehaviorModuleData::buildFieldParse') }
}

export class BehaviorModuleInterface {
  getBody(): BodyModuleInterface | null { return untranslated('BehaviorModuleInterface::getBody = 0') }
  getCollide(): CollideModuleInterface | null { return untranslated('BehaviorModuleInterface::getCollide = 0') }
  getContain(): ContainModuleInterface | null { return untranslated('BehaviorModuleInterface::getContain = 0') }
  getCreate(): CreateModuleInterface | null { return untranslated('BehaviorModuleInterface::getCreate = 0') }
  getDamage(): DamageModuleInterface | null { return untranslated('BehaviorModuleInterface::getDamage = 0') }
  getDestroy(): DestroyModuleInterface | null { return untranslated('BehaviorModuleInterface::getDestroy = 0') }
  getDie(): DieModuleInterface | null { return untranslated('BehaviorModuleInterface::getDie = 0') }
  getSpecialPower(): SpecialPowerModuleInterface | null { return untranslated('BehaviorModuleInterface::getSpecialPower = 0') }
  getUpdate(): UpdateModuleInterface | null { return untranslated('BehaviorModuleInterface::getUpdate = 0') }
  getUpgrade(): UpgradeModuleInterface | null { return untranslated('BehaviorModuleInterface::getUpgrade = 0') }
  getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getParkingPlaceBehaviorInterface = 0') }
  getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getRebuildHoleBehaviorInterface = 0') }
  getBridgeBehaviorInterface(): BridgeBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getBridgeBehaviorInterface = 0') }
  getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getBridgeTowerBehaviorInterface = 0') }
  getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getBridgeScaffoldBehaviorInterface = 0') }
  getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getOverchargeBehaviorInterface = 0') }
  getTransportPassengerInterface(): TransportPassengerInterface | null { return untranslated('BehaviorModuleInterface::getTransportPassengerInterface = 0') }
  getCaveInterface(): CaveInterface | null { return untranslated('BehaviorModuleInterface::getCaveInterface = 0') }
  getLandMineInterface(): LandMineInterface | null { return untranslated('BehaviorModuleInterface::getLandMineInterface = 0') }
  getEjectPilotDieInterface(): DieModuleInterface | null { return untranslated('BehaviorModuleInterface::getEjectPilotDieInterface = 0') }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('BehaviorModuleInterface::getProjectileUpdateInterface = 0') }
  getAIUpdateInterface(): AIUpdateInterface | null { return untranslated('BehaviorModuleInterface::getAIUpdateInterface = 0') }
  getUpdateExitInterface(): ExitInterface | null { return untranslated('BehaviorModuleInterface::getUpdateExitInterface = 0') }
  getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('BehaviorModuleInterface::getDockUpdateInterface = 0') }
  getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null { return untranslated('BehaviorModuleInterface::getRailedTransportDockUpdateInterface = 0') }
  getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getSlowDeathBehaviorInterface = 0') }
  getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('BehaviorModuleInterface::getSpecialPowerUpdateInterface = 0') }
  getSlavedUpdateInterface(): SlavedUpdateInterface | null { return untranslated('BehaviorModuleInterface::getSlavedUpdateInterface = 0') }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return untranslated('BehaviorModuleInterface::getProductionUpdateInterface = 0') }
  getHordeUpdateInterface(): HordeUpdateInterface | null { return untranslated('BehaviorModuleInterface::getHordeUpdateInterface = 0') }
  getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null { return untranslated('BehaviorModuleInterface::getPowerPlantUpdateInterface = 0') }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getSpawnBehaviorInterface = 0') }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return untranslated('BehaviorModuleInterface::getCountermeasuresBehaviorInterface = 0') }
}

export class BehaviorModule extends ObjectModule implements BehaviorModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof ObjectModule>)); untranslated('BehaviorModule::BehaviorModule') }
  override destroy(): void { return untranslated('BehaviorModule::~BehaviorModule') }
  static getInterfaceMask(): number { return untranslated('BehaviorModule::getInterfaceMask') }
  static getModuleType(): ModuleType { return untranslated('BehaviorModule::getModuleType') }
  getBody(): BodyModuleInterface | null { return untranslated('BehaviorModule::getBody') }
  getCollide(): CollideModuleInterface | null { return untranslated('BehaviorModule::getCollide') }
  getContain(): ContainModuleInterface | null { return untranslated('BehaviorModule::getContain') }
  getCreate(): CreateModuleInterface | null { return untranslated('BehaviorModule::getCreate') }
  getDamage(): DamageModuleInterface | null { return untranslated('BehaviorModule::getDamage') }
  getDestroy(): DestroyModuleInterface | null { return untranslated('BehaviorModule::getDestroy') }
  getDie(): DieModuleInterface | null { return untranslated('BehaviorModule::getDie') }
  getSpecialPower(): SpecialPowerModuleInterface | null { return untranslated('BehaviorModule::getSpecialPower') }
  getUpdate(): UpdateModuleInterface | null { return untranslated('BehaviorModule::getUpdate') }
  getUpgrade(): UpgradeModuleInterface | null { return untranslated('BehaviorModule::getUpgrade') }
  getStealth(): StealthUpdate | null { return untranslated('BehaviorModule::getStealth') }
  getSpyVisionUpdate(): SpyVisionUpdate | null { return untranslated('BehaviorModule::getSpyVisionUpdate') }
  getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return untranslated('BehaviorModule::getParkingPlaceBehaviorInterface') }
  getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null { return untranslated('BehaviorModule::getRebuildHoleBehaviorInterface') }
  getBridgeBehaviorInterface(): BridgeBehaviorInterface | null { return untranslated('BehaviorModule::getBridgeBehaviorInterface') }
  getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null { return untranslated('BehaviorModule::getBridgeTowerBehaviorInterface') }
  getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null { return untranslated('BehaviorModule::getBridgeScaffoldBehaviorInterface') }
  getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null { return untranslated('BehaviorModule::getOverchargeBehaviorInterface') }
  getTransportPassengerInterface(): TransportPassengerInterface | null { return untranslated('BehaviorModule::getTransportPassengerInterface') }
  getCaveInterface(): CaveInterface | null { return untranslated('BehaviorModule::getCaveInterface') }
  getLandMineInterface(): LandMineInterface | null { return untranslated('BehaviorModule::getLandMineInterface') }
  getEjectPilotDieInterface(): DieModuleInterface | null { return untranslated('BehaviorModule::getEjectPilotDieInterface') }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('BehaviorModule::getProjectileUpdateInterface') }
  getAIUpdateInterface(): AIUpdateInterface | null { return untranslated('BehaviorModule::getAIUpdateInterface') }
  getUpdateExitInterface(): ExitInterface | null { return untranslated('BehaviorModule::getUpdateExitInterface') }
  getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('BehaviorModule::getDockUpdateInterface') }
  getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null { return untranslated('BehaviorModule::getRailedTransportDockUpdateInterface') }
  getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null { return untranslated('BehaviorModule::getSlowDeathBehaviorInterface') }
  getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return untranslated('BehaviorModule::getSpecialPowerUpdateInterface') }
  getSlavedUpdateInterface(): SlavedUpdateInterface | null { return untranslated('BehaviorModule::getSlavedUpdateInterface') }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return untranslated('BehaviorModule::getProductionUpdateInterface') }
  getHordeUpdateInterface(): HordeUpdateInterface | null { return untranslated('BehaviorModule::getHordeUpdateInterface') }
  getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null { return untranslated('BehaviorModule::getPowerPlantUpdateInterface') }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return untranslated('BehaviorModule::getSpawnBehaviorInterface') }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return untranslated('BehaviorModule::getCountermeasuresBehaviorInterface') }
  override crc(xfer: Xfer | null): void { return untranslated('BehaviorModule::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BehaviorModule::xfer') }
  override loadPostProcess(): void { return untranslated('BehaviorModule::loadPostProcess') }
}

export class ParkingPlaceBehaviorInterface {
  shouldReserveDoorWhenQueued(thing: ThingTemplate | null): boolean { return untranslated('ParkingPlaceBehaviorInterface::shouldReserveDoorWhenQueued = 0') }
  hasAvailableSpaceFor(thing: ThingTemplate | null): boolean { return untranslated('ParkingPlaceBehaviorInterface::hasAvailableSpaceFor = 0') }
  hasReservedSpace(id: ObjectID): boolean { return untranslated('ParkingPlaceBehaviorInterface::hasReservedSpace = 0') }
  getSpaceIndex(id: ObjectID): number { return untranslated('ParkingPlaceBehaviorInterface::getSpaceIndex = 0') }
  reserveSpace(id: ObjectID, parkingOffset: number, info: ParkingPlaceBehaviorInterface_PPInfo | null): boolean { return untranslated('ParkingPlaceBehaviorInterface::reserveSpace = 0') }
  releaseSpace(id: ObjectID): void { return untranslated('ParkingPlaceBehaviorInterface::releaseSpace = 0') }
  reserveRunway(id: ObjectID, forLanding: boolean): boolean { return untranslated('ParkingPlaceBehaviorInterface::reserveRunway = 0') }
  calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void { return untranslated('ParkingPlaceBehaviorInterface::calcPPInfo = 0') }
  releaseRunway(id: ObjectID): void { return untranslated('ParkingPlaceBehaviorInterface::releaseRunway = 0') }
  getRunwayCount(): number { return untranslated('ParkingPlaceBehaviorInterface::getRunwayCount = 0') }
  getRunwayReservation(r: number, type?: RunwayReservationType): ObjectID { return untranslated('ParkingPlaceBehaviorInterface::getRunwayReservation = 0') }
  transferRunwayReservationToNextInLineForTakeoff(id: ObjectID): void { return untranslated('ParkingPlaceBehaviorInterface::transferRunwayReservationToNextInLineForTakeoff = 0') }
  getApproachHeight(): number { return untranslated('ParkingPlaceBehaviorInterface::getApproachHeight = 0') }
  getLandingDeckHeightOffset(): number { return untranslated('ParkingPlaceBehaviorInterface::getLandingDeckHeightOffset = 0') }
  setHealee(healee: Object | null, add: boolean): void { return untranslated('ParkingPlaceBehaviorInterface::setHealee = 0') }
  killAllParkedUnits(): void { return untranslated('ParkingPlaceBehaviorInterface::killAllParkedUnits = 0') }
  defectAllParkedUnits(newTeam: Team | null, detectionTime: number): void { return untranslated('ParkingPlaceBehaviorInterface::defectAllParkedUnits = 0') }
  calcBestParkingAssignment(id: ObjectID, pos: Coord3D | null, oldIndex?: Ref<number> | null, newIndex?: Ref<number> | null): boolean { return untranslated('ParkingPlaceBehaviorInterface::calcBestParkingAssignment = 0') }
  getTaxiLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('ParkingPlaceBehaviorInterface::getTaxiLocations = 0') }
  getCreationLocations(id: ObjectID): (Coord3D)[] | null { return untranslated('ParkingPlaceBehaviorInterface::getCreationLocations = 0') }
}

export class ParkingPlaceBehaviorInterface_PPInfo {
  parkingSpace: Coord3D = blank(() => new Coord3D())
  parkingOrientation: number = 0
  runwayPrep: Coord3D = blank(() => new Coord3D())
  runwayStart: Coord3D = blank(() => new Coord3D())
  runwayEnd: Coord3D = blank(() => new Coord3D())
  runwayExit: Coord3D = blank(() => new Coord3D())
  runwayLandingStart: Coord3D = blank(() => new Coord3D())
  runwayLandingEnd: Coord3D = blank(() => new Coord3D())
  runwayApproach: Coord3D = blank(() => new Coord3D())
  hangarInternal: Coord3D = blank(() => new Coord3D())
  runwayTakeoffDist: number = 0
  hangarInternalOrient: number = 0
}

export class TransportPassengerInterface {
  tryToEvacuate(exposeStealthedUnits: boolean): boolean { return untranslated('TransportPassengerInterface::tryToEvacuate = 0') }
}

export class CaveInterface {
  tryToSetCaveIndex(newIndex: number): void { return untranslated('CaveInterface::tryToSetCaveIndex = 0') }
  setOriginalTeam(oldTeam: Team | null): void { return untranslated('CaveInterface::setOriginalTeam = 0') }
}

export class LandMineInterface {
  setScootParms(start: Coord3D, end: Coord3D): void { return untranslated('LandMineInterface::setScootParms = 0') }
  disarm(): void { return untranslated('LandMineInterface::disarm = 0') }
}
