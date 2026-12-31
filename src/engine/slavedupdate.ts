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

// Translated to TypeScript and changed: SlavedUpdate.cpp and SlavedUpdate.h.

import {
  CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, DisabledType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValue, GameLogicRandomValueReal, INI, LOGICFRAMES_PER_SECOND, LocomotorSetType,
  MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PI, Relationship, RepairStates, SLAVED_UPDATE_RATE, Sin,
  type SlavedUpdateInterface, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponBonusConditionType, type Xfer, XferType, ref, refTo, sqr, toInt, RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('SlavedUpdate')

/** How many times the guarding range a slave may be away from its master, whatever it is doing */
const STRAY_MULTIPLIER = 2
/** Our moveTo commands and pathfinding can't handle people in the way, so quit trying when someone is on your spot */
const CLOSE_ENOUGH = 15
const CLOSE_ENOUGH_SQR = CLOSE_ENOUGH * CLOSE_ENOUGH

const UNSELECTABLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)

// Of update and what it calls. Only GameLogic calls it, and an order to move copies its position.
const pinnedPosition = new Coord3D()
const goalPosition = new Coord3D()
const vector = new Coord3D()
const bonePos = [new Coord3D()]

/** sqr( Int ), compared with a Real. */
const sqr_Int = (x: number): number => fround(Math.imul(x, x))

/** The C++ asks for an Int from 0 to 2*PI, so there are seven directions: 0 to 6 radians. */
const randomRadians = (): number => fround(GameLogicRandomValue(0, toInt(2 * PI)))

export class SlavedUpdateModuleData extends UpdateModuleData {
  // Example: Currently used by scout drones owned by rangers AND stinger soldiers owned by stinger sites.
  /** Distance from master I'm allowed when he's idle. If I go too far away, I'll come back. */
  m_guardMaxRange = 0
  /** Allowable wander distance from master while guarding master. */
  m_guardWanderRange = 0

  // Example: Below are only currently used by various drones owned by rangers/vehicles
  /** When master attacks a target, I'll go to the target -- how far am I allowed to go in this case. */
  m_attackRange = 0
  /** If I'm at the target point, how far can I wander from it. */
  m_attackWanderRange = 0
  /** If master is moving somewhere, I'll scout ahead -- how far am I allowed to go? */
  m_scoutRange = 0
  /** If I'm at the scout point, how far can I wander from it. */
  m_scoutWanderRange = 0
  /** How close I have to be to the master's target in order to grant master a range bonus. */
  m_distToTargetToGrantRangeBonus = 0

  // Example: Below are used by battle drones
  /** The C++'s constructor forgets this one, but new memory is 0 there. */
  m_repairRange = 0
  m_repairMinAltitude = 0
  m_repairMaxAltitude = 0

  /** How fast I can repair */
  m_repairRatePerSecond = 0
  /** When should I prioritize repairing my master. */
  m_repairWhenHealthBelowPercentage = 0
  m_minReadyFrames = 0
  m_maxReadyFrames = 0
  m_minWeldFrames = 0
  m_maxWeldFrames = 0
  m_weldingSysName = ''
  m_weldingFXBone = ''

  m_stayOnSameLayerAsMaster = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<SlavedUpdateModuleData>[] = [
  ['GuardMaxRange', INI.parseInt, null, 'm_guardMaxRange'],
  ['GuardWanderRange', INI.parseInt, null, 'm_guardWanderRange'],
  ['AttackRange', INI.parseInt, null, 'm_attackRange'],
  ['AttackWanderRange', INI.parseInt, null, 'm_attackWanderRange'],
  ['ScoutRange', INI.parseInt, null, 'm_scoutRange'],
  ['ScoutWanderRange', INI.parseInt, null, 'm_scoutWanderRange'],
  ['RepairRange', INI.parseInt, null, 'm_repairRange'],
  ['RepairMinAltitude', INI.parseReal, null, 'm_repairMinAltitude'],
  ['RepairMaxAltitude', INI.parseReal, null, 'm_repairMaxAltitude'],
  ['DistToTargetToGrantRangeBonus', INI.parseInt, null, 'm_distToTargetToGrantRangeBonus'],
  ['RepairRatePerSecond', INI.parseReal, null, 'm_repairRatePerSecond'],
  ['RepairWhenBelowHealth%', INI.parseInt, null, 'm_repairWhenHealthBelowPercentage'],
  ['RepairMinReadyTime', INI.parseDurationUnsignedInt, null, 'm_minReadyFrames'],
  ['RepairMaxReadyTime', INI.parseDurationUnsignedInt, null, 'm_maxReadyFrames'],
  ['RepairMinWeldTime', INI.parseDurationUnsignedInt, null, 'm_minWeldFrames'],
  ['RepairMaxWeldTime', INI.parseDurationUnsignedInt, null, 'm_maxWeldFrames'],
  ['RepairWeldingSys', INI.parseAsciiString, null, 'm_weldingSysName'],
  ['RepairWeldingFXBone', INI.parseAsciiString, null, 'm_weldingFXBone'],
  ['StayOnSameLayerAsMaster', INI.parseBool, null, 'm_stayOnSameLayerAsMaster'],
  [null, null, null, 0],
]

/** Slaved units remain close to their master: scout drones, battle drones, the soldiers of a stinger site. */
export class SlavedUpdate extends UpdateModule implements SlavedUpdateInterface {
  /** To whom we are enslaved */
  m_slaver: ObjectID = ObjectID.INVALID_ID
  /** Where we should go when not busy and still enslaved */
  m_guardPointOffset = new Coord3D()
  m_framesToWait = 0
  m_repairState: RepairStates = RepairStates.REPAIRSTATE_NONE
  m_repairing = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SlavedUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSlavedUpdateModuleData(): SlavedUpdateModuleData {
    return this.getModuleData() as SlavedUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SlavedUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SlavedUpdateModuleData.buildFieldParse)
    return data
  }

  override getSlavedUpdateInterface(): SlavedUpdateInterface | null { return this }

  getSlaverID(): ObjectID { return this.m_slaver }
  isSelfTasking(): boolean { return false }

  override onObjectCreated(): void {
    const data = this.getSlavedUpdateModuleData()

    if (data.m_repairRatePerSecond > 0) {
      // If this object can repair, pack it up at init.
      this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_PACKING)
    }
  }

  onEnslave(slaver: Object | null): void {
    this.startSlavedEffects(slaver)
  }

  onSlaverDie(_info: DamageInfo | null): void {
    this.stopSlavedEffects()
  }

  onSlaverDamage(info: DamageInfo | null): void {
    // Only slaves with a ProneUpdate will even care.
    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) ai.aiGoProne(info, CommandSourceType.CMD_FROM_AI)
  }

  override update(): UpdateSleepTime {
    if (this.m_framesToWait > 0) this.m_framesToWait--
    if (this.m_repairState === RepairStates.REPAIRSTATE_NONE) {
      if (this.m_framesToWait > 0) return UpdateSleepTime.UPDATE_SLEEP_NONE
      this.m_framesToWait = SLAVED_UPDATE_RATE
    }

    if (this.m_slaver === ObjectID.INVALID_ID) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const data = this.getSlavedUpdateModuleData()
    const me = this.getObject()
    if (!me) return UpdateSleepTime.UPDATE_SLEEP_NONE
    const myAI = me.getAIUpdateInterface()
    if (!myAI) return UpdateSleepTime.UPDATE_SLEEP_NONE
    const locomotor = myAI.getCurLocomotor()
    if (!locomotor) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)
    if (!master || master.isEffectivelyDead() || master.isDisabledByType(DisabledType.DISABLED_UNMANNED)) {
      this.stopSlavedEffects()

      // Let's disable the drone so it crashes instead of killing it!
      // Added special case code in physics falling to ensure death.
      me.setDisabled(DisabledType.DISABLED_UNMANNED)
      if (!RTS.GENERALS && me.getAI()) me.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)

      return UpdateSleepTime.UPDATE_SLEEP_NONE
    } else {
      const masterTeam = master.getTeam()!
      const myTeam = me.getTeam()
      if (masterTeam.getRelationship(myTeam) !== Relationship.ALLIES) {
        // slaver must have been hijacked or something.. we will join his team
        me.defect(masterTeam, 0)
      }
    }

    if (data.m_stayOnSameLayerAsMaster) me.setLayer(master.getLayer())

    // Clear the drone spotting bonus to the master. Up to the drone
    // to satisfy the conditions to set it again for the next update.
    master.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_DRONE_SPOTTING)

    // Get my master's AI. If he is attacking something, grant him a range bonus,
    // and I'll fly over the target.
    let target: Object | null = null
    const masterAI = master.getAIUpdateInterface()
    if (masterAI) target = masterAI.getCurrentVictim()

    // Calculate the health percentage of the master -- there are two places we care.
    // NOTE: Health percentage will always be 100 should the drone be incapable of
    // repairing.
    let healthPercentage = 100
    if (data.m_repairRatePerSecond > 0) {
      const body = master.getBodyModule()
      if (body) {
        const health = body.getHealth()
        const maxHealth = body.getMaxHealth()
        healthPercentage = toInt(fround(fround(health / maxHealth) * 100))
      }
    }

    // Determine whether or not we need to go back to the master to repair him
    if (healthPercentage <= data.m_repairWhenHealthBelowPercentage) {
      // 1ST PRIORITY: Go to the master's position to repair him because he needs it.
      this.doRepairLogic()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (data.m_attackRange) {
      // 2ND PRIORITY: Go to the master's current victim (as close as wander distance allows)
      if (target) {
        this.endRepair()
        this.doAttackLogic(target)
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    }

    if (data.m_scoutRange) {
      // 3RD PRIORITY: Hover above master's current move destination (as close as wander distance
      // allows).
      if (masterAI!.getPath()) {
        const masterDest = masterAI!.getPath()!.getLastNode()!.getPosition()!

        // Check to see if master is close to the goal position.
        const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(master, masterDest, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
        if (distSqr > fround(fround(data.m_guardMaxRange * 0.5) * fround(data.m_guardMaxRange * 0.5))) {
          // If the master's distance to destination is more than half of the guarding range of the slave,
          // then order the slave to scout it.
          this.endRepair()
          this.doScoutLogic(masterDest)
          return UpdateSleepTime.UPDATE_SLEEP_NONE
        }
      }
    }

    // NOTE: Health percentage will always be 100 should the drone be incapable of
    // repairing.
    if (healthPercentage < 100) {
      // 3RD PRIORITY: Go to the master's position to repair him (because we're idle)
      this.doRepairLogic()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // update our "pinned" location based on where our master is
    pinnedPosition.set(master.getPosition()!)
    pinnedPosition.x = fround(pinnedPosition.x + this.m_guardPointOffset.x)
    pinnedPosition.y = fround(pinnedPosition.y + this.m_guardPointOffset.y)
    this.m_guardPointOffset.z = G.TheTerrainLogic!.getGroundHeight(pinnedPosition.x, pinnedPosition.y)

    if (data.m_guardMaxRange) {
      // 3RD PRIORITY: Guard the master's area.
      if (
        myAI.isIdle()
        && G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(me, pinnedPosition, DistanceCalculationType.FROM_CENTER_3D) > CLOSE_ENOUGH_SQR
      ) {
        // I'm idle and too far away.
        this.endRepair()
        this.doGuardLogic(pinnedPosition)
      } else if (G.ThePartitionManager!.getDistanceSquared(me, master, DistanceCalculationType.FROM_CENTER_3D) > sqr(fround(STRAY_MULTIPLIER * data.m_guardMaxRange))) {
        // I'm too far away, no matter what I'm doing.
        this.endRepair()
        this.doGuardLogic(pinnedPosition)
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** We are ordered to attempt to get as close as possible to my master's target. */
  doAttackLogic(target: Object): void {
    const data = this.getSlavedUpdateModuleData()
    const me = this.getObject()!
    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)!
    const attackPosition = goalPosition

    // First, determine the attack position. If the target is too far away, then we'll
    // calculate the closest allowable position.
    const targetPos = target.getPosition()!
    const dist = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(me, targetPos, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    if (dist > sqr_Int(data.m_attackRange)) {
      // The distance is too far, so calculate the best allowable position.
      vector.set(targetPos)
      vector.sub(master.getPosition()!)
      vector.normalize()
      vector.scale(fround(data.m_attackRange))

      // Now that we have calculated the vector relative to me, add it to my position to get my goal.
      attackPosition.set(master.getPosition()!)
      attackPosition.add(vector)
    } else {
      // We are close enough, so use the target position -- easy!
      attackPosition.set(targetPos)
    }

    // Finally, if we have a wander distance, then randomly select a point within
    // the wander range radius of the pinned position, and we'll go there.
    if (data.m_attackWanderRange) {
      // Allow me to wander away from the pinnedPosition.
      const randomDirection = randomRadians()
      this.m_guardPointOffset.zero()
      this.m_guardPointOffset.x = fround(this.m_guardPointOffset.x + fround(data.m_attackWanderRange * Cos(randomDirection)))
      this.m_guardPointOffset.y = fround(this.m_guardPointOffset.y + fround(data.m_attackWanderRange * Sin(randomDirection)))

      // Offset our pinned position by our random offset.
      attackPosition.x = fround(attackPosition.x + this.m_guardPointOffset.x)
      attackPosition.y = fround(attackPosition.y + this.m_guardPointOffset.y)
      this.m_guardPointOffset.z = G.TheTerrainLogic!.getGroundHeight(attackPosition.x, attackPosition.y)
    }

    // Move to the updated position!
    const ai = me.getAIUpdateInterface()
    if (ai) ai.aiMoveToPosition(attackPosition, CommandSourceType.CMD_FROM_AI)

    if (dist < sqr_Int(data.m_distToTargetToGrantRangeBonus)) {
      // Finally, seeing we are close enough to the target, grant our
      // master extended weapon range!
      master.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_DRONE_SPOTTING)
    }
  }

  /** We are ordered to attempt to get as close as possible to my master's movement destination point. */
  doScoutLogic(mastersDestination: Coord3D): void {
    const data = this.getSlavedUpdateModuleData()
    const me = this.getObject()!
    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)!
    const scoutPosition = goalPosition

    // First, determine the scout position. If our master's destination is too far away, then we'll
    // calculate the closest allowable position.
    const dist = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(me, mastersDestination, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    if (dist > sqr_Int(data.m_scoutRange)) {
      // The distance is too far, so calculate the best allowable position.
      vector.set(mastersDestination)
      vector.sub(master.getPosition()!)
      vector.normalize()
      vector.scale(fround(data.m_scoutRange))

      // Now that we have calculated the vector relative to me, add it to my position to get my goal.
      scoutPosition.set(master.getPosition()!)
      scoutPosition.add(vector)
    } else {
      // We are close enough, so use the target position -- easy!
      scoutPosition.set(mastersDestination)
    }

    // Finally, if we have a wander distance, then randomly select a point within
    // the wander range radius of the pinned position, and we'll go there.
    if (data.m_scoutWanderRange) {
      // Allow me to wander away from the pinnedPosition.
      const randomDirection = randomRadians()
      this.m_guardPointOffset.zero()
      this.m_guardPointOffset.x = fround(this.m_guardPointOffset.x + fround(data.m_scoutWanderRange * Cos(randomDirection)))
      this.m_guardPointOffset.y = fround(this.m_guardPointOffset.y + fround(data.m_scoutWanderRange * Sin(randomDirection)))

      // Offset our pinned position by our random offset.
      scoutPosition.x = fround(scoutPosition.x + this.m_guardPointOffset.x)
      scoutPosition.y = fround(scoutPosition.y + this.m_guardPointOffset.y)
      this.m_guardPointOffset.z = G.TheTerrainLogic!.getGroundHeight(scoutPosition.x, scoutPosition.y)
    }

    // Move to the updated position!
    const ai = me.getAIUpdateInterface()
    if (ai) ai.aiMoveToPosition(scoutPosition, CommandSourceType.CMD_FROM_AI)
  }

  /** We are ordered to attempt to get as close as possible to my master's position. */
  doGuardLogic(pinnedPosition: Coord3D): void {
    const data = this.getSlavedUpdateModuleData()
    const me = this.getObject()!

    if (data.m_guardWanderRange) {
      // recalc where we want to be if we wander around
      const randomDirection = randomRadians()
      this.m_guardPointOffset.zero()
      this.m_guardPointOffset.x = fround(this.m_guardPointOffset.x + fround(data.m_guardMaxRange * Cos(randomDirection)))
      this.m_guardPointOffset.y = fround(this.m_guardPointOffset.y + fround(data.m_guardMaxRange * Sin(randomDirection)))

      pinnedPosition.x = fround(pinnedPosition.x + this.m_guardPointOffset.x)
      pinnedPosition.y = fround(pinnedPosition.y + this.m_guardPointOffset.y)
      this.m_guardPointOffset.z = G.TheTerrainLogic!.getGroundHeight(pinnedPosition.x, pinnedPosition.y)
    }
    const ai = me.getAIUpdateInterface()
    if (ai) ai.aiMoveToPosition(pinnedPosition, CommandSourceType.CMD_FROM_AI)
  }

  /** We are ordered to repair our master */
  doRepairLogic(): void {
    const me = this.getObject()!
    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)!
    const data = this.getSlavedUpdateModuleData()
    const ai = me.getAIUpdateInterface()
    if (!ai) return

    // There are two major things... either move closer or repair.
    const distSqr = G.ThePartitionManager!.getDistanceSquared(me, master, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    const closeEnough = distSqr < 12 * 12

    // We're going to do different things based on the repair state.
    if (closeEnough) {
      // Now drive the repairing states.
      switch (this.m_repairState) {
        case RepairStates.REPAIRSTATE_NONE:
          this.setRepairState(RepairStates.REPAIRSTATE_READY)
          break
        case RepairStates.REPAIRSTATE_READY:
        case RepairStates.REPAIRSTATE_EXTENDING:
          if (this.m_framesToWait === 0) this.setRepairState(RepairStates.REPAIRSTATE_WELDING)
          break
        case RepairStates.REPAIRSTATE_UNPACKING:
        case RepairStates.REPAIRSTATE_WELDING:
        case RepairStates.REPAIRSTATE_RETRACTING:
          if (this.m_framesToWait === 0) this.setRepairState(RepairStates.REPAIRSTATE_READY)
          break
      }
    } else {
      this.m_repairing = false

      const closeEnoughForZPrecision = distSqr < sqr(fround(master.getGeometryInfo().getBoundingSphereRadius() * 2))

      // We're too far away to repair, so get closer.
      const locomotor = ai.getCurLocomotor()
      if (locomotor) locomotor.setUsePreciseZPos(closeEnoughForZPrecision)
      const pos = goalPosition
      pos.set(master.getPosition()!)
      const altitude = GameLogicRandomValueReal(data.m_repairMinAltitude, data.m_repairMaxAltitude)
      pos.z = fround(pos.z + altitude)
      ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)

      // Also speed things up by retracting the repair arm (so viewers
      // will see it's intentions)
      if (this.m_framesToWait === 0) this.setRepairState(RepairStates.REPAIRSTATE_READY)
    }

    if (closeEnough && this.m_repairing) {
      // We're close enough to repair.
      const body = master.getBodyModule()
      if (body) {
        // Calculate the repair rate per frame.
        const repairAmount = fround(data.m_repairRatePerSecond / LOGICFRAMES_PER_SECOND)

        const healingInfo = new DamageInfo()
        healingInfo.in.m_amount = repairAmount
        healingInfo.in.m_damageType = DamageType.DAMAGE_HEALING
        healingInfo.in.m_deathType = DeathType.DEATH_NONE
        body.attemptHealing(healingInfo)
      }
    }
  }

  endRepair(): void {
    if (this.m_repairState !== RepairStates.REPAIRSTATE_NONE) {
      // Remove the state so we can start using the update timer again.
      this.m_repairState = RepairStates.REPAIRSTATE_NONE
      this.m_framesToWait = SLAVED_UPDATE_RATE
      this.m_repairing = false

      // Set the packing state and clear any other states (to force the arm to fully retract)
      this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_PACKING)
    }

    const ai = this.getObject()!.getAIUpdateInterface()
    if (ai) {
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
      const locomotor = ai.getCurLocomotor()
      if (locomotor) {
        locomotor.setUltraAccurate(false)
        locomotor.setUsePreciseZPos(false)
      }
    }
  }

  setRepairModelConditionStates(flag: ModelConditionFlagType): void {
    const obj = this.getObject()!
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_PACKING)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_UNPACKING)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_FIRING_B)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_FIRING_C)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_B)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_C)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RELOADING_B)
    obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_RELOADING_C)
    obj.setModelConditionState(flag)
  }

  setRepairState(repairState: RepairStates): void {
    const obj = this.getObject()!
    const draw = obj.getDrawable()
    const data = this.getSlavedUpdateModuleData()

    if (repairState === this.m_repairState) return

    switch (repairState) {
      case RepairStates.REPAIRSTATE_UNPACKING:
        this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_UNPACKING)
        this.m_framesToWait = 15
        break
      case RepairStates.REPAIRSTATE_PACKING:
        this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_PACKING)
        this.m_framesToWait = 15
        break
      case RepairStates.REPAIRSTATE_READY: {
        switch (this.m_repairState) {
          case RepairStates.REPAIRSTATE_NONE:
            // We're not in a repair state -- so assume we need to unpack
            this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_UNPACKING)
            this.m_repairState = RepairStates.REPAIRSTATE_UNPACKING
            this.m_framesToWait = 15
            break
          case RepairStates.REPAIRSTATE_WELDING:
            // We are welding so retract before going into ready state.
            this.m_repairState = RepairStates.REPAIRSTATE_RETRACTING
            this.m_framesToWait = 5
            this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_FIRING_C)
            this.moveToNewRepairSpot()
            break
          default:
            this.m_repairState = RepairStates.REPAIRSTATE_READY
            this.m_framesToWait = GameLogicRandomValue(data.m_minReadyFrames, data.m_maxReadyFrames)
            break
        }
        break
      }
      case RepairStates.REPAIRSTATE_WELDING: {
        if (this.m_repairState === RepairStates.REPAIRSTATE_READY) {
          this.m_repairState = RepairStates.REPAIRSTATE_EXTENDING
          this.m_framesToWait = 5
          this.setRepairModelConditionStates(ModelConditionFlagType.MODELCONDITION_FIRING_B)
          break
        } else {
          this.m_repairState = RepairStates.REPAIRSTATE_WELDING
          this.m_framesToWait = GameLogicRandomValue(data.m_minWeldFrames, data.m_maxWeldFrames)

          // Make sparks!
          if (data.m_weldingSysName !== '') {
            const tmp = G.TheParticleSystemManager!.findTemplate(data.m_weldingSysName)
            if (tmp) {
              const weldingSys = G.TheParticleSystemManager!.createParticleSystem(tmp)
              if (weldingSys) {
                const pos = bonePos[0]!
                // Get the bone position
                if (draw!.getPristineBonePositions(data.m_weldingFXBone, 0, bonePos, null, 1)) pos.add(obj.getPosition()!)
                else pos.set(obj.getPosition()!)

                weldingSys.setPosition(pos)
                const time = fround(Math.imul(this.m_framesToWait, LOGICFRAMES_PER_SECOND))
                weldingSys.setLifetimeRange(time, time)

                const soundToPlay = G.TheAudio!.getMiscAudio()!.m_repairSparks.clone()
                soundToPlay.setPosition(pos)
                G.TheAudio!.addAudioEvent(soundToPlay)
              }
            }
          }

          // Don't actually start healing until we fire our first sparks
          if (!this.m_repairing) this.m_repairing = true
          break
        }
      }
    }
  }

  moveToNewRepairSpot(): void {
    const data = this.getSlavedUpdateModuleData()
    const me = this.getObject()!
    const master = G.TheGameLogic!.findObjectByID(this.m_slaver)!

    // Finally, if we have a wander distance, then randomly select a point within
    // the wander range radius of the pinned position, and we'll go there.
    if (data.m_repairRange) {
      // Allow me to wander away from the pinnedPosition.
      // A fault of the C++: this leaves a place on the map where update wants an offset, so the first order to guard after a repair leads far away.
      const randomDirection = randomRadians()
      this.m_guardPointOffset.set(master.getPosition()!)
      this.m_guardPointOffset.x = fround(this.m_guardPointOffset.x + fround(data.m_repairRange * Cos(randomDirection)))
      this.m_guardPointOffset.y = fround(this.m_guardPointOffset.y + fround(data.m_repairRange * Sin(randomDirection)))
      this.m_guardPointOffset.z = G.TheTerrainLogic!.getGroundHeight(this.m_guardPointOffset.x, this.m_guardPointOffset.y)
      const altitude = GameLogicRandomValueReal(data.m_repairMinAltitude, data.m_repairMaxAltitude)
      this.m_guardPointOffset.z = fround(this.m_guardPointOffset.z + altitude)

      const ai = me.getAIUpdateInterface()
      if (ai) {
        ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_PANIC)
        ai.getCurLocomotor()!.setUltraAccurate(true)
        ai.aiMoveToPosition(this.m_guardPointOffset, CommandSourceType.CMD_FROM_AI)

        const locomotor = ai.getCurLocomotor()
        if (locomotor) locomotor.setUsePreciseZPos(true)
      }
    }
  }

  /** We have been marked as Slaved, so we can't be selected or move too far or other stuff */
  startSlavedEffects(slaver: Object | null): void {
    if (slaver === null) return

    this.m_slaver = slaver.getID()
    const data = this.getSlavedUpdateModuleData()

    // Decide where our pinned stray point is
    const randomDirection = randomRadians()
    this.m_guardPointOffset.zero()
    this.m_guardPointOffset.x = fround(this.m_guardPointOffset.x + fround(data.m_guardMaxRange * Cos(randomDirection)))
    this.m_guardPointOffset.y = fround(this.m_guardPointOffset.y + fround(data.m_guardMaxRange * Sin(randomDirection)))

    // mark selves as not selectable
    this.getObject()!.setStatus(UNSELECTABLE)

    if (slaver.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
      const myStealth = this.getObject()!.getStealth()
      if (myStealth) {
        // once stealth is granted to this drone (or such), let its own stealthupdate govern the allowedtostealth cases
        myStealth.receiveGrant(true)
      }
    }
  }

  /** We are no longer slaved. */
  stopSlavedEffects(): void {
    this.m_slaver = ObjectID.INVALID_ID
    this.m_guardPointOffset.zero()

    this.getObject()!.clearStatus(UNSELECTABLE)
    this.getObject()!.clearDisabled(DisabledType.DISABLED_HELD)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferObjectID(refTo(this, 'm_slaver'))
    xfer.xferCoord3D(this.m_guardPointOffset)
    xfer.xferInt(refTo(this, 'm_framesToWait'))
    xfer.xferUser_Ref(refTo(this, 'm_repairState'), XferType.Enum)
    xfer.xferBool(refTo(this, 'm_repairing'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
