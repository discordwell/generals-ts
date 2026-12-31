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

// Translated to TypeScript and changed: GameLogic/AIGuardRetaliate.h and GameLogic/AI/AIGuardRetaliate.cpp.

import {
  AI, AIAttackState, AIEnterState, AIInternalMoveToState, AIPickUpCrateState, AIStateType, AI_GUARD_RETALIATE_ATTACK_AGGRESSOR, AI_GUARD_RETALIATE_GET_CRATE,
  AI_GUARD_RETALIATE_IDLE, AI_GUARD_RETALIATE_INNER, AI_GUARD_RETALIATE_OUTER, AI_GUARD_RETALIATE_RETURN, AI_VISIONFACTOR_GUARDINNER, AI_VISIONFACTOR_MOOD,
  AI_VISIONFACTOR_OWNERTYPE, AbleToAttackType, AttackExitConditionsInterface, CanAttackResult, CommandSourceType, Coord3D, DamageType, DistanceCalculationType,
  EXIT_MACHINE_WITH_SUCCESS, G, GameLogicRandomValue, GuardRetaliateExitConditions_ExitConditionsEnum, type Object, ObjectID, type PartitionFilter,
  PartitionFilterPossibleToAttack, PartitionFilterPossibleToEnter, PartitionFilterPossibleToHijack, PartitionFilterRejectBuildings, PartitionFilterRelationship,
  PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, Relationship, STATE_SLEEP, State, StateConditionInfo, type StateExitType,
  StateMachine, StateReturnType, type Xfer, ref, refTo, sqr,
} from './all.ts'

const fround = Math.fround
const { ATTACK_ExitIfOutsideRadius, ATTACK_ExitIfExpiredDuration, ATTACK_ExitIfNoUnitFound } = GuardRetaliateExitConditions_ExitConditionsEnum
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType

function hasAttackedMeAndICanReturnFire(thisState: State): boolean {
  const obj = thisState.getMachineOwner()
  const bmi = obj ? obj.getBodyModule() : null

  if (!(obj && bmi)) return false

  if (bmi.getClearableLastAttacker() === ObjectID.INVALID_ID) return false

  // K. It appears we have a valid aggressor. Find it, and determine if we can attack it, etc.
  const target = G.TheGameLogic!.findObjectByID(bmi.getClearableLastAttacker())
  bmi.clearLastAttacker()

  // We use the clearable last attacker because we should continue attacking the guy. But if he
  // stops attacking us, then we want our timer to kick us off of him and make us go attack
  // other units instead.

  if (!target) return false

  if (obj.getRelationship(target) !== Relationship.ENEMIES) return false

  // This is a quick test on the target. It will be duplicated in getAbleToAttackSpecificObject,
  // but the payoff is worth the duplication.
  if (target.isEffectivelyDead()) return false

  if (!obj.isAbleToAttack()) return false

  const result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, target, CommandSourceType.CMD_FROM_AI)
  return result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING
}

const deltaAggressor = new Coord3D()
const myRange = new Coord3D()
const deltaAggr = new Coord3D()

export class GuardRetaliateExitConditions extends AttackExitConditionsInterface {
  /** GuardRetaliateExitConditions_ExitConditionsEnum */
  m_conditionsToConsider: number = 0
  /** Can be updated at any time by owner. */
  m_center: Coord3D = new Coord3D()
  /** Can be updated at any time by owner. */
  m_radiusSqr: number = 0
  /** Frame at which we give up (if using). */
  m_attackGiveUpFrame: number = 0

  /** This returns true if the conditions specified have been met, false otherwise. */
  override shouldExit(machine: StateMachine | null): boolean {
    const goalObject = machine!.getGoalObject()
    if (!goalObject) return (this.m_conditionsToConsider & ATTACK_ExitIfNoUnitFound) !== 0

    if (this.m_conditionsToConsider & ATTACK_ExitIfExpiredDuration) {
      if (G.TheGameLogic!.getFrame() >= this.m_attackGiveUpFrame) return true
    }

    if (this.m_conditionsToConsider & ATTACK_ExitIfOutsideRadius) {
      const objPos = goalObject.getPosition()!
      const myPos = machine!.getOwner()!.getPosition()!
      deltaAggressor.x = fround(objPos.x - this.m_center.x)
      deltaAggressor.y = fround(objPos.y - this.m_center.y)
      deltaAggressor.z = 0 // BGC - when we search for a target we don't account for Z, so why should we here?

      const guardRangeSqr = sqr(AIGuardRetaliateMachine.getStdGuardRange(machine!.getOwner()))
      myRange.x = fround(myPos.x - this.m_center.x)
      myRange.y = fround(myPos.y - this.m_center.y)
      myRange.z = 0

      // The aggressor is too far away now... give up retaliation.
      if (deltaAggressor.lengthSqr() > this.m_radiusSqr) return true
      // Never go beyond standard guard radius.
      if (myRange.lengthSqr() > guardRangeSqr) return true
    }

    return false
  }
}

export class AIGuardRetaliateMachine extends StateMachine {
  m_positionToGuard: Coord3D = new Coord3D()
  m_nemesisToAttack: ObjectID = ObjectID.INVALID_ID

  /** The implementation of this constructor defines the states used by this machine. */
  constructor(owner: Object | null) {
    super(owner, 'AIGuardRetaliateMachine')

    const attackAggressors = [new StateConditionInfo(hasAttackedMeAndICanReturnFire, AI_GUARD_RETALIATE_ATTACK_AGGRESSOR, null)]

    // order matters: first state is the default state.
    this.defineState(AI_GUARD_RETALIATE_ATTACK_AGGRESSOR, new AIGuardRetaliateAttackAggressorState(this), AI_GUARD_RETALIATE_RETURN, AI_GUARD_RETALIATE_RETURN)
    this.defineState(AI_GUARD_RETALIATE_RETURN, new AIGuardRetaliateReturnState(this), AI_GUARD_RETALIATE_IDLE, AI_GUARD_RETALIATE_INNER, attackAggressors)
    this.defineState(AI_GUARD_RETALIATE_IDLE, new AIGuardRetaliateIdleState(this), AI_GUARD_RETALIATE_INNER, EXIT_MACHINE_WITH_SUCCESS, attackAggressors)
    this.defineState(AI_GUARD_RETALIATE_INNER, new AIGuardRetaliateInnerState(this), AI_GUARD_RETALIATE_OUTER, AI_GUARD_RETALIATE_OUTER)
    this.defineState(AI_GUARD_RETALIATE_OUTER, new AIGuardRetaliateOuterState(this), AI_GUARD_RETALIATE_GET_CRATE, AI_GUARD_RETALIATE_GET_CRATE)
    this.defineState(AI_GUARD_RETALIATE_GET_CRATE, new AIGuardRetaliatePickUpCrateState(this), AI_GUARD_RETALIATE_RETURN, AI_GUARD_RETALIATE_RETURN)
  }

  isIdle(): boolean { return this.getCurrentStateID() === AIStateType.AI_IDLE }

  getPositionToGuard(): Coord3D { return this.m_positionToGuard }
  setTargetPositionToGuard(pos: Coord3D | null): void { this.m_positionToGuard.set(pos!) }

  setNemesisID(id: ObjectID): void { this.m_nemesisToAttack = id }
  getNemesisID(): ObjectID { return this.m_nemesisToAttack }

  static getStdGuardRange(obj: Object | null): number {
    return AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD | AI_VISIONFACTOR_GUARDINNER)
  }

  lookForInnerTarget(): boolean {
    const owner = this.getOwner()!
    if (!owner.isAbleToAttack()) return false // my, that was easy

    // Check if team auto targets same victim.
    if (owner.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
      const teamVictim = owner.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        this.setNemesisID(teamVictim.getID())
        return true // Transitions to AIGuardRetaliateInnerState.
      }
    }

    const filters: PartitionFilter[] = []

    // Enter Guard state
    if (owner.getTemplate()!.isEnterGuard()) {
      filters.push(new PartitionFilterPossibleToEnter(owner, CommandSourceType.CMD_FROM_AI))

      // Hijack Guard state
      if (owner.getTemplate()!.isHijackGuard()) {
        filters.push(new PartitionFilterRelationship(owner, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES))
        filters.push(new PartitionFilterPossibleToHijack(owner, CommandSourceType.CMD_FROM_AI))
      } else {
        filters.push(new PartitionFilterRelationship(owner, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_NEUTRAL))
      }
    }
    // Attack Guard state
    else {
      filters.push(new PartitionFilterRelationship(owner, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES))
      filters.push(new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, owner, CommandSourceType.CMD_FROM_AI))
      filters.push(new PartitionFilterRejectBuildings(owner)) // Different than guard... we won't allow acquiring of structures (unless base defenses)
    }

    filters.push(new PartitionFilterSameMapStatus(owner))

    const visionRange = AIGuardRetaliateMachine.getStdGuardRange(owner)

    const pos = this.getPositionToGuard()
    const target = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
      pos, visionRange, DistanceCalculationType.FROM_CENTER_2D, filters)
    if (target) {
      this.setNemesisID(target.getID())
      return true // Transitions to AIGuardRetaliateInnerState.
    } else {
      return false
    }
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) super.xfer(xfer) // Forgot this in initial implementation.  jba.

    xfer.xferObjectID(refTo(this, 'm_nemesisToAttack'))
    xfer.xferCoord3D(this.m_positionToGuard)
  }

  override loadPostProcess(): void {}
}

/** Attack anything within this area till death. */
export class AIGuardRetaliateInnerState extends State {
  m_exitConditions: GuardRetaliateExitConditions = new GuardRetaliateExitConditions()
  m_attackState: AIAttackState | null = null
  m_enterState: AIEnterState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateInner') }

  /** From the reference: Electronic Arts' destructor leaves the two states behind. */
  override destroy(): void {
    this.m_attackState?.destroy()
    this.m_enterState?.destroy()
    super.destroy()
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)
  }

  override loadPostProcess(): void {
    this.onEnter()
  }

  override onEnter(): StateReturnType {
    // See if we try to enter the target
    if (this.getMachineOwner()!.getTemplate()!.isEnterGuard()) {
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis === null) return STATE_SUCCESS
      this.m_enterState = new AIEnterState(this.getMachine())

      this.m_enterState.getMachine()!.setGoalObject(nemesis)

      const returnVal = this.m_enterState.onEnter()
      if (returnVal === STATE_CONTINUE) return STATE_CONTINUE
    }
    // Or try to destroy the target
    else {
      const pos = this.getGuardMachine().getPositionToGuard()
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis === null) return STATE_SUCCESS
      this.m_exitConditions.m_center.set(pos)
      this.m_exitConditions.m_radiusSqr = sqr(fround(1.5 * AIGuardRetaliateMachine.getStdGuardRange(this.getMachineOwner())))
      this.m_exitConditions.m_conditionsToConsider = ATTACK_ExitIfOutsideRadius | ATTACK_ExitIfNoUnitFound

      this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)

      this.m_attackState.getMachine()!.setGoalObject(nemesis)

      const returnVal = this.m_attackState.onEnter()
      if (returnVal === STATE_CONTINUE) return STATE_CONTINUE
    }

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    if (this.m_attackState) {
      return this.m_attackState.update()
    } else if (this.m_enterState) {
      return this.m_enterState.update()
    }

    return STATE_SUCCESS
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    if (this.m_attackState) {
      this.m_attackState.onExit(status)
      this.m_attackState.destroy()
      this.m_attackState = null
    } else if (this.m_enterState) {
      this.m_enterState.onExit(status)
      this.m_enterState.destroy()
      this.m_enterState = null
    }

    if (obj.getTeam()) obj.getTeam()!.setTeamTargetObject(null) // clear the target.
  }

  getGuardMachine(): AIGuardRetaliateMachine { return this.getMachine() as AIGuardRetaliateMachine }
}

/** Wait till something shows up to attack. */
export class AIGuardRetaliateIdleState extends State {
  m_nextEnemyScanTime: number = 0
  /** Where the object we are guarding was last. */
  m_guardeePos: Coord3D = new Coord3D()

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateIdleState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_nextEnemyScanTime'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    // first time thru, use a random amount so that everyone doesn't scan on the same frame,
    // to avoid "spikes".
    const now = G.TheGameLogic!.getFrame()
    this.m_nextEnemyScanTime = (now + GameLogicRandomValue(0, G.TheAI!.getAiData()!.m_guardEnemyScanRate)) >>> 0

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    if (now < this.m_nextEnemyScanTime) return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)

    this.m_nextEnemyScanTime = (now + G.TheAI!.getAiData()!.m_guardEnemyScanRate) >>> 0

    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()!
    // Check to see if we have created a crate we need to pick up.
    if (ai.getCrateID() !== ObjectID.INVALID_ID) {
      this.getMachine()!.setState(AI_GUARD_RETALIATE_GET_CRATE)
      return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)
    }

    // if anyone is in the inner area, return success.
    if (this.getGuardMachine().lookForInnerTarget()) {
      return STATE_SUCCESS // Transitions to AIGuardRetaliateInnerState.
    } else {
      return STATE_FAILURE
    }
  }

  override onExit(status: StateExitType): void {}

  getGuardMachine(): AIGuardRetaliateMachine { return this.getMachine() as AIGuardRetaliateMachine }
}

/** Attack anything within this area that has been aggressive, until the timer expires. */
export class AIGuardRetaliateOuterState extends State {
  m_exitConditions: GuardRetaliateExitConditions = new GuardRetaliateExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateOuter') }

  /** From the reference, as in AIGuardRetaliateInnerState. */
  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)
  }

  /** Does nothing in the C++ either: a stray `AIGuardRetaliateOuterState` in front of `onEnter();` makes that the declaration of a function. */
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const pos = this.getGuardMachine().getPositionToGuard()

    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS
    const obj = this.getMachineOwner()

    const range = AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD)

    this.m_exitConditions.m_center.set(pos)
    this.m_exitConditions.m_radiusSqr = sqr(fround(fround(0.67) * fround(range + AIGuardRetaliateMachine.getStdGuardRange(this.getMachineOwner()))))
    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
    this.m_exitConditions.m_conditionsToConsider = ATTACK_ExitIfExpiredDuration | ATTACK_ExitIfOutsideRadius | ATTACK_ExitIfNoUnitFound

    this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)
    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    if (this.m_attackState === null) return STATE_SUCCESS

    const goalObj = this.m_attackState.getMachineGoalObject()
    if (goalObj) {
      deltaAggr.x = fround(this.m_exitConditions.m_center.x - goalObj.getPosition()!.x)
      deltaAggr.y = fround(this.m_exitConditions.m_center.y - goalObj.getPosition()!.y)
      deltaAggr.z = fround(this.m_exitConditions.m_center.z - goalObj.getPosition()!.z)
      const visionSqr = sqr(AIGuardRetaliateMachine.getStdGuardRange(this.getMachineOwner()))
      if (deltaAggr.lengthSqr() <= visionSqr) {
        // reset the counter
        this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
      }
    }

    return this.m_attackState.update()
  }

  override onExit(status: StateExitType): void {
    if (this.m_attackState) {
      this.m_attackState.onExit(status)
      this.m_attackState.destroy()
      this.m_attackState = null
    }
  }

  getGuardMachine(): AIGuardRetaliateMachine { return this.getMachine() as AIGuardRetaliateMachine }
}

/** Restore to a position within the inner circle. */
export class AIGuardRetaliateReturnState extends AIInternalMoveToState {
  m_nextReturnScanTime: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateReturn') }

  getGuardMachine(): AIGuardRetaliateMachine { return this.getMachine() as AIGuardRetaliateMachine }

  override crc(xfer: Xfer): void {}

  /** The C++ does not call the base either. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_nextReturnScanTime'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    this.m_nextReturnScanTime = (now + GameLogicRandomValue(0, G.TheAI!.getAiData()!.m_guardEnemyReturnScanRate)) >>> 0

    // no, no, no, don't look for a target in onEnter, unless you like really slow maps. (srj)

    this.m_goalPosition.set(this.getGuardMachine().getPositionToGuard())

    const ai = this.getMachineOwner()!.getAIUpdateInterface()
    if (ai && ai.isDoingGroundMovement()) {
      G.TheAI!.pathfinder()!.adjustDestination(this.getMachineOwner(), ai.getLocomotorSet(), this.m_goalPosition)
    }
    this.setAdjustsDestination(true)
    return super.onEnter()
  }

  override update(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextReturnScanTime) {
      this.m_nextReturnScanTime = (now + G.TheAI!.getAiData()!.m_guardEnemyReturnScanRate) >>> 0
      if (this.getGuardMachine().lookForInnerTarget()) return STATE_FAILURE // early termination because we found a target.
    }

    // Just let the return movement finish.
    return super.update()
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)
  }
}

/** Pick up a crate from an enemy we killed. */
export class AIGuardRetaliatePickUpCrateState extends AIPickUpCrateState {
  constructor(machine: StateMachine | null) { super(machine) }

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()!

    // Check to see if we have created a crate we need to pick up.
    const crate = ai.checkForCrateToPickup()
    if (crate) {
      this.getMachine()!.setGoalObject(crate)
      return super.onEnter()
    }

    return STATE_SUCCESS // no crate, so we're done.
  }

  override update(): StateReturnType {
    return super.update()
  }

  /** The C++ does not call the base either. */
  override onExit(status: StateExitType): void {}
}

/** Attack something that attacked me (that I can attack). */
export class AIGuardRetaliateAttackAggressorState extends State {
  m_exitConditions: GuardRetaliateExitConditions = new GuardRetaliateExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardRetaliateAttackAggressorState') }

  /** From the reference, as in AIGuardRetaliateInnerState. */
  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    let nemID: ObjectID = ObjectID.INVALID_ID

    // Get the specified nemesis. If he doesn't exist... look at the object that damaged
    // us last.
    let nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())

    const body = obj.getBodyModule()
    if (!nemesis && body && body.getLastDamageInfo()!.in.m_sourceID && body.getLastDamageInfo()!.in.m_damageType !== DamageType.DAMAGE_HEALING) {
      nemID = obj.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID
      nemesis = G.TheGameLogic!.findObjectByID(nemID)
      if (nemesis && obj.getRelationship(nemesis) === Relationship.ENEMIES) {
        this.getGuardMachine().setNemesisID(nemID)
      }
    }

    if (!nemesis) return STATE_SUCCESS

    const pos = this.getGuardMachine().getPositionToGuard()

    const range = AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD)

    this.m_exitConditions.m_center.set(pos)
    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
    this.m_exitConditions.m_radiusSqr = sqr(fround(range + AIGuardRetaliateMachine.getStdGuardRange(obj)))
    this.m_exitConditions.m_conditionsToConsider = ATTACK_ExitIfExpiredDuration | ATTACK_ExitIfOutsideRadius | ATTACK_ExitIfNoUnitFound

    this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)
    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    if (this.m_attackState === null) return STATE_SUCCESS

    return this.m_attackState.update()
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    if (this.m_attackState) {
      this.m_attackState.onExit(status)
      this.m_attackState.destroy()
      this.m_attackState = null
    }

    if (obj.getTeam()) obj.getTeam()!.setTeamTargetObject(null) // clear the target.
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)
  }

  override loadPostProcess(): void {
    this.onEnter()
  }

  getGuardMachine(): AIGuardRetaliateMachine { return this.getMachine() as AIGuardRetaliateMachine }
}
