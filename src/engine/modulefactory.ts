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

// Translated to TypeScript and changed: ModuleFactory.h and ModuleFactory.cpp.

import {
  ActiveBody, ActiveShroudUpgrade, AIUpdateInterface, AnimatedParticleSysBoneClientUpdate, AnimationSteeringUpdate, ArmorUpgrade, AssaultTransportAIUpdate,
  AssistedTargetingUpdate, AutoDepositUpdate, AutoFindHealingUpdate, AutoHealBehavior, BaikonurLaunchPower, BaseRegenerateUpdate, BattleBusSlowDeathBehavior,
  BattlePlanUpdate, BeaconClientUpdate, BoneFXDamage, BoneFXUpdate, BridgeBehavior, BridgeScaffoldBehavior, BridgeTowerBehavior, BunkerBusterBehavior,
  CashBountyPower, CashHackSpecialPower, CaveContain, CheckpointUpdate, ChinookAIUpdate, CleanupAreaPower, CleanupHazardUpdate, CommandButtonHuntUpdate,
  CommandSetUpgrade, ConvertToCarBombCrateCollide, ConvertToHijackedVehicleCrateCollide, CostModifierUpgrade, CountermeasuresBehavior, CreateCrateDie,
  CreateObjectDie, CrushDie, DamDie, DefaultProductionExitUpdate, DefectorSpecialPower, DeletionUpdate, DeliverPayloadAIUpdate, DemoTrapUpdate,
  DeployStyleAIUpdate, DestroyDie, DozerAIUpdate, DumbProjectileBehavior, DynamicGeometryInfoUpdate, DynamicShroudClearingRangeUpdate, EjectPilotDie,
  EMPUpdate, EnemyNearUpdate, ExperienceScalarUpgrade, FireOCLAfterWeaponCooldownUpdate, FireSpreadUpdate, FirestormDynamicGeometryInfoUpdate,
  FireWeaponCollide, FireWeaponPower, FireWeaponUpdate, FireWeaponWhenDamagedBehavior, FireWeaponWhenDeadBehavior, FlammableUpdate, FlightDeckBehavior,
  FloatUpdate, FXListDie, G, GarrisonContain, GenerateMinefieldBehavior, GrantScienceUpgrade, GrantStealthBehavior, GrantUpgradeCreate, HackInternetAIUpdate,
  HealContain, HealCrateCollide, HeightDieUpdate, HelicopterSlowDeathBehavior, HelixContain, HighlanderBody, HijackerUpdate, HiveStructureBody, HordeUpdate,
  ImmortalBody, InactiveBody, type INI, InstantDeathBehavior, InternetHackContain, JetAIUpdate, JetSlowDeathBehavior, KeepObjectDie, LaserUpdate,
  LeafletDropBehavior, LifetimeUpdate, LockWeaponCreate, LocomotorSetUpgrade, MaxHealthUpgrade, MinefieldBehavior, MissileAIUpdate,
  MissileLauncherBuildingUpdate, MobMemberSlavedUpdate, MobNexusContain, ModelConditionUpgrade, type Module, type ModuleData, ModuleType,
  MoneyCrateCollide, NAMEKEY, type NameKeyType, NeutronBlastBehavior, NeutronMissileSlowDeathBehavior, NeutronMissileUpdate, ObjectCreationUpgrade,
  OCLSpecialPower, OCLUpdate, OpenContain, OverchargeBehavior, OverlordContain, ParachuteContain, ParkingPlaceBehavior, ParticleUplinkCannonUpdate,
  PassengersFireUpgrade, PhysicsBehavior, PilotFindVehicleUpdate, PointDefenseLaserUpdate, PoisonedBehavior, PowerPlantUpdate, PowerPlantUpgrade,
  PreorderCreate, ProductionUpdate, ProjectileStreamUpdate, ProneUpdate, PropagandaTowerBehavior, QueueProductionExitUpdate, RadarUpdate, RadarUpgrade,
  RadiusDecalUpdate, RailedTransportAIUpdate, RailedTransportContain, RailedTransportDockUpdate, RailroadBehavior, RebuildHoleBehavior, RebuildHoleExposeDie,
  ref, RepairDockUpdate, ReplaceObjectUpgrade, RiderChangeContain, SabotageCommandCenterCrateCollide, SabotageFakeBuildingCrateCollide,
  SabotageInternetCenterCrateCollide, SabotageMilitaryFactoryCrateCollide, SabotagePowerPlantCrateCollide, SabotageSuperweaponCrateCollide,
  SabotageSupplyCenterCrateCollide, SabotageSupplyDropzoneCrateCollide, SalvageCrateCollide, ShroudCrateCollide, SlavedUpdate, SlowDeathBehavior,
  SmartBombTargetHomingUpdate, type Snapshot, SpawnBehavior, SpawnPointProductionExitUpdate, SpecialAbility, SpecialAbilityUpdate, SpecialPowerCompletionDie,
  SpecialPowerCreate, SpectreGunshipDeploymentUpdate, SpectreGunshipUpdate, SpyVisionSpecialPower, SpyVisionUpdate, SquishCollide, StatusBitsUpgrade,
  StealthDetectorUpdate, StealthUpdate, StealthUpgrade, StickyBombUpdate, StructureBody, StructureCollapseUpdate, StructureToppleUpdate, SubObjectsUpgrade,
  SubsystemInterface, SupplyCenterCreate, SupplyCenterDockUpdate, SupplyCenterProductionExitUpdate, SupplyTruckAIUpdate, SupplyWarehouseCreate,
  SupplyWarehouseCripplingBehavior, SupplyWarehouseDockUpdate, SwayClientUpdate, TechBuildingBehavior, TensileFormationUpdate, type Thing, ToppleUpdate,
  TransitionDamageFX, TransportAIUpdate, TransportContain, TunnelContain, UndeadBody, UnitCrateCollide, UnpauseSpecialPowerUpgrade, UpgradeDie,
  VeterancyCrateCollide, VeterancyGainCreate, WanderAIUpdate, WaveGuideUpdate, WeaponBonusUpdate, WeaponBonusUpgrade, WeaponSetUpgrade, WorkerAIUpdate,
  type Xfer, DeployStyleAIUpdate_Generals, RTS, ZERO_HOUR_ADDED,
} from './all.ts'

export type NewModuleProc = (thing: Thing | null, moduleData: ModuleData | null) => Module | null
export type NewModuleDataProc = (ini: INI | null) => ModuleData | null

/** What addModule asks of a class: the macros MAKE_STANDARD_MODULE_... and the bases of the module give it. */
export interface ModuleClass {
  friend_newModuleInstance: NewModuleProc
  friend_newModuleData: NewModuleDataProc
  getModuleType(): ModuleType
  getInterfaceMask(): number
}

export class ModuleFactory_ModuleTemplate {
  m_createProc: NewModuleProc | null = null
  m_createDataProc: NewModuleDataProc | null = null
  m_whichInterfaces: number = 0
}

/**
 * We use TheModuleFactory to register classes that will be attached to objects and drawables which will be executed or "called back" in the correct situations ...
 * such as Die, Damage, Update etc or just as a place to store data specific to that type of thing
 */
export class ModuleFactory extends SubsystemInterface implements Snapshot {
  m_moduleTemplateMap: Map<NameKeyType, ModuleFactory_ModuleTemplate> = new Map()
  m_moduleDataList: ModuleData[] = []

  constructor() {
    super()
    this.m_moduleTemplateMap.clear()
    this.m_moduleDataList = []
  }

  override destroy(): void {
    this.m_moduleTemplateMap.clear()

    for (const data of this.m_moduleDataList) {
      data.destroy()
    }
    this.m_moduleDataList = []
    super.destroy()
  }

  /** Initialize the module factory.  Any class that needs to be attached to objects or drawables as modules needs to add a template for that class here */
  override init(): void {
    // behavior modules
    this.addModule({ AutoHealBehavior })
    this.addModule({ GrantStealthBehavior })
    this.addModule({ NeutronBlastBehavior })
    this.addModule({ BridgeBehavior })
    this.addModule({ BridgeScaffoldBehavior })
    this.addModule({ BridgeTowerBehavior })
    this.addModule({ CountermeasuresBehavior })
    this.addModule({ DumbProjectileBehavior })
    this.addModule({ PhysicsBehavior })
    this.addModule({ InstantDeathBehavior })
    this.addModule({ SlowDeathBehavior })
    this.addModule({ HelicopterSlowDeathBehavior })
    this.addModule({ NeutronMissileSlowDeathBehavior })
    this.addModule({ CaveContain })
    this.addModule({ OpenContain })
    this.addModule({ OverchargeBehavior })
    this.addModule({ HealContain })
    this.addModule({ GarrisonContain })
    this.addModule({ InternetHackContain })
    this.addModule({ TransportContain })
    this.addModule({ RiderChangeContain })
    this.addModule({ RailedTransportContain })
    this.addModule({ MobNexusContain })
    this.addModule({ TunnelContain })
    this.addModule({ OverlordContain })
    this.addModule({ HelixContain })
    this.addModule({ ParachuteContain })
    this.addModule({ PropagandaTowerBehavior })
    this.addModule({ BunkerBusterBehavior })
    this.addModule({ FireWeaponWhenDamagedBehavior })
    this.addModule({ FireWeaponWhenDeadBehavior })
    this.addModule({ GenerateMinefieldBehavior })
    this.addModule({ ParkingPlaceBehavior })
    this.addModule({ FlightDeckBehavior })
    this.addModule({ PoisonedBehavior })
    this.addModule({ RebuildHoleBehavior })
    this.addModule({ SupplyWarehouseCripplingBehavior })
    this.addModule({ TechBuildingBehavior })
    this.addModule({ MinefieldBehavior })
    this.addModule({ BattleBusSlowDeathBehavior })
    this.addModule({ JetSlowDeathBehavior })
    this.addModule({ RailroadBehavior })
    this.addModule({ SpawnBehavior })

    // die modules
    this.addModule({ DestroyDie })
    this.addModule({ FXListDie })
    this.addModule({ CrushDie })
    this.addModule({ DamDie })
    this.addModule({ CreateCrateDie })
    this.addModule({ CreateObjectDie })
    this.addModule({ EjectPilotDie })
    this.addModule({ SpecialPowerCompletionDie })
    this.addModule({ RebuildHoleExposeDie })
    this.addModule({ UpgradeDie })
    this.addModule({ KeepObjectDie })

    // update modules
    this.addModule({ AssistedTargetingUpdate })
    this.addModule({ AutoFindHealingUpdate })
    this.addModule({ BaseRegenerateUpdate })
    this.addModule({ StealthDetectorUpdate })
    this.addModule({ StealthUpdate })
    if (RTS.GENERALS) ModuleFactory.makeDecoratedNameKey('DelayedWeaponSetUpgradeUpdate', ModuleType.MODULETYPE_BEHAVIOR) // Nothing in the game has it.
    this.addModule({ DeletionUpdate })
    this.addModule({ SmartBombTargetHomingUpdate })
    this.addModule({ DynamicShroudClearingRangeUpdate })
    this.addModule({ DeployStyleAIUpdate: RTS.GENERALS ? DeployStyleAIUpdate_Generals : DeployStyleAIUpdate })
    this.addModule({ AssaultTransportAIUpdate })
    this.addModule({ HordeUpdate })
    this.addModule({ ToppleUpdate })
    this.addModule({ EnemyNearUpdate })
    this.addModule({ LifetimeUpdate })
    this.addModule({ RadiusDecalUpdate })
    this.addModule({ EMPUpdate })
    this.addModule({ LeafletDropBehavior })
    this.addModule({ AutoDepositUpdate })
    this.addModule({ WeaponBonusUpdate })
    this.addModule({ MissileAIUpdate })
    this.addModule({ NeutronMissileUpdate })
    this.addModule({ FireSpreadUpdate })
    this.addModule({ FireWeaponUpdate })
    this.addModule({ FlammableUpdate })
    this.addModule({ FloatUpdate })
    this.addModule({ TensileFormationUpdate })
    this.addModule({ HeightDieUpdate })
    this.addModule({ ChinookAIUpdate })
    this.addModule({ JetAIUpdate })
    this.addModule({ AIUpdateInterface })
    this.addModule({ SupplyTruckAIUpdate })
    this.addModule({ DeliverPayloadAIUpdate })
    this.addModule({ HackInternetAIUpdate })
    this.addModule({ DynamicGeometryInfoUpdate })
    this.addModule({ FirestormDynamicGeometryInfoUpdate })
    this.addModule({ LaserUpdate })
    this.addModule({ PointDefenseLaserUpdate })
    this.addModule({ CleanupHazardUpdate })
    this.addModule({ CommandButtonHuntUpdate })
    this.addModule({ PilotFindVehicleUpdate })
    this.addModule({ DemoTrapUpdate })
    this.addModule({ ParticleUplinkCannonUpdate })
    this.addModule({ SpectreGunshipUpdate })
    this.addModule({ SpectreGunshipDeploymentUpdate })
    this.addModule({ BaikonurLaunchPower })
    this.addModule({ BattlePlanUpdate })
    this.addModule({ ProjectileStreamUpdate })
    this.addModule({ QueueProductionExitUpdate })
    this.addModule({ RepairDockUpdate })
    this.addModule({ RailedTransportDockUpdate })
    this.addModule({ DefaultProductionExitUpdate })
    this.addModule({ SpawnPointProductionExitUpdate })
    this.addModule({ SpyVisionUpdate })
    this.addModule({ SlavedUpdate })
    this.addModule({ MobMemberSlavedUpdate })
    this.addModule({ OCLUpdate })
    this.addModule({ SpecialAbilityUpdate })
    this.addModule({ MissileLauncherBuildingUpdate })
    this.addModule({ SupplyCenterProductionExitUpdate })
    this.addModule({ SupplyCenterDockUpdate })
    this.addModule({ SupplyWarehouseDockUpdate })
    this.addModule({ DozerAIUpdate })
    this.addModule({ RailedTransportAIUpdate })
    this.addModule({ ProductionUpdate })
    this.addModule({ ProneUpdate })
    this.addModule({ StickyBombUpdate })
    this.addModule({ FireOCLAfterWeaponCooldownUpdate })
    this.addModule({ HijackerUpdate })
    this.addModule({ StructureToppleUpdate })
    this.addModule({ StructureCollapseUpdate })
    this.addModule({ BoneFXUpdate })
    this.addModule({ RadarUpdate })
    this.addModule({ AnimationSteeringUpdate })
    this.addModule({ TransportAIUpdate })
    this.addModule({ WanderAIUpdate })
    this.addModule({ WaveGuideUpdate })
    this.addModule({ WorkerAIUpdate })
    this.addModule({ PowerPlantUpdate })
    this.addModule({ CheckpointUpdate })

    // upgrade modules
    this.addModule({ CostModifierUpgrade })
    this.addModule({ ActiveShroudUpgrade })
    this.addModule({ ArmorUpgrade })
    this.addModule({ CommandSetUpgrade })
    this.addModule({ GrantScienceUpgrade })
    this.addModule({ PassengersFireUpgrade })
    if (RTS.GENERALS) ModuleFactory.makeDecoratedNameKey('DelayedUpgrade', ModuleType.MODULETYPE_BEHAVIOR) // Nor this one.
    this.addModule({ StatusBitsUpgrade })
    this.addModule({ SubObjectsUpgrade })
    this.addModule({ StealthUpgrade })
    this.addModule({ RadarUpgrade })
    this.addModule({ PowerPlantUpgrade })
    this.addModule({ LocomotorSetUpgrade })
    this.addModule({ ObjectCreationUpgrade })
    this.addModule({ ReplaceObjectUpgrade })
    this.addModule({ ModelConditionUpgrade })
    this.addModule({ UnpauseSpecialPowerUpgrade })
    this.addModule({ WeaponBonusUpgrade })
    this.addModule({ WeaponSetUpgrade })
    this.addModule({ WeaponBonusUpgrade })
    this.addModule({ ExperienceScalarUpgrade })
    this.addModule({ MaxHealthUpgrade })

    // create modules
    this.addModule({ LockWeaponCreate })
    this.addModule({ PreorderCreate })
    this.addModule({ SupplyCenterCreate })
    this.addModule({ SupplyWarehouseCreate })
    this.addModule({ SpecialPowerCreate })
    this.addModule({ GrantUpgradeCreate })
    this.addModule({ VeterancyGainCreate })

    // damage modules
    this.addModule({ BoneFXDamage })
    this.addModule({ TransitionDamageFX })

    // collide modules
    this.addModule({ FireWeaponCollide })
    this.addModule({ SquishCollide })

    this.addModule({ HealCrateCollide })
    this.addModule({ MoneyCrateCollide })
    this.addModule({ ShroudCrateCollide })
    this.addModule({ UnitCrateCollide })
    this.addModule({ VeterancyCrateCollide })
    this.addModule({ ConvertToCarBombCrateCollide })
    this.addModule({ ConvertToHijackedVehicleCrateCollide })
    this.addModule({ SabotageCommandCenterCrateCollide })
    this.addModule({ SabotageFakeBuildingCrateCollide })
    this.addModule({ SabotageInternetCenterCrateCollide })
    this.addModule({ SabotageMilitaryFactoryCrateCollide })
    this.addModule({ SabotagePowerPlantCrateCollide })
    this.addModule({ SabotageSuperweaponCrateCollide })
    this.addModule({ SabotageSupplyCenterCrateCollide })
    this.addModule({ SabotageSupplyDropzoneCrateCollide })
    this.addModule({ SalvageCrateCollide })

    // body modules
    this.addModule({ InactiveBody })
    this.addModule({ ActiveBody })
    this.addModule({ HighlanderBody })
    this.addModule({ ImmortalBody })
    this.addModule({ StructureBody })
    this.addModule({ HiveStructureBody })
    this.addModule({ UndeadBody })

    // contain modules
    // (none)

    // special power modules
    this.addModule({ CashHackSpecialPower })
    this.addModule({ DefectorSpecialPower })
    this.addModule({ OCLSpecialPower })
    this.addModule({ FireWeaponPower })
    this.addModule({ SpecialAbility })
    this.addModule({ SpyVisionSpecialPower })
    this.addModule({ CashBountyPower })
    this.addModule({ CleanupAreaPower })

    // destroy modules
    // (none)

    // client update modules
    this.addModule({ AnimatedParticleSysBoneClientUpdate })
    this.addModule({ SwayClientUpdate })
    this.addModule({ BeaconClientUpdate })
  }

  /** We don't reset during the lifetime of the app */
  override reset(): void {}
  /** As of now, we don't have a need for an update */
  override update(): void {}

  findModuleInterfaceMask(name: string, type: ModuleType): number {
    if (name === '') return 0

    const moduleTemplate = this.findModuleTemplate(name, type)
    if (moduleTemplate) {
      return moduleTemplate.m_whichInterfaces
    }

    return 0
  }

  newModuleDataFromINI(ini: INI | null, name: string, type: ModuleType, moduleTag: string): ModuleData | null {
    if (name === '') return null

    const moduleTemplate = this.findModuleTemplate(name, type)
    if (moduleTemplate) {
      const md = moduleTemplate.m_createDataProc!(ini)!
      md.setModuleTagNameKey(NAMEKEY(moduleTag))
      this.m_moduleDataList.push(md)
      return md
    }

    return null
  }

  static makeDecoratedNameKey(name: string, type: ModuleType): NameKeyType {
    return G.TheNameKeyGenerator!.nameToKey(String.fromCharCode(48 + type) + name)
  }

  findModuleTemplate(name: string, type: ModuleType): ModuleFactory_ModuleTemplate | null {
    const namekey = ModuleFactory.makeDecoratedNameKey(name, type)

    return this.m_moduleTemplateMap.get(namekey) ?? null
  }

  /** Allocate a new acton class istance given the name */
  newModule(thing: Thing | null, name: string, moduleData: ModuleData | null, type: ModuleType): Module | null {
    if (name === '') return null
    const mt = this.findModuleTemplate(name, type)
    if (mt) {
      const mod = mt.m_createProc!(thing, moduleData)

      return mod
    }

    return null
  }

  /** Add a module template to our list of templates */
  addModuleInternal(proc: NewModuleProc | null, dataproc: NewModuleDataProc | null, type: ModuleType, name: string, whichIntf: number): void {
    const namekey = ModuleFactory.makeDecoratedNameKey(name, type)
    let mtm = this.m_moduleTemplateMap.get(namekey)
    if (!mtm) this.m_moduleTemplateMap.set(namekey, (mtm = new ModuleFactory_ModuleTemplate()))
    mtm.m_createProc = proc
    mtm.m_createDataProc = dataproc
    mtm.m_whichInterfaces = whichIntf
  }

  /** The macro takes the name of the class from the source, for a build may shorten the names of classes: write addModule({ OpenContain }). */
  addModule(classname: Record<string, ModuleClass>): void {
    for (const [name, c] of Object.entries(classname)) {
      if (RTS.GENERALS && ZERO_HOUR_ADDED.has(name)) continue
      this.addModuleInternal(c.friend_newModuleInstance, c.friend_newModuleData, c.getModuleType(), name, c.getInterfaceMask())
    }
  }

  crc(xfer: Xfer | null): void {
    for (const md of this.m_moduleDataList) {
      md.crc(xfer)
    }
  }

  xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    for (const md of this.m_moduleDataList) {
      md.xfer(xfer)
    }
  }

  loadPostProcess(): void {}
}
