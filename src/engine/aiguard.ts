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

// Translated to TypeScript and changed: GameLogic/AIGuard.h and GameLogic/AI/AIGuard.cpp.

import {
  AI, AIAttackState, AIEnterState, AIInternalMoveToState, AI_GUARD_ATTACK_AGGRESSOR, AI_GUARD_GET_CRATE, AI_GUARD_IDLE, AI_GUARD_INNER, AI_GUARD_OUTER,
  AI_GUARD_RETURN, AI_VISIONFACTOR_GUARDINNER, AI_VISIONFACTOR_MOOD, AI_VISIONFACTOR_OWNERTYPE, AbleToAttackType, AttackExitConditionsInterface, CanAttackResult, CommandSourceType,
  Coord3D, DistanceCalculationType, ExitConditions_ExitConditionsEnum, G, GameLogicRandomValue, GuardMode, type Object, ObjectID, PATHFIND_CELL_SIZE_F, type PartitionFilter,
  PartitionFilterIsFlying, PartitionFilterPolygonTrigger, PartitionFilterPossibleToAttack, PartitionFilterPossibleToEnter, PartitionFilterPossibleToHijack,
  PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, type PolygonTrigger, Relationship, STATE_SLEEP, State,
  StateConditionInfo, type StateExitType, StateMachine, StateReturnType, type Xfer, XferMode, ref, refTo, sqr, RTS, Pro, PartitionFilterRejectByObjectStatus, MAKE_OBJECT_STATUS_MASK, ObjectStatusTypes, OBJECT_STATUS_MASK_NONE, KindOfType, AIPickUpCrateState,
} from './all.ts'

const fround = Math.fround
const { ATTACK_ExitIfOutsideRadius, ATTACK_ExitIfExpiredDuration, ATTACK_ExitIfNoUnitFound } = ExitConditions_ExitConditionsEnum
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType

function hasAttackedMeAndICanReturnFire(thisState: State, userData: unknown): boolean {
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

const attackAggressors = [new StateConditionInfo(hasAttackedMeAndICanReturnFire, AI_GUARD_ATTACK_AGGRESSOR, null)]

const deltaAggressor = new Coord3D()
const deltaAggr = new Coord3D()

export class ExitConditions extends AttackExitConditionsInterface {
  /** ExitConditions_ExitConditionsEnum */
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
      deltaAggressor.x = fround(objPos.x - this.m_center.x)
      deltaAggressor.y = fround(objPos.y - this.m_center.y)
      deltaAggressor.z = 0 // when we search for a target we don't account for Z, so why should we here?

      if (deltaAggressor.lengthSqr() > this.m_radiusSqr) return true
    }

    return false
  }
}

export class AIGuardMachine extends StateMachine {
  m_targetToGuard: ObjectID = ObjectID.INVALID_ID
  m_areaToGuard: PolygonTrigger | null = null
  m_positionToGuard: Coord3D = new Coord3D()
  m_nemesisToAttack: ObjectID = ObjectID.INVALID_ID
  m_guardMode: GuardMode = GuardMode.GUARDMODE_NORMAL

  /** The implementation of this constructor defines the states used by this machine. */
  constructor(owner: Object | null) {
    super(owner, 'AIGuardMachine')

    // order matters: first state is the default state.
    // srj sez: I made "return" the start state, so that if ordered to guard a position
    // that isn't the unit's current position, it moves to that position first.
    // Kris: Except that guard return is more like an attack move, and will acquire targets while moving there.
    // This breaks deployAI units because they have to completely unpack before realizing that there is a target in range.
    // So I'm making AI_GUARD_INNER the first state.
    // The state that is defined first is the one to begin with: in Generals AI_GUARD_RETURN.
    if (!RTS.GENERALS) this.defineState(AI_GUARD_INNER, new AIGuardInnerState(this), AI_GUARD_OUTER, AI_GUARD_OUTER, attackAggressors)
    this.defineState(AI_GUARD_RETURN, new AIGuardReturnState(this), AI_GUARD_IDLE, AI_GUARD_INNER, attackAggressors)
    this.defineState(AI_GUARD_IDLE, new AIGuardIdleState(this), AI_GUARD_INNER, AI_GUARD_RETURN, attackAggressors)
    if (RTS.GENERALS) this.defineState(AI_GUARD_INNER, new AIGuardInnerState(this), AI_GUARD_OUTER, AI_GUARD_OUTER)
    this.defineState(AI_GUARD_OUTER, new AIGuardOuterState(this), AI_GUARD_GET_CRATE, AI_GUARD_GET_CRATE)
    this.defineState(AI_GUARD_GET_CRATE, new AIGuardPickUpCrateState(this), AI_GUARD_RETURN, AI_GUARD_RETURN)
    const afterwards = RTS.GENERALS ? AI_GUARD_RETURN : AI_GUARD_INNER
    this.defineState(AI_GUARD_ATTACK_AGGRESSOR, new AIGuardAttackAggressorState(this), afterwards, afterwards)
  }

  findTargetToGuardByID(): Object | null { return G.TheGameLogic!.findObjectByID(this.m_targetToGuard) }
  setTargetToGuard(object: Object | null): void { this.m_targetToGuard = object ? object.getID() : ObjectID.INVALID_ID }

  getPositionToGuard(): Coord3D { return this.m_positionToGuard }
  setTargetPositionToGuard(pos: Coord3D | null): void { this.m_positionToGuard.set(pos!) }

  getAreaToGuard(): PolygonTrigger | null { return this.m_areaToGuard }
  setAreaToGuard(area: PolygonTrigger | null): void { this.m_areaToGuard = area }

  setNemesisID(id: ObjectID): void { this.m_nemesisToAttack = id }
  getNemesisID(): ObjectID { return this.m_nemesisToAttack }

  getGuardMode(): GuardMode { return this.m_guardMode }
  setGuardMode(guardMode: GuardMode): void { this.m_guardMode = guardMode }

  static getStdGuardRange(obj: Object | null): number {
    const visionRange = AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD | AI_VISIONFACTOR_GUARDINNER)

    return visionRange
  }

  lookForInnerTarget(): boolean {
    const owner = this.getOwner()!
    if (!owner.isAbleToAttack()) return false // my, that was easy

    // Check if team auto targets same victim.
    if (owner.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
      const teamVictim = owner.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        this.setNemesisID(teamVictim.getID())
        return true // Transitions to AIGuardInnerState.
      }
    }

    const targetToGuard = this.findTargetToGuardByID()
    const pos = (targetToGuard ? targetToGuard.getPosition()! : this.getPositionToGuard()).clone()

    const area = this.getAreaToGuard()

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
    }

    filters.push(new PartitionFilterSameMapStatus(owner))

    let visionRange = AIGuardMachine.getStdGuardRange(owner)

    if (area) {
      const checkFrame = (G.TheGameLogic!.getFrameObjectsChangedTriggerAreas() + G.TheAI!.getAiData()!.m_guardEnemyScanRate) >>> 0
      if (G.TheGameLogic!.getFrame() > checkFrame) return false
      filters.push(new PartitionFilterPolygonTrigger(area))
      visionRange = area.getRadius()
      area.getCenterPoint(pos)
    }

    if (this.getGuardMode() === GuardMode.GUARDMODE_GUARD_FLYING_UNITS_ONLY) {
      // only consider flying targets
      filters.push(new PartitionFilterIsFlying())
    }

    const find = (...more: PartitionFilter[]): Object | null => G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
      pos, visionRange, DistanceCalculationType.FROM_CENTER_2D, [...filters, ...more])
    // Repaired: a building that is begun draws the fire of all who guard the place, and what an aircraft carries is gone with it. Now it comes last, and for aircraft not at all.
    let target = Pro.repairs ? find(new PartitionFilterRejectByObjectStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION), OBJECT_STATUS_MASK_NONE)) : null
    if (!target && !(Pro.repairs && owner.isKindOf(KindOfType.KINDOF_AIRCRAFT))) target = find()
    if (target) {
      this.setNemesisID(target.getID())
      return true // Transitions to AIGuardInnerState.
    } else {
      return false
    }
  }

  override crc(xfer: Xfer): void {}

  /** m_guardMode is not saved, also in the C++: after loading it is GUARDMODE_NORMAL. */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) super.xfer(xfer) // Forgot this in initial implementation.  jba.

    xfer.xferObjectID(refTo(this, 'm_targetToGuard'))
    xfer.xferObjectID(refTo(this, 'm_nemesisToAttack'))
    xfer.xferCoord3D(this.m_positionToGuard)

    const triggerName = ref('')
    if (this.m_areaToGuard) triggerName.value = this.m_areaToGuard.getTriggerName()
    xfer.xferAsciiString(triggerName)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      if (triggerName.value !== '') this.m_areaToGuard = G.TheTerrainLogic!.getTriggerAreaByName(triggerName.value)
    }
  }

  override loadPostProcess(): void {}
}

/** Attack anything within this area till death. */
export class AIGuardInnerState extends State {
  m_exitConditions: ExitConditions = new ExitConditions()
  m_attackState: AIAttackState | null = null
  m_enterState: AIEnterState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardInner') }
  override destroy(): void {
    this.m_attackState?.destroy()
    this.m_enterState?.destroy()
    super.destroy()
  }

  override isAttack(): boolean { return this.m_attackState ? this.m_attackState.isAttack() : false }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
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
      const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
      const pos = targetToGuard ? targetToGuard.getPosition()! : this.getGuardMachine().getPositionToGuard()
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis === null) return STATE_SUCCESS
      this.m_exitConditions.m_center.set(pos)
      this.m_exitConditions.m_radiusSqr = sqr(AIGuardMachine.getStdGuardRange(this.getMachineOwner()))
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
      // if the position has moved (IE we're guarding an object), move with it.
      const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
      if (targetToGuard) this.m_exitConditions.m_center.set(targetToGuard.getPosition()!)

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

  getGuardMachine(): AIGuardMachine { return this.getMachine() as AIGuardMachine }
}

/** Wait till something shows up to attack. */
export class AIGuardIdleState extends State {
  m_nextEnemyScanTime: number = 0
  /** Where the object we are guarding was last. */
  m_guardeePos: Coord3D = new Coord3D()

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardIdleState') }

  override isAttack(): boolean { return false }
  override isGuardIdle(): boolean { return true }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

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
      this.getMachine()!.setState(AI_GUARD_GET_CRATE)
      return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)
    }

    // if anyone is in the inner area, return success.
    if (this.getGuardMachine().lookForInnerTarget()) return STATE_SUCCESS // Transitions to AIGuardInnerState.

    // See if the object we are guarding moved.
    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    if (targetToGuard) {
      const pos = targetToGuard.getPosition()!
      let delta = fround(this.m_guardeePos.x - pos.x)
      if (fround(delta * delta) > 4 * PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) {
        this.m_guardeePos.set(pos)
        return STATE_FAILURE // goes to AIGuardReturnState.
      }
      delta = fround(this.m_guardeePos.y - pos.y)
      if (fround(delta * delta) > 4 * PATHFIND_CELL_SIZE_F * PATHFIND_CELL_SIZE_F) {
        this.m_guardeePos.set(pos)
        return STATE_FAILURE // goes to AIGuardReturnState.
      }
    }
    return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)
  }

  override onExit(status: StateExitType): void {}

  getGuardMachine(): AIGuardMachine { return this.getMachine() as AIGuardMachine }
}

/** Attack anything within this area that has been aggressive, until the timer expires. */
export class AIGuardOuterState extends State {
  m_exitConditions: ExitConditions = new ExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardOuter') }
  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override isAttack(): boolean { return this.m_attackState ? this.m_attackState.isAttack() : false }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }
  /** A fault of the C++: a stray `AIGuardOuterState` in front of `onEnter();` makes it the declaration of a function, so that nothing is called. A loaded game gives up the pursuit. */
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    // "patrol" mode does not follow targets outside the guard area.
    if (this.getGuardMachine().getGuardMode() === GuardMode.GUARDMODE_GUARD_WITHOUT_PURSUIT) return STATE_SUCCESS

    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    const pos = (targetToGuard ? targetToGuard.getPosition()! : this.getGuardMachine().getPositionToGuard()).clone()

    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS
    const obj = this.getMachineOwner()

    let range = AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD)

    const area = this.getGuardMachine().getAreaToGuard()
    if (area) {
      if (range < area.getRadius()) range = area.getRadius()
      area.getCenterPoint(pos)
    }
    this.m_exitConditions.m_center.set(pos)
    this.m_exitConditions.m_radiusSqr = sqr(range)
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

    // if the position has moved (IE we're guarding an object), move with it.
    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    if (targetToGuard) this.m_exitConditions.m_center.set(targetToGuard.getPosition()!)

    const goalObj = this.m_attackState.getMachineGoalObject()
    if (goalObj) {
      deltaAggr.x = fround(this.m_exitConditions.m_center.x - goalObj.getPosition()!.x)
      deltaAggr.y = fround(this.m_exitConditions.m_center.y - goalObj.getPosition()!.y)
      deltaAggr.z = fround(this.m_exitConditions.m_center.z - goalObj.getPosition()!.z)
      const visionSqr = sqr(AIGuardMachine.getStdGuardRange(this.getMachineOwner()))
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

  getGuardMachine(): AIGuardMachine { return this.getMachine() as AIGuardMachine }
}

/** Restore to a position within the inner circle. */
export class AIGuardReturnState extends AIInternalMoveToState {
  m_nextReturnScanTime: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardReturn') }

  getGuardMachine(): AIGuardMachine { return this.getMachine() as AIGuardMachine }

  override isAttack(): boolean { return false }

  override crc(xfer: Xfer): void {}
  /** The C++ does not call the base either. */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_nextReturnScanTime'))
  }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    this.m_nextReturnScanTime = (now + GameLogicRandomValue(0, G.TheAI!.getAiData()!.m_guardEnemyReturnScanRate)) >>> 0

    // no, no, no, don't look for a target in onEnter, unless you like really slow maps. (srj)

    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    this.m_goalPosition.set(targetToGuard ? targetToGuard.getPosition()! : this.getGuardMachine().getPositionToGuard())

    const area = this.getGuardMachine().getAreaToGuard()
    if (area) area.getCenterPoint(this.m_goalPosition)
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
}

/** Picks up a crate from an enemy we killed. Without the repairs there never is one: AIUpdateInterface.checkForCrateToPickup. */
export class AIGuardPickUpCrateState extends AIPickUpCrateState {
  override onEnter(): StateReturnType {
    const crate = this.getMachineOwner()!.getAIUpdateInterface()!.checkForCrateToPickup()
    if (!crate) return STATE_SUCCESS
    this.getMachine()!.setGoalObject(crate)
    return super.onEnter()
  }
  override onExit(_status: StateExitType): void {}
  /** Without the repairs it is never in this state while a game is saved. */
  override xfer(xfer: Xfer): void { if (Pro.repairs) super.xfer(xfer) }
}

/** Attack something that attacked me (that I can attack). */
export class AIGuardAttackAggressorState extends State {
  m_exitConditions: ExitConditions = new ExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AIGuardAttackAggressorState') }
  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override isAttack(): boolean { return this.m_attackState ? this.m_attackState.isAttack() : false }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!

    if (obj.getBodyModule() && obj.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID !== ObjectID.INVALID_ID) {
      const nemID = obj.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID
      this.getGuardMachine().setNemesisID(nemID)
    }

    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS

    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    const pos = targetToGuard ? targetToGuard.getPosition()! : this.getGuardMachine().getPositionToGuard()
    // Don't allow guarding units to leave their guard radius!
    this.m_exitConditions.m_center.set(pos)
    this.m_exitConditions.m_radiusSqr = sqr(AIGuardMachine.getStdGuardRange(this.getMachineOwner()))
    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
    this.m_exitConditions.m_conditionsToConsider = ATTACK_ExitIfExpiredDuration | ATTACK_ExitIfNoUnitFound | (RTS.GENERALS ? 0 : ATTACK_ExitIfOutsideRadius)

    this.m_attackState = new AIAttackState(this.getMachine(), true, true, false, this.m_exitConditions)
    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    if (this.m_attackState === null) return STATE_SUCCESS
    // if the position has moved (IE we're guarding an object), move with it.
    const targetToGuard = this.getGuardMachine().findTargetToGuardByID()
    if (targetToGuard) this.m_exitConditions.m_center.set(targetToGuard.getPosition()!)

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
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }
  override loadPostProcess(): void {
    this.onEnter()
  }

  getGuardMachine(): AIGuardMachine { return this.getMachine() as AIGuardMachine }
}
