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

// Translated to TypeScript and changed: AITNGuard.h and AITNGuard.cpp.

import {
  AI, AIAttackState, AIEnterState, AIPickUpCrateState, AI_TN_GUARD_ATTACK_AGGRESSOR, AI_TN_GUARD_GET_CRATE, AI_TN_GUARD_IDLE, AI_TN_GUARD_INNER, AI_TN_GUARD_OUTER,
  AI_TN_GUARD_RETURN, AI_VISIONFACTOR_GUARDINNER, AI_VISIONFACTOR_MOOD, AI_VISIONFACTOR_OWNERTYPE, AbleToAttackType, AttackExitConditionsInterface,
  AttackStateMachine_StateType, CanAttackResult, CommandSourceType, Coord3D, DistanceCalculationType, G, GameLogicRandomValue, GuardMode, Object, ObjectID,
  PartitionFilterPossibleToAttack, PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, Player, Relationship,
  STATE_SLEEP, State, StateConditionInfo, StateExitType, StateMachine, StateReturnType, Xfer, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { ATTACKRESULT_POSSIBLE, ATTACKRESULT_POSSIBLE_AFTER_MOVING } = CanAttackResult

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

  const result = obj.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, target, CommandSourceType.CMD_FROM_AI)
  return result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING
}

function findBestTunnel(ownerPlayer: Player | null, pos: Coord3D): Object | null {
  if (!ownerPlayer) return null // should never happen, but hey.  jba.
  const tunnels = ownerPlayer.getTunnelSystem()!
  let bestTunnel: Object | null = null
  let bestDistSqr = 0
  for (const id of tunnels.getContainerList()!) {
    const currentTunnel = G.TheGameLogic!.findObjectByID(id)
    if (currentTunnel) {
      const dx = fround(currentTunnel.getPosition()!.x - pos.x)
      const dy = fround(currentTunnel.getPosition()!.y - pos.y)
      const distSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (bestTunnel === null || distSqr < bestDistSqr) {
        bestDistSqr = distSqr
        bestTunnel = currentTunnel
      }
    }
  }
  return bestTunnel
}

export class TunnelNetworkExitConditions extends AttackExitConditionsInterface {
  /** Frame at which we give up (if using). */
  m_attackGiveUpFrame: number = 0

  /** This returns true if the conditions specified have been met, false otherwise. */
  override shouldExit(machine: StateMachine | null): boolean {
    return G.TheGameLogic!.getFrame() >= this.m_attackGiveUpFrame
  }
}

export class AITNGuardMachine extends StateMachine {
  m_positionToGuard: Coord3D = new Coord3D()
  m_nemesisToAttack: ObjectID = ObjectID.INVALID_ID
  m_guardMode: GuardMode = GuardMode.GUARDMODE_NORMAL

  /** The implementation of this constructor defines the states used by this machine. */
  constructor(owner: Object | null) {
    super(owner, 'AITNGuardMachine')

    const attackAggressors = [new StateConditionInfo(hasAttackedMeAndICanReturnFire, AI_TN_GUARD_ATTACK_AGGRESSOR, null)]

    // order matters: first state is the default state.
    // srj sez: I made "return" the start state, so that if ordered to guard a position
    // that isn't the unit's current position, it moves to that position first.
    this.defineState(AI_TN_GUARD_RETURN, new AITNGuardReturnState(this), AI_TN_GUARD_IDLE, AI_TN_GUARD_INNER, attackAggressors)
    this.defineState(AI_TN_GUARD_IDLE, new AITNGuardIdleState(this), AI_TN_GUARD_INNER, AI_TN_GUARD_RETURN)
    this.defineState(AI_TN_GUARD_INNER, new AITNGuardInnerState(this), AI_TN_GUARD_OUTER, AI_TN_GUARD_OUTER, attackAggressors)
    this.defineState(AI_TN_GUARD_OUTER, new AITNGuardOuterState(this), AI_TN_GUARD_GET_CRATE, AI_TN_GUARD_GET_CRATE)
    this.defineState(AI_TN_GUARD_GET_CRATE, new AITNGuardPickUpCrateState(this), AI_TN_GUARD_RETURN, AI_TN_GUARD_RETURN)
    this.defineState(AI_TN_GUARD_ATTACK_AGGRESSOR, new AITNGuardAttackAggressorState(this), AI_TN_GUARD_RETURN, AI_TN_GUARD_RETURN)
  }

  getPositionToGuard(): Coord3D { return this.m_positionToGuard }
  setTargetPositionToGuard(pos: Coord3D | null): void { this.m_positionToGuard.set(pos!) }

  setNemesisID(id: ObjectID): void { this.m_nemesisToAttack = id }
  getNemesisID(): ObjectID { return this.m_nemesisToAttack }

  getGuardMode(): GuardMode { return this.m_guardMode }
  setGuardMode(guardMode: GuardMode): void { this.m_guardMode = guardMode }

  static getStdGuardRange(obj: Object | null): number {
    return AI.getAdjustedVisionRangeForObject(obj, AI_VISIONFACTOR_OWNERTYPE | AI_VISIONFACTOR_MOOD | AI_VISIONFACTOR_GUARDINNER)
  }

  lookForInnerTarget(): boolean {
    const owner = this.getOwner()!

    // Check if team auto targets same victim.
    if (owner.getTeam()!.getPrototype()!.getTemplateInfo()!.m_attackCommonTarget) {
      const teamVictim = owner.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        this.setNemesisID(teamVictim.getID())
        return true // Transitions to AITNGuardInnerState.
      }
    }

    // Find tunnel network to defend.
    // Scan my tunnels.
    const ownerPlayer = this.getOwner()!.getControllingPlayer()
    if (!ownerPlayer) return false // should never happen, but hey.  jba.
    const tunnels = ownerPlayer.getTunnelSystem()
    if (tunnels === null) return false
    if (tunnels.getCurNemesis()) {
      this.setNemesisID(tunnels.getCurNemesis()!.getID())
      return true // Transitions to AITNGuardInnerState.
    }
    for (const id of tunnels.getContainerList()!) {
      const currentTunnel = G.TheGameLogic!.findObjectByID(id)
      if (currentTunnel) {
        // Check for attacking.
        if (currentTunnel.getAI()) {
          const victim = currentTunnel.getAI()!.getGoalObject()
          if (owner.getRelationship(victim) === Relationship.ENEMIES) {
            this.setNemesisID(victim!.getID())
            return true
          }
        }
        // check for attacked.
        const body = currentTunnel.getBodyModule()
        if (body) {
          const info = body.getLastDamageInfo()
          if (info) {
            if (info.out.m_noEffect) continue
            if ((body.getLastDamageTimestamp() + G.TheAI!.getAiData()!.m_guardEnemyScanRate) >>> 0 > G.TheGameLogic!.getFrame()) {
              // winner.
              const attackerID = info.in.m_sourceID
              const attacker = G.TheGameLogic!.findObjectByID(attackerID)

              if (attacker) {
                if (owner.getRelationship(attacker) !== Relationship.ENEMIES) continue
                const result = this.getOwner()!.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_TUNNEL_NETWORK_GUARD, attacker, CommandSourceType.CMD_FROM_AI)
                if (result === ATTACKRESULT_POSSIBLE || result === ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
                  this.setNemesisID(attackerID)
                  owner.getTeam()!.setTeamTargetObject(attacker)
                  tunnels.updateNemesis(attacker)
                  return true // Transitions to AITNGuardInnerState.
                }
              }
            }
          }
        }
      }
    }

    return false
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

function TunnelNetworkScan(owner: Object): Object | null {
  const filters = [
    new PartitionFilterRelationship(owner, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES),
    new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, owner, CommandSourceType.CMD_FROM_AI),
    new PartitionFilterSameMapStatus(owner),
  ]

  const visionRange = AITNGuardMachine.getStdGuardRange(owner)

  return G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(owner.getPosition(), visionRange, DistanceCalculationType.FROM_CENTER_2D, filters)
}

export class AITNGuardInnerState extends State {
  m_exitConditions: TunnelNetworkExitConditions = new TunnelNetworkExitConditions()
  /** Nobody sets it in the C++ either, so TunnelNetworkScan never runs. */
  m_scanForEnemy: boolean = false
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AITNGuardInner') }

  override destroy(): void {
    this.m_attackState?.destroy()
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
    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS
    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0

    this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)

    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    let nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    const ownerPlayer = this.getMachineOwner()!.getControllingPlayer()
    const tunnels = ownerPlayer ? ownerPlayer.getTunnelSystem() : null

    const owner = this.getMachineOwner()!
    // killed him.
    const teamVictim = owner.getTeam()!.getTeamTargetObject()
    if (nemesis === null) {
      if (teamVictim) {
        this.getGuardMachine().setNemesisID(teamVictim.getID())
        this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
        return STATE_CONTINUE
      }

      // Check tunnel.
      if (tunnels) {
        nemesis = tunnels.getCurNemesis()
        if (nemesis) {
          this.getGuardMachine().setNemesisID(nemesis.getID())
          this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
          return STATE_CONTINUE
        }
      }

      // from the reference: onEnter may have made none
      if (this.m_attackState === null) return STATE_SUCCESS

      if (this.m_scanForEnemy) {
        this.m_scanForEnemy = false // we just do 1 scan.
        nemesis = TunnelNetworkScan(owner)
        if (nemesis) {
          this.m_attackState.onExit(StateExitType.EXIT_RESET)
          this.m_attackState.getMachine()!.setGoalObject(nemesis)
          if (tunnels) tunnels.updateNemesis(nemesis)
          return this.m_attackState.onEnter()
        }
      }
    } else {
      if (nemesis !== teamVictim && teamVictim !== null) {
        tunnels!.updateNemesis(nemesis)
        this.getGuardMachine().setNemesisID(teamVictim.getID())
      }
    }

    if (this.m_attackState === null) return STATE_SUCCESS

    return this.m_attackState.update()
  }

  override onExit(status: StateExitType): void {
    if (this.m_attackState) {
      this.m_attackState.onExit(status)
      this.m_attackState.destroy()
      this.m_attackState = null
    }
  }

  getGuardMachine(): AITNGuardMachine { return this.getMachine() as AITNGuardMachine }
}

export class AITNGuardIdleState extends State {
  m_nextEnemyScanTime: number = 0
  /** Where the object we are guarding was last. */
  m_guardeePos: Coord3D = new Coord3D()

  constructor(machine: StateMachine | null) { super(machine, 'AITNGuardIdleState') }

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

    this.getMachineOwner()!.getAI()!.friend_setGoalObject(null)
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    if (now < this.m_nextEnemyScanTime) return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)

    this.m_nextEnemyScanTime = (now + G.TheAI!.getAiData()!.m_guardEnemyScanRate) >>> 0

    this.getMachineOwner()!.getAI()!.friend_setGoalObject(null)

    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface()!
    // Check to see if we have created a crate we need to pick up.
    if (ai.getCrateID() !== ObjectID.INVALID_ID) {
      this.getMachine()!.setState(AI_TN_GUARD_GET_CRATE)
      return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)
    }

    // if anyone is in the inner area, return success.
    if (this.getGuardMachine().lookForInnerTarget()) {
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis === null) return STATE_SLEEP(0)
      if (this.getMachineOwner()!.getContainedBy()) {
        const bestTunnel = findBestTunnel(owner.getControllingPlayer(), nemesis.getPosition()!)!
        const goalExitInterface = bestTunnel.getContain() ? bestTunnel.getContain()!.getContainExitInterface() : null
        if (goalExitInterface === null) return STATE_FAILURE

        if (goalExitInterface.isExitBusy()) return STATE_SLEEP(0) // Just wait a sec.
        goalExitInterface.exitObjectInAHurry(this.getMachineOwner())
        return STATE_SLEEP(0)
      }
      return STATE_SUCCESS // Transitions to AITNGuardInnerState.
    }

    if (!owner.getContainedBy() && findBestTunnel(owner.getControllingPlayer(), owner.getPosition()!)) {
      return STATE_FAILURE // go to AITNGuardReturnState, & enter a tunnel.
    }

    return STATE_SLEEP((this.m_nextEnemyScanTime - now) | 0)
  }

  override onExit(status: StateExitType): void {}

  getGuardMachine(): AITNGuardMachine { return this.getMachine() as AITNGuardMachine }
}

export class AITNGuardOuterState extends State {
  m_exitConditions: TunnelNetworkExitConditions = new TunnelNetworkExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AITNGuardOuter') }

  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)
  }

  /** Does nothing in the C++ either: a stray `AITNGuardOuterState` in front of `onEnter();` makes that the declaration of a function. */
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    if (this.getGuardMachine().getGuardMode() === GuardMode.GUARDMODE_GUARD_WITHOUT_PURSUIT) {
      // "patrol" mode does not follow targets outside the guard area.
      return STATE_SUCCESS
    }

    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS
    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
    this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)
    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    // from the reference: a loaded game has none
    if (this.m_attackState === null) {
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis === null) return STATE_SUCCESS

      this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
      this.m_attackState = new AIAttackState(this.getMachine(), false, true, false, this.m_exitConditions)
      this.m_attackState.getMachine()!.setGoalObject(nemesis)

      const returnVal = this.m_attackState.onEnter()
      if (returnVal !== STATE_CONTINUE) return returnVal
    }

    let goalObj = this.m_attackState.getMachineGoalObject()
    if (!goalObj) {
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      if (nemesis) goalObj = nemesis
      // Check if team auto targets same victim.
      if (goalObj === null && owner.getTeam()?.getPrototype()?.getTemplateInfo()!.m_attackCommonTarget) {
        const teamVictim = owner.getTeam()!.getTeamTargetObject()
        if (teamVictim) goalObj = teamVictim
        this.m_attackState.getMachine()!.setGoalObject(goalObj)
        return this.m_attackState.onEnter()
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

  getGuardMachine(): AITNGuardMachine { return this.getMachine() as AITNGuardMachine }
}

export class AITNGuardReturnState extends AIEnterState {
  m_nextReturnScanTime: number = 0

  constructor(machine: StateMachine | null) { super(machine) }

  getGuardMachine(): AITNGuardMachine { return this.getMachine() as AITNGuardMachine }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_nextReturnScanTime'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }

  override onEnter(): StateReturnType {
    const now = G.TheGameLogic!.getFrame()
    this.m_nextReturnScanTime = (now + GameLogicRandomValue(0, G.TheAI!.getAiData()!.m_guardEnemyReturnScanRate)) >>> 0

    if (!RTS.GENERALS && this.getMachineOwner()!.getContainedBy()) {
      // we are already inside our tunnel.  Return success. jba [8/24/2003]
      return STATE_SUCCESS
    }
    if (!RTS.GENERALS && this.getMachineOwner()!.getTeam()) {
      const teamVictim = this.getMachineOwner()!.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        // We have a team target.  Go attack it rather than returning to the tunel. jba [8/24/2003]
        this.getGuardMachine().setNemesisID(teamVictim.getID())
        return STATE_FAILURE // Fail to return goes to inner attack state.
      }
    }
    // no, no, no, don't look for a target in onEnter, unless you like really slow maps. (srj)

    // Find tunnel network to enter.
    // Scan my tunnels.
    const bestTunnel = findBestTunnel(this.getMachineOwner()!.getControllingPlayer(), this.getMachineOwner()!.getPosition()!)
    if (bestTunnel === null) return STATE_FAILURE

    this.getMachine()!.setGoalObject(bestTunnel)
    this.getMachineOwner()!.getAI()!.friend_setGoalObject(bestTunnel)

    return super.onEnter()
  }

  override update(): StateReturnType {
    const ownerPlayer = this.getMachineOwner()!.getControllingPlayer()
    if (this.getMachineOwner()!.getTeam()) {
      const teamVictim = this.getMachineOwner()!.getTeam()!.getTeamTargetObject()
      if (teamVictim) {
        this.getGuardMachine().setNemesisID(teamVictim.getID())
        return STATE_FAILURE // Fail to return goes to inner attack state.
      }
    }
    // Check tunnel for target.
    const tunnels = ownerPlayer ? ownerPlayer.getTunnelSystem() : null

    if (tunnels) {
      const nemesis = tunnels.getCurNemesis()
      if (nemesis) {
        this.getGuardMachine().setNemesisID(nemesis.getID())
        return STATE_FAILURE // Fail to return goes to inner attack state.
      }
    }

    // Just let the return movement finish.
    const ret = super.update()
    if (ret === STATE_CONTINUE) return STATE_CONTINUE
    return STATE_SUCCESS
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)
  }
}

export class AITNGuardPickUpCrateState extends AIPickUpCrateState {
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

  /** The base's is not called. */
  override onExit(status: StateExitType): void {}
}

export class AITNGuardAttackAggressorState extends State {
  m_exitConditions: TunnelNetworkExitConditions = new TunnelNetworkExitConditions()
  m_attackState: AIAttackState | null = null

  constructor(machine: StateMachine | null) { super(machine, 'AITNGuardAttackAggressorState') }

  override destroy(): void {
    this.m_attackState?.destroy()
    super.destroy()
  }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!

    if (obj.getBodyModule() && obj.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID) {
      const nemID = obj.getBodyModule()!.getLastDamageInfo()!.in.m_sourceID
      this.getGuardMachine().setNemesisID(nemID)
    }

    const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
    if (nemesis === null) return STATE_SUCCESS

    const ownerPlayer = this.getMachineOwner()!.getControllingPlayer()
    const tunnels = ownerPlayer ? ownerPlayer.getTunnelSystem() : null
    if (tunnels) tunnels.updateNemesis(nemesis)

    this.m_exitConditions.m_attackGiveUpFrame = (G.TheGameLogic!.getFrame() + G.TheAI!.getAiData()!.m_guardChaseUnitFrames) >>> 0
    this.m_attackState = new AIAttackState(this.getMachine(), true, true, false, this.m_exitConditions)
    this.m_attackState.getMachine()!.setGoalObject(nemesis)

    const returnVal = this.m_attackState.onEnter()
    if (returnVal === STATE_CONTINUE) return STATE_CONTINUE

    // if we had no one to attack, we were successful, so go to the next state.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    // from the reference: onEnter may have made none
    if (this.m_attackState === null) return STATE_SUCCESS

    if (this.m_attackState.getMachine()!.getCurrentStateID() === AttackStateMachine_StateType.FIRE_WEAPON) {
      const nemesis = G.TheGameLogic!.findObjectByID(this.getGuardMachine().getNemesisID())
      const ownerPlayer = this.getMachineOwner()!.getControllingPlayer()
      const tunnels = ownerPlayer ? ownerPlayer.getTunnelSystem() : null
      if (tunnels) tunnels.updateNemesis(nemesis)
    }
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

  getGuardMachine(): AITNGuardMachine { return this.getMachine() as AITNGuardMachine }
}
