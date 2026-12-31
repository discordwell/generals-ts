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

// Translated to TypeScript and changed: ActionManager.h and ActionManager.cpp.

import {
  AbleToAttackType, CanAttackResult, CanEnterType, CellShroudStatus, CommandSourceType, Coord3D, DamageType, DisabledType, DockUpdateInterface, DozerTask, G,
  KindOfType, Object, ObjectShroudStatus, ObjectStatusTypes, Player, PlayerType, RailedTransportDockUpdate, RailroadBehavior, Region3D, Relationship,
  SpecialPowerTemplate, SpecialPowerType, StaticNameKey, SubsystemInterface, SupplyCenterDockUpdate, SupplyWarehouseDockUpdate, WeaponSlotType,
} from './all.ts'

const key_warehouseUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')
const key_centerUpdate = new StaticNameKey('SupplyCenterDockUpdate')
const key_railedTransportDockUpdate = new StaticNameKey('RailedTransportDockUpdate')
const key_railroadBehavior = new StaticNameKey('RailroadBehavior')

const mapRegion = new Region3D()

function appearsToContainFriendlies(obj: Object, otherObject: Object): boolean {
  const otherContain = otherObject.getContain()
  if (otherContain) {
    const otherPlayer = otherContain.getApparentControllingPlayer(obj.getControllingPlayer())
    if (otherPlayer && obj.getTeam()!.getRelationship(otherPlayer.getDefaultTeam()) !== Relationship.ENEMIES) return true
  }
  return false
}

function isObjectShroudedForAction(source: Object | null, target: Object | null, commandSource: CommandSourceType): boolean {
  if (source && target && source.getControllingPlayer()) {
    if (source.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_HUMAN && commandSource !== CommandSourceType.CMD_FROM_SCRIPT &&
      target.getShroudedStatus(source.getControllingPlayer()!.getPlayerIndex()) >= ObjectShroudStatus.OBJECTSHROUD_FOGGED) return true
  }
  return false
}

function isPointOnMap(testPos: Coord3D): boolean {
  G.TheTerrainLogic!.getExtent(mapRegion)
  return mapRegion.isInRegionNoZ(testPos)
}

export class ActionManager extends SubsystemInterface {
  override destroy(): void { super.destroy() }
  override init(): void {}
  override reset(): void {}
  override update(): void {}

  canGetRepairedAt(obj: Object | null, repairDest: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || repairDest === null) return false
    const r = obj.getRelationship(repairDest)
    if (r !== Relationship.ALLIES) return false
    if (obj.isEffectivelyDead()) return false
    if (!obj.isMobile()) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ||
      repairDest.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (repairDest.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    if (!obj.isKindOf(KindOfType.KINDOF_VEHICLE)) return false
    if (obj.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
      if (!obj.isAboveTerrain() || !repairDest.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) return false
    } else {
      if (!repairDest.isKindOf(KindOfType.KINDOF_REPAIR_PAD)) return false
    }
    const body = obj.getBodyModule()
    if (body!.getHealth() === body!.getMaxHealth()) return false
    if (isObjectShroudedForAction(obj, repairDest, commandSource)) return false
    return true
  }

  canTransferSuppliesAt(obj: Object | null, transferDest: Object | null): boolean {
    if (obj === null || transferDest === null) return false
    if (transferDest.isEffectivelyDead()) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ||
      transferDest.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (transferDest.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    const ai = obj.getAI()
    if (ai === null) return false
    const supplyTruck = ai.getSupplyTruckAIInterface()
    if (supplyTruck === null) return false
    const warehouseModule = transferDest.findUpdateModule(key_warehouseUpdate.key()) as SupplyWarehouseDockUpdate | null
    if (warehouseModule) if (warehouseModule.getBoxesStored() === 0 || transferDest.getRelationship(obj) === Relationship.ENEMIES) return false
    const centerModule = transferDest.findUpdateModule(key_centerUpdate.key()) as SupplyCenterDockUpdate | null
    if (centerModule) if (supplyTruck.getNumberBoxes() === 0 || transferDest.getControllingPlayer() !== obj.getControllingPlayer()) return false
    if ((warehouseModule === null) && (centerModule === null)) return false
    if (!supplyTruck.isAvailableForSupplying()) return false
    // Unlike the other commands, this one is allowed in the fog.
    const objPlayer = obj.getControllingPlayer()
    if (objPlayer) {
      if (objPlayer.getPlayerType() === PlayerType.PLAYER_HUMAN &&
        transferDest.getShroudedStatus(objPlayer.getPlayerIndex()) === ObjectShroudStatus.OBJECTSHROUD_SHROUDED) return false
    }
    return true
  }

  canDockAt(obj: Object | null, dockDest: Object | null, commandSource: CommandSourceType): boolean {
    let di: DockUpdateInterface | null = null
    const modules = dockDest!.getBehaviorModules()
    for (let i = 0; modules[i]; ++i) {
      if ((di = modules[i]!.getDockUpdateInterface()) !== null) break
    }
    if (di === null) return false
    if (this.canTransferSuppliesAt(obj, dockDest)) return true
    const fdu = dockDest!.findUpdateModule(key_railedTransportDockUpdate.key()) as RailedTransportDockUpdate | null
    if (fdu) {
      if (obj!.isKindOf(KindOfType.KINDOF_VEHICLE) || obj!.isKindOf(KindOfType.KINDOF_INFANTRY)) return true
    }
    return false
  }

  canGetHealedAt(obj: Object | null, healDest: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || healDest === null) return false
    const r = obj.getRelationship(healDest)
    if (r !== Relationship.ALLIES) return false
    if (healDest.isEffectivelyDead()) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ||
      healDest.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (healDest.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    if (!obj.isKindOf(KindOfType.KINDOF_INFANTRY)) return false
    if (!healDest.isKindOf(KindOfType.KINDOF_HEAL_PAD)) return false
    if (isObjectShroudedForAction(obj, healDest, commandSource)) return false
    const body = obj.getBodyModule()
    if (body && body.getHealth() === body.getMaxHealth()) return false
    return true
  }

  canRepairObject(obj: Object | null, objectToRepair: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToRepair === null) return false
    const r = obj.getRelationship(objectToRepair)
    if (r === Relationship.ENEMIES) return false
    if (objectToRepair.isEffectivelyDead()) return false
    if (objectToRepair.isKindOf(KindOfType.KINDOF_BRIDGE) || objectToRepair.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ||
      objectToRepair.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (objectToRepair.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) return false
    if (!obj.isKindOf(KindOfType.KINDOF_DOZER)) return false
    if (!objectToRepair.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false
    const body = objectToRepair.getBodyModule()
    if (body!.getHealth() === body!.getMaxHealth()) return false
    if (isObjectShroudedForAction(obj, objectToRepair, commandSource)) return false
    if (obj.getContainedBy()) return false
    return true
  }

  canResumeConstructionOf(obj: Object | null, objectBeingConstructed: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectBeingConstructed === null) return false
    if (!obj.isKindOf(KindOfType.KINDOF_DOZER)) return false
    const r = obj.getRelationship(objectBeingConstructed)
    if (r !== Relationship.ALLIES) return false
    if (!objectBeingConstructed.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (obj.isEffectivelyDead()) return false
    const builder = G.TheGameLogic!.findObjectByID(objectBeingConstructed.getBuilderID())
    if (builder) {
      const ai = builder.getAI()
      if (ai) {
        const dozerAI = ai.getDozerAIInterface()
        if (dozerAI) {
          if (dozerAI.getCurrentTask() === DozerTask.DOZER_TASK_BUILD && dozerAI.getTaskTarget(DozerTask.DOZER_TASK_BUILD) === objectBeingConstructed.getID()) return false
        }
      }
    }
    if (isObjectShroudedForAction(obj, objectBeingConstructed, commandSource)) return false
    return true
  }

  canEnterObject(obj: Object | null, objectToEnter: Object | null, commandSource: CommandSourceType, mode: CanEnterType): boolean {
    if (obj === null || objectToEnter === null) return false
    if (obj === objectToEnter) return false
    if (objectToEnter.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToEnter, commandSource)) return false
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ||
      objectToEnter.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (objectToEnter.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI) || obj.isKindOf(KindOfType.KINDOF_MOB_NEXUS) ||
      objectToEnter.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) return false
    if (objectToEnter.isDisabledByType(DisabledType.DISABLED_SUBDUED)) return false
    if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE) || obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) return false
    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && objectToEnter.isDisabledByType(DisabledType.DISABLED_UNMANNED)) {
      if (!obj.isKindOf(KindOfType.KINDOF_REJECT_UNMANNED)) return true
    }
    if (obj.isKindOf(KindOfType.KINDOF_AIRCRAFT) && objectToEnter.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) {
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET) && obj.getCarrierDeckHeight() >= obj.getPosition()!.z) return false
      if (!obj.isAboveTerrain()) return false
      if (obj.getControllingPlayer() === objectToEnter.getControllingPlayer()) {
        const modules = objectToEnter.getBehaviorModules()
        for (let i = 0; modules[i]; ++i) {
          const pp = modules[i]!.getParkingPlaceBehaviorInterface()
          if (pp === null) continue
          if (pp.hasReservedSpace(obj.getID())) return true
          if (pp.shouldReserveDoorWhenQueued(obj.getTemplate()) && pp.hasAvailableSpaceFor(obj.getTemplate())) return true
        }
      }
      return false
    }
    const modules = obj.getBehaviorModules()
    for (let i = 0; modules[i]; ++i) {
      const collide = modules[i]!.getCollide()
      if (!collide) continue
      if (collide.wouldLikeToCollideWith(objectToEnter)) return true
    }
    const contain = objectToEnter.getContain()
    if (!contain) return false
    if (contain.isHealContain()) {
      const body = obj.getBodyModule()
      if (body!.getHealth() === body!.getMaxHealth()) return false
    }
    if (mode === CanEnterType.COMBATDROP_INTO) {
      if (objectToEnter.isFactionStructure()) return false
    } else {
      let checkCapacity = mode === CanEnterType.CHECK_CAPACITY
      const containCount = contain.getContainCount() | 0
      const stealthContainCount = contain.getStealthUnitsContained() | 0
      const nonStealthContainCount = (containCount - stealthContainCount) | 0
      if (objectToEnter.getControllingPlayer() !== obj.getControllingPlayer()) {
        if (nonStealthContainCount > 0) return false
        if (objectToEnter.isFactionStructure()) return false
        if (stealthContainCount > 0 && nonStealthContainCount === 0) checkCapacity = false
      }
      if (checkCapacity && obj.getTransportSlotCount() === 0) return false
      if (!contain.isValidContainerFor(obj, checkCapacity)) return false
    }
    return true
  }

  getCanAttackObject(obj: Object | null, objectToAttack: Object | null, commandSource: CommandSourceType, attackType: AbleToAttackType): CanAttackResult {
    if (!obj || !objectToAttack || obj.isEffectivelyDead() || objectToAttack.isEffectivelyDead() || objectToAttack === obj) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
    if (!obj.isAbleToAttack()) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
    let result = obj.getAbleToAttackSpecificObject(attackType, objectToAttack, commandSource)
    if (result !== CanAttackResult.ATTACKRESULT_NOT_POSSIBLE) {
      if (commandSource === CommandSourceType.CMD_FROM_PLAYER) {
        let anyValidWeapon = false
        for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; i++) {
          const cmdSourceMask = obj.getWeaponInWeaponSlotCommandSourceMask(i as WeaponSlotType)
          if (cmdSourceMask) {
            anyValidWeapon = true
            break
          }
        }
        if (!anyValidWeapon) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
      }
      if (result === CanAttackResult.ATTACKRESULT_INVALID_SHOT && obj.isKindOf(KindOfType.KINDOF_DOZER)) {
        const weapon = obj.getCurrentWeapon()
        if (weapon && weapon.getDamageType() === DamageType.DAMAGE_DISARM) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
      }
      return result
    }
    if (obj.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      const spawnInterface = obj.getSpawnBehaviorInterface()
      if (spawnInterface) {
        const slave = spawnInterface.getClosestSlave(objectToAttack.getPosition())
        if (slave) {
          result = slave.getAbleToAttackSpecificObject(attackType, objectToAttack, commandSource)
          if (result !== CanAttackResult.ATTACKRESULT_NOT_POSSIBLE) return result
        }
      } else if (result === CanAttackResult.ATTACKRESULT_NOT_POSSIBLE) {
        const contain = obj.getContain()
        if (contain) {
          const rider = contain.getClosestRider(objectToAttack.getPosition())
          if (rider) {
            result = rider.getAbleToAttackSpecificObject(attackType, objectToAttack, commandSource)
            if (result !== CanAttackResult.ATTACKRESULT_NOT_POSSIBLE) return result
          }
        }
      }
    }
    return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
  }

  canConvertObjectToCarBomb(obj: Object | null, objectToConvert: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToConvert === null) return false
    if (objectToConvert.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToConvert, commandSource)) return false
    const modules = obj.getBehaviorModules()
    for (let i = 0; modules[i]; ++i) {
      const collide = modules[i]!.getCollide()
      if (!collide) continue
      if (collide.wouldLikeToCollideWith(objectToConvert) && collide.isCarBombCrateCollide()) return true
    }
    return false
  }

  canHijackVehicle(obj: Object | null, objectToHijack: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToHijack === null) return false
    if (objectToHijack.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToHijack, commandSource)) return false
    const r = obj.getRelationship(objectToHijack)
    if (r !== Relationship.ENEMIES) return false
    if (!objectToHijack.isKindOf(KindOfType.KINDOF_VEHICLE)) return false
    if (objectToHijack.isKindOf(KindOfType.KINDOF_AIRCRAFT)) return false
    if (objectToHijack.isKindOf(KindOfType.KINDOF_DRONE)) return false
    const modules = obj.getBehaviorModules()
    for (let i = 0; modules[i]; ++i) {
      const collide = modules[i]!.getCollide()
      if (!collide) continue
      if (collide.wouldLikeToCollideWith(objectToHijack) && collide.isHijackedVehicleCrateCollide()) return true
    }
    return false
  }

  canSabotageBuilding(obj: Object | null, objectToSabotage: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToSabotage === null) return false
    if (objectToSabotage.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToSabotage, commandSource)) return false
    const r = obj.getRelationship(objectToSabotage)
    if (r !== Relationship.ENEMIES) return false
    const modules = obj.getBehaviorModules()
    for (let i = 0; modules[i]; ++i) {
      const collide = modules[i]!.getCollide()
      if (!collide) continue
      if (collide.wouldLikeToCollideWith(objectToSabotage) && collide.isSabotageBuildingCrateCollide()) return true
    }
    return false
  }

  canMakeObjectDefector(obj: Object | null, objectToMakeDefector: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToMakeDefector === null) return false
    const r = obj.getRelationship(objectToMakeDefector)
    if (r !== Relationship.ENEMIES) return false
    if (objectToMakeDefector.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToMakeDefector, commandSource)) return false
    return true
  }

  canCaptureBuilding(obj: Object | null, objectToCapture: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToCapture === null) return false
    const isOwnerBlackLotus = obj.hasSpecialPower(SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING)
    if (!obj.hasSpecialPower(SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING) && !isOwnerBlackLotus) return false
    if (objectToCapture.isKindOf(KindOfType.KINDOF_IMMUNE_TO_CAPTURE)) return false
    let spInterface = obj.findSpecialPowerModuleInterface(SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING)
    if (!spInterface) spInterface = obj.findSpecialPowerModuleInterface(SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING)
    if (!spInterface) return false
    if (spInterface.getPercentReady() < 1) return false
    if (objectToCapture.isEffectivelyDead()) return false
    if (!objectToCapture.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false
    if (objectToCapture.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || objectToCapture.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return false
    if (isObjectShroudedForAction(obj, objectToCapture, commandSource)) return false
    const r = obj.getRelationship(objectToCapture)
    if (!(r === Relationship.ENEMIES || (objectToCapture.isKindOf(KindOfType.KINDOF_CAPTURABLE) && r !== Relationship.ALLIES))) return false
    if (objectToCapture.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !objectToCapture.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
      !objectToCapture.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) return false
    const contain = objectToCapture.getContain()
    if (contain !== null && contain.isGarrisonable()) {
      const containCount = contain.getContainCount() | 0
      const stealthContainCount = contain.getStealthUnitsContained() | 0
      const nonStealthContainCount = (containCount - stealthContainCount) | 0
      if (nonStealthContainCount > 0) return false
    }
    if (appearsToContainFriendlies(obj, objectToCapture)) return false
    return true
  }

  canDisableVehicleViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType, checkSourceRequirements = true): boolean {
    if (obj === null || objectToHack === null) return false
    if (checkSourceRequirements) {
      if (!obj.hasSpecialPower(SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK)) return false
    }
    const spInterface = obj.findSpecialPowerModuleInterface(SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK)
    if (checkSourceRequirements) {
      if (!spInterface || spInterface.getPercentReady() < 1) return false
    }
    if (objectToHack.isEffectivelyDead()) return false
    if (objectToHack.isKindOf(KindOfType.KINDOF_AIRCRAFT) || objectToHack.isAirborneTarget()) return false
    if (isObjectShroudedForAction(obj, objectToHack, commandSource)) return false
    const r = obj.getRelationship(objectToHack)
    if (r === Relationship.ENEMIES) {
      if (!objectToHack.isKindOf(KindOfType.KINDOF_VEHICLE)) return false
      if (objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) return false
      if (appearsToContainFriendlies(obj, objectToHack)) return false
      return true
    }
    return false
  }

  canStealCashViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToHack === null) return false
    if (!obj.hasSpecialPower(SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK)) return false
    const spInterface = obj.findSpecialPowerModuleInterface(SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK)
    if (!spInterface || spInterface.getPercentReady() < 1) return false
    if (objectToHack.isEffectivelyDead()) return false
    if (objectToHack.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (isObjectShroudedForAction(obj, objectToHack, commandSource)) return false
    const r = obj.getRelationship(objectToHack)
    if (r === Relationship.ENEMIES) {
      if (!objectToHack.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) return false
      if (objectToHack.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
      if (!objectToHack.isKindOf(KindOfType.KINDOF_CAPTURABLE) || objectToHack.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) return false
      if (objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) return false
      if (appearsToContainFriendlies(obj, objectToHack)) return false
      return true
    }
    return false
  }

  canDisableBuildingViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToHack === null) return false
    if (!obj.hasSpecialPower(SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING)) return false
    const spInterface = obj.findSpecialPowerModuleInterface(SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING)
    if (!spInterface || spInterface.getPercentReady() < 1) return false
    if (objectToHack.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToHack, commandSource)) return false
    const r = obj.getRelationship(objectToHack)
    if (r !== Relationship.ENEMIES) return false
    if (!objectToHack.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false
    if ((!objectToHack.isKindOf(KindOfType.KINDOF_CAPTURABLE) || objectToHack.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) &&
      !(objectToHack.isKindOf(KindOfType.KINDOF_FS_TECHNOLOGY) && !objectToHack.isKindOf(KindOfType.KINDOF_IMMUNE_TO_CAPTURE))) return false
    if (objectToHack.isKindOf(KindOfType.KINDOF_REBUILD_HOLE) || objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
    if (objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
      !objectToHack.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) return false
    if (appearsToContainFriendlies(obj, objectToHack)) return false
    return true
  }

  canBribeUnit(obj: Object | null, objectToBribe: Object | null, commandSource: CommandSourceType): boolean {
    return false
  }

  canCutBuildingPower(obj: Object | null, building: Object | null, commandSource: CommandSourceType): boolean {
    return false
  }

  canSnipeVehicle(obj: Object | null, objectToSnipe: Object | null, commandSource: CommandSourceType): boolean {
    if (obj === null || objectToSnipe === null) return false
    if (objectToSnipe.isEffectivelyDead()) return false
    if (isObjectShroudedForAction(obj, objectToSnipe, commandSource)) return false
    const r = obj.getRelationship(objectToSnipe)
    if (r === Relationship.ENEMIES) {
      if (!objectToSnipe.isKindOf(KindOfType.KINDOF_VEHICLE)) return false
      if (objectToSnipe.isKindOf(KindOfType.KINDOF_DRONE)) return false
      if (objectToSnipe.isAirborneTarget()) return false
      if (objectToSnipe.isDisabledByType(DisabledType.DISABLED_UNMANNED)) return false
      // Not in Electronic Arts' code: a disabled bike may have lost its rider, and ActiveBody::attemptDamage then took the first of an empty list. The reference repairs both.
      const contain = objectToSnipe.getContain()
      if (contain && contain.isRiderChangeContain() && contain.getContainedItemsList()!.length === 0) return false
      return true
    }
    return false
  }

  canDoSpecialPowerAtLocation(obj: Object | null, loc: Coord3D | null, commandSource: CommandSourceType, spTemplate: SpecialPowerTemplate | null, objectInWay: Object | null, commandOptions: number, checkSourceRequirements = true): boolean {
    if (checkSourceRequirements) {
      if (!obj!.hasSpecialPower(spTemplate!.getSpecialPowerType())) return false
    }
    const mod = obj!.getSpecialPowerModule(spTemplate)
    if (mod) {
      if (checkSourceRequirements) {
        if (mod.getPercentReady() < 1) return false
      }
      switch (spTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.INFA_SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_CRATE_DROP:
        case SpecialPowerType.SPECIAL_TANK_PARADROP: {
          if (G.TheTerrainLogic!.isUnderwater(loc!.x, loc!.y)) return false
        }
      }
      switch (spTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.AIRF_SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_TANK_PARADROP:
        case SpecialPowerType.INFA_SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.AIRF_SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SUPR_SPECIAL_CRUISE_MISSILE:
        case SpecialPowerType.SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.NUKE_SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.SPECIAL_EMP_PULSE:
        case SpecialPowerType.SPECIAL_CRATE_DROP:
        case SpecialPowerType.SPECIAL_NAPALM_STRIKE:
        case SpecialPowerType.SPECIAL_BLACK_MARKET_NUKE:
        case SpecialPowerType.SPECIAL_ANTHRAX_BOMB:
        case SpecialPowerType.SPECIAL_TERROR_CELL:
        case SpecialPowerType.SPECIAL_AMBUSH:
        case SpecialPowerType.SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.NUKE_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SUPW_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SPECIAL_SCUD_STORM:
        case SpecialPowerType.SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.AIRF_SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.EARLY_SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SLTH_SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SPECIAL_ARTILLERY_BARRAGE:
        case SpecialPowerType.SPECIAL_FRENZY:
        case SpecialPowerType.EARLY_SPECIAL_FRENZY:
        case SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON:
        case SpecialPowerType.SUPW_SPECIAL_PARTICLE_UPLINK_CANNON:
        case SpecialPowerType.LAZR_SPECIAL_PARTICLE_UPLINK_CANNON:
        case SpecialPowerType.SPECIAL_CLEANUP_AREA:
        case SpecialPowerType.SPECIAL_SNEAK_ATTACK:
        case SpecialPowerType.SPECIAL_BATTLESHIP_BOMBARDMENT:
          return G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(obj!.getControllingPlayer()!.getPlayerIndex(), loc) !== CellShroudStatus.CELLSHROUD_SHROUDED
        case SpecialPowerType.SPECIAL_SPY_SATELLITE:
        case SpecialPowerType.SPECIAL_RADAR_VAN_SCAN:
        case SpecialPowerType.SPECIAL_SPY_DRONE:
        case SpecialPowerType.SPECIAL_HELIX_NAPALM_BOMB:
          return isPointOnMap(loc!)
        case SpecialPowerType.SPECIAL_LAUNCH_BAIKONUR_ROCKET:
          return true
        case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
        case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
        case SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK:
        case SpecialPowerType.SPECIAL_BOOBY_TRAP:
        case SpecialPowerType.SPECIAL_CASH_HACK:
        case SpecialPowerType.SPECIAL_DEFECTOR:
        case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
        case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
        case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK:
        case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
        case SpecialPowerType.SPECIAL_DETONATE_DIRTY_NUKE:
        case SpecialPowerType.SPECIAL_DISGUISE_AS_VEHICLE:
        case SpecialPowerType.SPECIAL_REMOTE_CHARGES:
        case SpecialPowerType.SPECIAL_TIMED_CHARGES:
        case SpecialPowerType.SPECIAL_CASH_BOUNTY:
        case SpecialPowerType.SPECIAL_CHANGE_BATTLE_PLANS:
          return false
      }
    }
    return false
  }

  canDoSpecialPowerAtObject(obj: Object | null, target: Object | null, commandSource: CommandSourceType, spTemplate: SpecialPowerTemplate | null, commandOptions: number, checkSourceRequirements = true): boolean {
    if (checkSourceRequirements) {
      if (!obj!.hasSpecialPower(spTemplate!.getSpecialPowerType())) return false
    }
    if (target!.isEffectivelyDead()) return false
    const r = obj!.getRelationship(target)
    const mod = obj!.getSpecialPowerModule(spTemplate)
    if (mod) {
      if (checkSourceRequirements) {
        if (mod.getPercentReady() < 1) return false
      }
      if (isObjectShroudedForAction(obj, target, commandSource)) return false
      switch (spTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_CASH_BOUNTY:
          return false
        case SpecialPowerType.SPECIAL_BATTLESHIP_BOMBARDMENT:
          if (obj!.getRelationship(target) !== Relationship.ALLIES) return true
          return false
        case SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK:
          if (target!.isKindOf(KindOfType.KINDOF_STRUCTURE) || (target!.isKindOf(KindOfType.KINDOF_VEHICLE) && !target!.isKindOf(KindOfType.KINDOF_AIRCRAFT))) return true
          break
        case SpecialPowerType.SPECIAL_BOOBY_TRAP: {
          if (target!.isKindOf(KindOfType.KINDOF_STRUCTURE) && (r === Relationship.NEUTRAL || r === Relationship.ALLIES)) return true
          return false
        }
        case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
          if (target!.isKindOf(KindOfType.KINDOF_VEHICLE) && r === Relationship.ENEMIES) return true
          break
        case SpecialPowerType.SPECIAL_HACKER_DISABLE_BUILDING:
          if (target!.isKindOf(KindOfType.KINDOF_STRUCTURE) && r === Relationship.ENEMIES) {
            if (!target!.isKindOf(KindOfType.KINDOF_CAPTURABLE) || target!.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) return false
            return true
          }
          break
        case SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING:
        case SpecialPowerType.SPECIAL_BLACKLOTUS_CAPTURE_BUILDING:
          return this.canCaptureBuilding(obj, target, commandSource)
        case SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK:
          return this.canDisableVehicleViaHacking(obj, target, commandSource, false)
        case SpecialPowerType.SPECIAL_BLACKLOTUS_STEAL_CASH_HACK:
          return this.canStealCashViaHacking(obj, target, commandSource)
        case SpecialPowerType.SPECIAL_CASH_HACK:
          if (target!.isKindOf(KindOfType.KINDOF_STRUCTURE) && r === Relationship.ENEMIES) {
            if (!target!.isKindOf(KindOfType.KINDOF_CAPTURABLE) || target!.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) return false
            if (target!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false
            if (target!.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) return true
          }
          break
        case SpecialPowerType.SPECIAL_DISGUISE_AS_VEHICLE:
          if (target!.isKindOf(KindOfType.KINDOF_VEHICLE) && !target!.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !target!.isKindOf(KindOfType.KINDOF_BOAT) &&
            !target!.isKindOf(KindOfType.KINDOF_CLIFF_JUMPER)) {
            const rBehavior = target!.findUpdateModule(key_railroadBehavior.key()) as RailroadBehavior | null
            if (!rBehavior) return true
          }
          break
        case SpecialPowerType.SPECIAL_DEFECTOR:
          if (!target!.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
            if (r === Relationship.ENEMIES) return this.canMakeObjectDefector(obj, target, commandSource)
          }
          break
        case SpecialPowerType.SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.AIRF_SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_TANK_PARADROP:
        case SpecialPowerType.INFA_SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.AIRF_SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SUPR_SPECIAL_CRUISE_MISSILE:
        case SpecialPowerType.SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.NUKE_SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.SPECIAL_EMP_PULSE:
        case SpecialPowerType.SPECIAL_CRATE_DROP:
        case SpecialPowerType.SPECIAL_NAPALM_STRIKE:
        case SpecialPowerType.SPECIAL_TERROR_CELL:
        case SpecialPowerType.SPECIAL_AMBUSH:
        case SpecialPowerType.SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.NUKE_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SUPW_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SPECIAL_DETONATE_DIRTY_NUKE:
        case SpecialPowerType.SPECIAL_BLACK_MARKET_NUKE:
        case SpecialPowerType.SPECIAL_ANTHRAX_BOMB:
        case SpecialPowerType.SPECIAL_SPY_SATELLITE:
        case SpecialPowerType.SPECIAL_SPY_DRONE:
        case SpecialPowerType.SPECIAL_RADAR_VAN_SCAN:
        case SpecialPowerType.SPECIAL_SCUD_STORM:
        case SpecialPowerType.SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.AIRF_SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.SPECIAL_ARTILLERY_BARRAGE:
        case SpecialPowerType.SPECIAL_FRENZY:
        case SpecialPowerType.EARLY_SPECIAL_FRENZY:
        case SpecialPowerType.SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.EARLY_SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SLTH_SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON:
        case SpecialPowerType.SPECIAL_CHANGE_BATTLE_PLANS:
        case SpecialPowerType.SPECIAL_CLEANUP_AREA:
        case SpecialPowerType.SPECIAL_LAUNCH_BAIKONUR_ROCKET:
        case SpecialPowerType.SPECIAL_SNEAK_ATTACK:
          return false
        case SpecialPowerType.SPECIAL_REMOTE_CHARGES:
        case SpecialPowerType.SPECIAL_TIMED_CHARGES:
        case SpecialPowerType.SPECIAL_HELIX_NAPALM_BOMB: {
          if (target!.isEffectivelyDead() || target!.isKindOf(KindOfType.KINDOF_BRIDGE) || target!.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) return false
          if (target!.isKindOf(KindOfType.KINDOF_STRUCTURE) || target!.isKindOf(KindOfType.KINDOF_VEHICLE)) {
            let spUpdate = obj!.findSpecialAbilityUpdate(spTemplate!.getSpecialPowerType())
            if (spUpdate) {
              if (spUpdate.getSpecialObjectCount() < spUpdate.getSpecialObjectMax()) {
                if (spUpdate.findSpecialObjectWithProducerID(target)) return false
                if (spTemplate!.getSpecialPowerType() === SpecialPowerType.SPECIAL_REMOTE_CHARGES) {
                  spUpdate = obj!.findSpecialAbilityUpdate(SpecialPowerType.SPECIAL_TIMED_CHARGES)
                } else if (spTemplate!.getSpecialPowerType() === SpecialPowerType.SPECIAL_TIMED_CHARGES) {
                  spUpdate = obj!.findSpecialAbilityUpdate(SpecialPowerType.SPECIAL_REMOTE_CHARGES)
                }
                if (spUpdate && spUpdate.findSpecialObjectWithProducerID(target)) return false
                return true
              }
            }
          }
          break
        }
      }
    }
    return false
  }

  canDoSpecialPower(obj: Object | null, spTemplate: SpecialPowerTemplate | null, commandSource: CommandSourceType, commandOptions: number, checkSourceRequirements = true): boolean {
    if (checkSourceRequirements) {
      if (!obj!.hasSpecialPower(spTemplate!.getSpecialPowerType())) return false
    }
    const mod = obj!.getSpecialPowerModule(spTemplate)
    if (mod) {
      if (checkSourceRequirements) {
        if (mod.getPercentReady() < 1) return false
      }
      switch (spTemplate!.getSpecialPowerType()) {
        case SpecialPowerType.SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES:
        case SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK:
        case SpecialPowerType.SPECIAL_BOOBY_TRAP:
        case SpecialPowerType.SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.AIRF_SPECIAL_DAISY_CUTTER:
        case SpecialPowerType.SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_TANK_PARADROP:
        case SpecialPowerType.INFA_SPECIAL_PARADROP_AMERICA:
        case SpecialPowerType.SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_LEAFLET_DROP:
        case SpecialPowerType.EARLY_SPECIAL_CHINA_CARPET_BOMB:
        case SpecialPowerType.AIRF_SPECIAL_CARPET_BOMB:
        case SpecialPowerType.SUPR_SPECIAL_CRUISE_MISSILE:
        case SpecialPowerType.SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.NUKE_SPECIAL_CLUSTER_MINES:
        case SpecialPowerType.SPECIAL_NAPALM_STRIKE:
        case SpecialPowerType.SPECIAL_TERROR_CELL:
        case SpecialPowerType.SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.NUKE_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SUPW_SPECIAL_NEUTRON_MISSILE:
        case SpecialPowerType.SPECIAL_BLACK_MARKET_NUKE:
        case SpecialPowerType.SPECIAL_ANTHRAX_BOMB:
        case SpecialPowerType.SPECIAL_SPY_SATELLITE:
        case SpecialPowerType.SPECIAL_SPY_DRONE:
        case SpecialPowerType.SPECIAL_RADAR_VAN_SCAN:
        case SpecialPowerType.SPECIAL_TIMED_CHARGES:
        case SpecialPowerType.SPECIAL_SCUD_STORM:
        case SpecialPowerType.SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE:
        case SpecialPowerType.SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.AIRF_SPECIAL_SPECTRE_GUNSHIP:
        case SpecialPowerType.SPECIAL_ARTILLERY_BARRAGE:
        case SpecialPowerType.SPECIAL_FRENZY:
        case SpecialPowerType.EARLY_SPECIAL_FRENZY:
        case SpecialPowerType.SPECIAL_DISGUISE_AS_VEHICLE:
        case SpecialPowerType.SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.EARLY_SPECIAL_REPAIR_VEHICLES:
        case SpecialPowerType.SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SLTH_SPECIAL_GPS_SCRAMBLER:
        case SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON:
        case SpecialPowerType.SPECIAL_CASH_BOUNTY:
        case SpecialPowerType.SPECIAL_CLEANUP_AREA:
        case SpecialPowerType.SPECIAL_HELIX_NAPALM_BOMB:
        case SpecialPowerType.SPECIAL_SNEAK_ATTACK:
        case SpecialPowerType.SPECIAL_EMP_PULSE:
        case SpecialPowerType.SPECIAL_CASH_HACK:
          return false
        case SpecialPowerType.SPECIAL_REMOTE_CHARGES:
        case SpecialPowerType.SPECIAL_CIA_INTELLIGENCE:
        case SpecialPowerType.SPECIAL_COMMUNICATIONS_DOWNLOAD:
        case SpecialPowerType.SPECIAL_DETONATE_DIRTY_NUKE:
        case SpecialPowerType.SPECIAL_CHANGE_BATTLE_PLANS:
        case SpecialPowerType.SPECIAL_LAUNCH_BAIKONUR_ROCKET:
          return true
      }
    }
    return false
  }

  canFireWeaponAtLocation(obj: Object | null, loc: Coord3D | null, commandSource: CommandSourceType, slot: WeaponSlotType, objectInWay: Object | null): boolean {
    if (obj === null || loc === null) return false
    const weapon = obj.getWeaponInWeaponSlot(slot)
    if (!weapon) return false
    return true
  }

  canFireWeaponAtObject(obj: Object | null, target: Object | null, commandSource: CommandSourceType, slot: WeaponSlotType): boolean {
    if (obj === null || target === null) return false
    const weapon = obj.getWeaponInWeaponSlot(slot)
    if (!weapon) return false
    let sniper = false
    if (weapon.getDamageType() === DamageType.DAMAGE_KILLPILOT) {
      if (!this.canSnipeVehicle(obj, target, commandSource)) return false
      sniper = true
    }
    let result: CanAttackResult
    if (sniper) result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, target, commandSource, slot)
    else result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, target, commandSource)
    if (result === CanAttackResult.ATTACKRESULT_POSSIBLE ||
      result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) return weapon.estimateWeaponDamage(obj, target) !== 0
    return false
  }

  canFireWeapon(obj: Object | null, slot: WeaponSlotType, commandSource: CommandSourceType): boolean {
    if (obj === null) return false
    const weapon = obj.getWeaponInWeaponSlot(slot)
    if (!weapon) return false
    return true
  }

  canGarrison(obj: Object | null, target: Object | null, commandSource: CommandSourceType): boolean {
    if (!(obj && target)) return false
    if (!obj.isKindOf(KindOfType.KINDOF_INFANTRY) || obj.isKindOf(KindOfType.KINDOF_NO_GARRISON)) return false
    if (!target.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false
    const objCMI = obj.getContain()
    if (!objCMI) return false
    const cmi = target.getContain()
    if (cmi === null) return false
    if (!cmi.isGarrisonable()) return false
    if (obj.getControllingPlayer() === target.getControllingPlayer()) return cmi.isValidContainerFor(obj, true)
    if (obj.getControllingPlayer()!.getRelationship(target.getTeam()) === Relationship.NEUTRAL) return cmi.getContainCount() === 0 && cmi.isValidContainerFor(obj, true)
    return false
  }

  canPlayerGarrison(player: Player | null, target: Object | null, commandSource: CommandSourceType): boolean {
    if (!(player && target)) return false
    if (target.isEffectivelyDead()) return false
    if (!target.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false
    const cmi = target.getContain()
    if (cmi === null) return false
    if (!cmi.isGarrisonable()) return false
    if (player === target.getControllingPlayer()) return true
    if (player.getRelationship(target.getTeam()) === Relationship.NEUTRAL) return cmi.getContainCount() === 0
    return false
  }

  canOverrideSpecialPowerDestination(obj: Object | null, loc: Coord3D | null, spType: SpecialPowerType, commandSource: CommandSourceType): boolean {
    const spuInterface = obj!.findSpecialPowerWithOverridableDestinationActive(spType)
    if (spuInterface) return G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(obj!.getControllingPlayer()!.getPlayerIndex(), loc) !== CellShroudStatus.CELLSHROUD_SHROUDED
    return false
  }
}
