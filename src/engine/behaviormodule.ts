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

// Translated to TypeScript and changed: BehaviorModule.cpp and BehaviorModule.h.

import {
  type AIUpdateInterface, type BodyModuleInterface, type BridgeBehaviorInterface, type BridgeScaffoldBehaviorInterface, type BridgeTowerBehaviorInterface, type CollideModuleInterface,
  type ContainModuleInterface, Coord3D, type CountermeasuresBehaviorInterface, type CreateModuleInterface, type DamageModuleInterface, type DestroyModuleInterface, type DieModuleInterface,
  type DockUpdateInterface, type ExitInterface, type HordeUpdateInterface, ModuleData, ModuleType, type MultiIniFieldParse, type Object, type ObjectID, ObjectModule, type OverchargeBehaviorInterface,
  type PowerPlantUpdateInterface, type ProductionUpdateInterface, type ProjectileUpdateInterface, type RailedTransportDockUpdateInterface, type RebuildHoleBehaviorInterface, type Ref,
  type RunwayReservationType, type SlavedUpdateInterface, type SlowDeathBehaviorInterface, type SpawnBehaviorInterface, type SpecialPowerModuleInterface, type SpecialPowerUpdateInterface,
  type SpyVisionUpdate, type StealthUpdate, type Team, type Thing, type ThingTemplate, type UpdateModuleInterface, type UpgradeModuleInterface, type Xfer, ref,
} from './all.ts'

export class BehaviorModuleData extends ModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
  }
}

export abstract class BehaviorModuleInterface {
  abstract getBody(): BodyModuleInterface | null
  abstract getCollide(): CollideModuleInterface | null
  abstract getContain(): ContainModuleInterface | null
  abstract getCreate(): CreateModuleInterface | null
  abstract getDamage(): DamageModuleInterface | null
  abstract getDestroy(): DestroyModuleInterface | null
  abstract getDie(): DieModuleInterface | null
  abstract getSpecialPower(): SpecialPowerModuleInterface | null
  abstract getUpdate(): UpdateModuleInterface | null
  abstract getUpgrade(): UpgradeModuleInterface | null
  abstract getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null
  abstract getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null
  abstract getBridgeBehaviorInterface(): BridgeBehaviorInterface | null
  abstract getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null
  abstract getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null
  abstract getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null
  abstract getTransportPassengerInterface(): TransportPassengerInterface | null
  abstract getCaveInterface(): CaveInterface | null
  abstract getLandMineInterface(): LandMineInterface | null
  abstract getEjectPilotDieInterface(): DieModuleInterface | null
  abstract getProjectileUpdateInterface(): ProjectileUpdateInterface | null
  abstract getAIUpdateInterface(): AIUpdateInterface | null
  abstract getUpdateExitInterface(): ExitInterface | null
  abstract getDockUpdateInterface(): DockUpdateInterface | null
  abstract getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null
  abstract getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null
  abstract getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null
  abstract getSlavedUpdateInterface(): SlavedUpdateInterface | null
  abstract getProductionUpdateInterface(): ProductionUpdateInterface | null
  abstract getHordeUpdateInterface(): HordeUpdateInterface | null
  abstract getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null
  abstract getSpawnBehaviorInterface(): SpawnBehaviorInterface | null
  abstract getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null
}

export abstract class BehaviorModule extends ObjectModule implements BehaviorModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }
  override destroy(): void {
    super.destroy()
  }

  static getInterfaceMask(): number { return 0 }
  static getModuleType(): ModuleType { return ModuleType.MODULETYPE_BEHAVIOR }

  getBody(): BodyModuleInterface | null { return null }
  getCollide(): CollideModuleInterface | null { return null }
  getContain(): ContainModuleInterface | null { return null }
  getCreate(): CreateModuleInterface | null { return null }
  getDamage(): DamageModuleInterface | null { return null }
  getDestroy(): DestroyModuleInterface | null { return null }
  getDie(): DieModuleInterface | null { return null }
  getSpecialPower(): SpecialPowerModuleInterface | null { return null }
  getUpdate(): UpdateModuleInterface | null { return null }
  getUpgrade(): UpgradeModuleInterface | null { return null }
  getStealth(): StealthUpdate | null { return null }
  getSpyVisionUpdate(): SpyVisionUpdate | null { return null }
  getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return null }
  getRebuildHoleBehaviorInterface(): RebuildHoleBehaviorInterface | null { return null }
  getBridgeBehaviorInterface(): BridgeBehaviorInterface | null { return null }
  getBridgeTowerBehaviorInterface(): BridgeTowerBehaviorInterface | null { return null }
  getBridgeScaffoldBehaviorInterface(): BridgeScaffoldBehaviorInterface | null { return null }
  getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null { return null }
  getTransportPassengerInterface(): TransportPassengerInterface | null { return null }
  getCaveInterface(): CaveInterface | null { return null }
  getLandMineInterface(): LandMineInterface | null { return null }
  getEjectPilotDieInterface(): DieModuleInterface | null { return null }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return null }
  getAIUpdateInterface(): AIUpdateInterface | null { return null }
  getUpdateExitInterface(): ExitInterface | null { return null }
  getDockUpdateInterface(): DockUpdateInterface | null { return null }
  getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null { return null }
  getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null { return null }
  getSpecialPowerUpdateInterface(): SpecialPowerUpdateInterface | null { return null }
  getSlavedUpdateInterface(): SlavedUpdateInterface | null { return null }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return null }
  getHordeUpdateInterface(): HordeUpdateInterface | null { return null }
  getPowerPlantUpdateInterface(): PowerPlantUpdateInterface | null { return null }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return null }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return null }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}

export abstract class ParkingPlaceBehaviorInterface {
  abstract shouldReserveDoorWhenQueued(thing: ThingTemplate | null): boolean
  abstract hasAvailableSpaceFor(thing: ThingTemplate | null): boolean
  abstract hasReservedSpace(id: ObjectID): boolean
  abstract getSpaceIndex(id: ObjectID): number
  abstract reserveSpace(id: ObjectID, parkingOffset: number, info: ParkingPlaceBehaviorInterface_PPInfo | null): boolean
  abstract releaseSpace(id: ObjectID): void
  abstract reserveRunway(id: ObjectID, forLanding: boolean): boolean
  abstract calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void
  abstract releaseRunway(id: ObjectID): void
  abstract getRunwayCount(): number
  abstract getRunwayReservation(r: number, type?: RunwayReservationType): ObjectID
  abstract transferRunwayReservationToNextInLineForTakeoff(id: ObjectID): void
  abstract getApproachHeight(): number
  abstract getLandingDeckHeightOffset(): number
  abstract setHealee(healee: Object | null, add: boolean): void
  abstract killAllParkedUnits(): void
  abstract defectAllParkedUnits(newTeam: Team | null, detectionTime: number): void
  abstract calcBestParkingAssignment(id: ObjectID, pos: Coord3D | null, oldIndex?: Ref<number> | null, newIndex?: Ref<number> | null): boolean
  abstract getTaxiLocations(id: ObjectID): (Coord3D)[] | null
  abstract getCreationLocations(id: ObjectID): (Coord3D)[] | null
}

export class ParkingPlaceBehaviorInterface_PPInfo {
  parkingSpace: Coord3D = new Coord3D()
  parkingOrientation: number = 0
  runwayPrep: Coord3D = new Coord3D()
  runwayStart: Coord3D = new Coord3D()
  runwayEnd: Coord3D = new Coord3D()
  runwayExit: Coord3D = new Coord3D()
  runwayLandingStart: Coord3D = new Coord3D()
  runwayLandingEnd: Coord3D = new Coord3D()
  runwayApproach: Coord3D = new Coord3D()
  hangarInternal: Coord3D = new Coord3D()
  runwayTakeoffDist: number = 0
  hangarInternalOrient: number = 0
}

export abstract class TransportPassengerInterface {
  abstract tryToEvacuate(exposeStealthedUnits: boolean): boolean
}

export abstract class CaveInterface {
  abstract tryToSetCaveIndex(newIndex: number): void
  abstract setOriginalTeam(oldTeam: Team | null): void
}

export abstract class LandMineInterface {
  abstract setScootParms(start: Coord3D, end: Coord3D): void
  abstract disarm(): void
}
