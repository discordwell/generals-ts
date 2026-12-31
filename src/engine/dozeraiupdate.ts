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

// Translated to TypeScript and changed: DozerAIUpdate.cpp and DozerAIUpdate.h.
//
// The reference also remembers the task that a disabled dozer had, and resumes it when RETAIL_COMPATIBLE_CRC is 0. That is not here.

import {
  AbleToAttackType, type AICommandParms, AICommandType, AIUpdateInterface, AIUpdateModuleData, AudioEventRTS, BridgeBehavior, BridgeTowerBehavior, BridgeTowerType,
  BuildAssistant_LocalLegalToBuildOptions, CanMakeType, CommandSourceType, CONSTRUCTION_COMPLETE, Coord2D, Coord3D, DisabledType, DistanceCalculationType, DozerBuildSubTask,
  DozerDockPoint, DozerTask, EXIT_MACHINE_WITH_FAILURE, EXIT_MACHINE_WITH_SUCCESS, type FieldParse, FindPositionOptions, format, G, INI, INVALID_STATE_ID, KINDOFMASK_NONE,
  KindOfType, LegalBuildCode, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAKE_MODELCONDITION_MASK, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, type ModuleData,
  type MultiIniFieldParse, NameKeyType, type Object, ObjectID, ObjectStatusTypes, PartitionFilterAcceptByKindOf, PartitionFilterPossibleToAttack, PartitionFilterRelationship,
  PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, PartitionFilterSamePlayer, PATHFIND_CELL_SIZE_F, type Player, PlayerType, RadarEventType, ref,
  refTo, sqr, State, StateConditionInfo, StateExitType, StateMachine, StateReturnType, StaticNameKey, type Thing, type ThingTemplate, UpdateSleepTime, Vector3, WeaponSetType,
  WWMath, type Xfer, XferType,
} from './all.ts'

const fround = Math.fround

const MIN_ACTION_TOLERANCE = 70

/** Available Dozer actions */
const DozerActionType = {
  /** pick a location "around" the target to do our action */
  DOZER_ACTION_PICK_ACTION_POS: 0,
  /** move to our action pos we've picked */
  DOZER_ACTION_MOVE_TO_ACTION_POS: 1,
  /** do our action at the position, build/repair/etc ... */
  DOZER_ACTION_DO_ACTION: 2,
} as const

/** Dozer picks a position around the target to do the action */
class DozerActionPickActionPosState extends State {
  /** our task */
  m_task: DozerTask
  /** counter for successive unsuccessful attempts to pick and move to an action position */
  m_failedAttempts: number

  constructor(machine: StateMachine, task: DozerTask) {
    super(machine, 'DozerActionPickActionPosState')
    this.m_task = task
    this.m_failedAttempts = 0
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser_Ref(refTo(this, 'm_task'), XferType.Enum)
    xfer.xferInt(refTo(this, 'm_failedAttempts'))
  }

  override loadPostProcess(): void {}

  /** Pick a position around the target */
  override update(): StateReturnType {
    const machine = this.getMachine()!
    const dozer = machine.getOwner()!

    const ai = dozer.getAIUpdateInterface()
    if (!ai) return StateReturnType.STATE_FAILURE
    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return StateReturnType.STATE_FAILURE

    const goalObject = G.TheGameLogic!.findObjectByID(dozerAI.getTaskTarget(this.m_task))

    // if there is no goal, get out of this machine with a failure code (success is done in the action state )
    if (goalObject === null) {
      this.getMachine()!.setGoalObject(null)
      dozerAI.cancelTask(this.m_task)
      return StateReturnType.STATE_FAILURE
    }

    // pick a location to move to
    const goalPos = new Coord3D()
    const pos = dozerAI.getDockPoint(this.m_task, DozerDockPoint.DOZER_DOCK_POINT_START)
    if (pos) goalPos.set(pos)
    else {
      //
      // find the vector from goal object to us ... we will start our search on this angle so
      // that we "approach" a closer point rather than a point on a random side
      //
      const v = new Coord2D()
      v.x = fround(dozer.getPosition()!.x - goalObject.getPosition()!.x)
      v.y = fround(dozer.getPosition()!.y - goalObject.getPosition()!.y)

      const radius = goalObject.getGeometryInfo().getBoundingSphereRadius()
      const fpOptions = new FindPositionOptions()
      fpOptions.minRadius = radius
      fpOptions.maxRadius = radius
      fpOptions.startAngle = v.toAngle()
      if (!G.ThePartitionManager!.findPositionAround(goalObject.getPosition(), fpOptions, goalPos)) {
        // no failure, we don't ever want dozers to fail, particularly if ai.
        goalPos.set(goalObject.getPosition()!)
      }

      //
      // we only ignore the goal object when we did the point selection in this more
      // "random" method cause we could pick a place inside the object
      //
      ai.ignoreObstacle(goalObject)
    }

    // set goal position and object
    machine.setGoalObject(goalObject)
    machine.setGoalPosition(goalPos)
    ai.ignoreObstacle(goalObject)
    ai.aiMoveToPosition(goalPos, CommandSourceType.CMD_FROM_AI)

    return StateReturnType.STATE_SUCCESS
  }
}

/** Dozer moves to the action position */
class DozerActionMoveToActionPosState extends State {
  /** our task */
  m_task: DozerTask

  constructor(machine: StateMachine, task: DozerTask) {
    super(machine, 'DozerActionMoveToActionPosState')
    this.m_task = task
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser_Ref(refTo(this, 'm_task'), XferType.Enum)
  }

  override loadPostProcess(): void {}

  /**
   * We are supposed to be on route to our action position now, see when we get there or
   * detect that we have encountered a problem that's going to cause it to give up
   */
  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dozer = this.getMachineOwner()

    // sanity
    if (goalObject === null || dozer === null) return StateReturnType.STATE_FAILURE

    const ai = dozer.getAIUpdateInterface()
    const currentRepairer = goalObject.getSoleHealingBenefactor()
    // oops I guess someone beat me to it!
    if (this.m_task === DozerTask.DOZER_TASK_REPAIR && currentRepairer !== ObjectID.INVALID_ID && currentRepairer !== dozer.getID()) {
      if (ai) {
        const dozerAI = ai.getDozerAIInterface()
        if (dozerAI) dozerAI.internalTaskComplete(this.m_task)
      }
      this.getMachine()!.setGoalObject(null)
      return StateReturnType.STATE_FAILURE
    }

    // Double oops, someone else has taken over the build responsibility for this building.  We can't double up.
    // This can happen because a guy who is moving to build who is told to build will idle for a frame after registering.
    if (this.m_task === DozerTask.DOZER_TASK_BUILD && goalObject.getBuilderID() !== dozer.getID()) {
      // Geebus.  Returning failure is ignored, so you have to explicitly make the ai stop trying to restart the machine
      if (ai) {
        const dozerAI = ai.getDozerAIInterface()
        if (dozerAI) dozerAI.internalTaskComplete(this.m_task)
      }
      this.getMachine()!.setGoalObject(null)
      return StateReturnType.STATE_FAILURE
    }

    // if distance between us and our goal position is close enough
    const goalPos = this.getMachine()!.getGoalPosition()
    const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(dozer, goalPos, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    const SLOP = 15
    const allowableDistanceSqr = sqr(Math.max(MIN_ACTION_TOLERANCE, fround(dozer.getGeometryInfo().getBoundingSphereRadius() + SLOP)))

    if (distSqr <= allowableDistanceSqr) {
      if (this.m_task === DozerTask.DOZER_TASK_BUILD) {
        //
        // the object is now no longer awaiting construction, it is being constructed ... note
        // that we might possibly be here multiple times for a single object being built
        // but the setting of the same model condition doesn't have any adverse effects
        //
        goalObject.clearAndSetModelConditionFlags(
          MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_AWAITING_CONSTRUCTION),
          MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED),
        )
      }

      return StateReturnType.STATE_SUCCESS
    }

    // if we're in the idle state fail our move
    // Failure transition is back to DOZER_ACTION_PICK_ACTION_POS, so
    // it is ok to fail. jba.
    if (ai && ai.isIdle()) return StateReturnType.STATE_FAILURE

    return StateReturnType.STATE_CONTINUE
  }
}

/** Dozer does the "action" */
class DozerActionDoActionState extends State {
  /** our task */
  m_task: DozerTask
  /** frame we entered this state on */
  m_enterFrame: number

  constructor(machine: StateMachine, task: DozerTask) {
    super(machine, 'DozerActionDoActionState')
    this.m_task = task
    this.m_enterFrame = 0
  }

  override onExit(status: StateExitType): void {}

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser_Ref(refTo(this, 'm_task'), XferType.Enum)
    xfer.xferUnsignedInt(refTo(this, 'm_enterFrame'))
  }

  override loadPostProcess(): void {}

  /** Entering the do action state */
  override onEnter(): StateReturnType {
    const dozer = this.getMachineOwner()!
    const dozerAI = dozer.getAIUpdateInterface()!.getDozerAIInterface()
    if (!dozerAI) return StateReturnType.STATE_FAILURE

    // record the frame we came in on
    this.m_enterFrame = G.TheGameLogic!.getFrame()

    // when building, we have additional movement that we will for docking
    if (this.m_task === DozerTask.DOZER_TASK_BUILD) dozerAI.setBuildSubTask(DozerBuildSubTask.DOZER_SELECT_BUILD_DOCK_LOCATION)

    return StateReturnType.STATE_CONTINUE
  }

  /** Do the action */
  override update(): StateReturnType {
    const goalObject = this.getMachineGoalObject()
    const dozer = this.getMachineOwner()!
    const ai = dozer.getAIUpdateInterface()
    if (!ai) return StateReturnType.STATE_FAILURE

    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return StateReturnType.STATE_FAILURE

    // check for object gone
    if (goalObject === null) return StateReturnType.STATE_FAILURE

    // Yipes, I've been sniped!
    if (dozer.isDisabledByType(DisabledType.DISABLED_UNMANNED)) return StateReturnType.STATE_FAILURE

    // do the task
    let complete = false
    switch (this.m_task) {
      case DozerTask.DOZER_TASK_BUILD: {
        // Moved this inside Build, since you are allowed to Repair things that are not your player (canRepairObject handles it)
        if (dozer.getControllingPlayer() !== goalObject.getControllingPlayer()) return StateReturnType.STATE_FAILURE

        // if we need to select the dock location and move there do so
        if (dozerAI.getBuildSubTask() === DozerBuildSubTask.DOZER_SELECT_BUILD_DOCK_LOCATION) {
          const dockLocation = dozerAI.getDockPoint(this.m_task, DozerDockPoint.DOZER_DOCK_POINT_ACTION)
          if (dockLocation) ai.aiMoveToPosition(dockLocation, CommandSourceType.CMD_FROM_AI)

          // we're now moving to the dock location
          dozerAI.setBuildSubTask(DozerBuildSubTask.DOZER_MOVING_TO_BUILD_DOCK_LOCATION)
        }

        // if we're moving to the build dock location, when we become idle we are there
        if (dozerAI.getBuildSubTask() === DozerBuildSubTask.DOZER_MOVING_TO_BUILD_DOCK_LOCATION) {
          if (ai.isIdle()) {
            dozerAI.setBuildSubTask(DozerBuildSubTask.DOZER_DO_BUILD_AT_DOCK)
            // Get the audio sound and start playing the construction sound (get the sound
            // from the building itself)
            dozerAI.startBuildingSound(goalObject.getTemplate()!.getPerUnitSound('UnderConstruction'), goalObject.getID())
          }
        }

        // only do the build if we've moved into the dock position
        if (dozerAI.getBuildSubTask() === DozerBuildSubTask.DOZER_DO_BUILD_AT_DOCK) {
          // the builder is now actively constructing something
          dozer.setModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

          // increase the construction percent of the goal object
          const framesToBuild = goalObject.getTemplate()!.calcTimeToBuild(dozer.getControllingPlayer())
          const percentProgressThisFrame = WWMath.Div_Safe(100, fround(framesToBuild), 1)
          goalObject.setConstructionPercent(fround(goalObject.getConstructionPercent() + percentProgressThisFrame))

          //
          // every time we construct a piece of the goal object, the goal object gets a little
          // bit o health, note that we're bypassing the regular healing/damage methods
          // here and going straight for the change of the health
          //
          const body = goalObject.getBodyModule()!
          body.internalChangeHealth(fround(body.getMaxHealth() / fround(framesToBuild)))

          //
          // since we've just actually contributed a "piece" to this building, we'll say that
          // we are now the producer and the builder
          //
          goalObject.setProducer(dozer)
          goalObject.setBuilder(dozer)

          // check for construction complete
          if (goalObject.getConstructionPercent() >= 100) {
            // clear the under construction status
            goalObject.clearStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION))
            goalObject.clearStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING))

            // stop playing the construction sound!
            dozerAI.finishBuildingSound()

            // object will now be idle instead of in one of the construction actions
            goalObject.clearModelConditionFlags(MAKE_MODELCONDITION_MASK(
              ModelConditionFlagType.MODELCONDITION_AWAITING_CONSTRUCTION, ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED,
              ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED,
            ))

            // set the construction at the 100% enum value
            goalObject.setConstructionPercent(CONSTRUCTION_COMPLETE)

            //
            // now that we're done with construction we evaluate the visual condition of
            // the object since while under construction visual changes due to damage state
            // do not occur.  Note that is was important to call this after we cleared the
            // model conditions involving construction because part of this evaluation
            // is to auto populate the model with particle systems when special named
            // bones for the current given state are provided
            //
            body.evaluateVisualCondition()

            // this object now has energy influence in the player
            const player = goalObject.getControllingPlayer()
            if (player) {
              // notification for build completion
              player.onStructureConstructionComplete(dozer, goalObject, dozerAI.getIsRebuild())

              player.getAcademyStats()!.recordProduction(goalObject, dozer)

              //
              // Now onCreates were called at construction start.  Now at finish is when we
              // want the Game side of OnCreate
              //
              for (const m of goalObject.getBehaviorModules()) {
                const create = m.getCreate()
                if (!create) continue
                create.onBuildComplete()
              }
            }

            // Creation is another valid and essential time to call this.  This building now Looks.
            goalObject.handlePartitionCellMaintenance()

            // UnderConstruction just cleared, so update our upgrades
            goalObject.updateUpgradeModules()

            // do some UI stuff for the controlling player
            if (dozer.isLocallyControlled()) {
              // message the the building player
              const formatText = G.TheGameText!.fetch('DOZER:ConstructionComplete')
              let objectName = goalObject.getTemplate()!.getDisplayName()
              if (objectName === '') objectName = format(G.TheGameText!.fetch('INI:MissingDisplayName'), goalObject.getTemplate()!.getName())

              const msg = format(formatText, objectName)
              G.TheInGameUI!.message(msg)

              const audio = dozer.getTemplate()!.getVoiceTaskComplete()!.clone()
              audio.setObjectID(dozer.getID())
              G.TheAudio!.addAudioEvent(audio)

              /// make radar neat-o attention grabber event at build location
              G.TheRadar!.createEvent(goalObject.getPosition(), RadarEventType.RADAR_EVENT_CONSTRUCTION)
            }

            // this will allow us to exit the state machine with success
            complete = true

            // move off to the end dock position if present
            const endPos = dozerAI.getDockPoint(this.m_task, DozerDockPoint.DOZER_DOCK_POINT_END)
            const pos = dozer.getPosition()!.clone()
            if (endPos) pos.set(endPos)
            // Our goal may be inside a building, if we are packing them in tight, so try adjusting. jba.
            G.TheAI!.pathfinder()!.adjustToPossibleDestination(dozer, ai.getLocomotorSet(), pos)
            ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)
          }
        }

        break
      }

      case DozerTask.DOZER_TASK_REPAIR: {
        const body = goalObject.getBodyModule()!

        // check for fully "repaired"
        if (body.getHealth() === body.getMaxHealth()) {
          // issue repair complete message, we might want to remove this later cause it could be annoying
          G.TheInGameUI!.message_AsciiString('DOZER:RepairComplete')

          // we're now complete
          complete = true
        } else {
          let canHeal = true

          // if we are repairing a bridge, create scaffolding over the bridge if we need to
          if (goalObject.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) dozerAI.createBridgeScaffolding(goalObject)

          // the builder is now actively repairing something, we'll borrow the constructing animation
          dozer.setModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

          //
          // when repairing bridges, we cannot actually do any repairing until the
          // scaffolding is extended and all the way complete
          //
          if (goalObject.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) {
            const btbi = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(goalObject)!
            const bridgeObject = G.TheGameLogic!.findObjectByID(btbi.getBridgeID())
            const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridgeObject)!

            if (bbi.isScaffoldInMotion()) canHeal = false
          }

          // do healing
          if (canHeal) {
            // figure out how much health we will restore this frame
            const health = fround(fround(body.getMaxHealth() * dozerAI.getRepairHealthPerSecond()) / LOGICFRAMES_PER_SECOND)

            // try to give it a little bit-o-health
            if (!goalObject.attemptHealingFromSoleBenefactor(health, dozer, 2)) { // this frame and the next
              // Several dozers/workers can target the same sick building for repair, but attemptHealingFromSoleBenefactor() lets the beneficiary
              // of the healing remember who has been healing it, and will return false to everybody else.
              // So I must stop, since my healing is getting rejected here
              dozerAI.internalTaskComplete(this.m_task)
              this.getMachine()!.setGoalObject(null)
              return StateReturnType.STATE_FAILURE
            }
          }
        }

        break
      }

      case DozerTask.DOZER_TASK_FORTIFY:
        /// @todo write me
        break

      default:
        return StateReturnType.STATE_FAILURE
    }

    // if we're complete with the task we exit success
    if (complete) {
      // this task is now complete, remove it from dozer consideration
      dozerAI.internalTaskComplete(this.m_task)

      // to be clean get rid of the goal object we set
      this.getMachine()!.setGoalObject(null)

      this.getMachineOwner()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it
      return StateReturnType.STATE_SUCCESS
    }

    // just continue sitting here for a while
    this.getMachineOwner()!.clearWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // no mine clearing fun while I'm on the job

    return StateReturnType.STATE_CONTINUE
  }
}

/** The Dozer action state machine */
class DozerActionStateMachine extends StateMachine {
  /** the task of this action state machine */
  m_task: DozerTask

  constructor(owner: Object | null, task: DozerTask) {
    super(owner, 'DozerActionStateMachine')

    // initialize our task
    this.m_task = task

    const { DOZER_ACTION_PICK_ACTION_POS, DOZER_ACTION_MOVE_TO_ACTION_POS, DOZER_ACTION_DO_ACTION } = DozerActionType
    // order matters: first state is the default state.
    this.defineState(DOZER_ACTION_PICK_ACTION_POS, new DozerActionPickActionPosState(this, task), DOZER_ACTION_MOVE_TO_ACTION_POS, EXIT_MACHINE_WITH_FAILURE)
    this.defineState(DOZER_ACTION_MOVE_TO_ACTION_POS, new DozerActionMoveToActionPosState(this, task), DOZER_ACTION_DO_ACTION, DOZER_ACTION_PICK_ACTION_POS)
    this.defineState(DOZER_ACTION_DO_ACTION, new DozerActionDoActionState(this, task), EXIT_MACHINE_WITH_SUCCESS, EXIT_MACHINE_WITH_FAILURE)
  }

  override crc(xfer: Xfer): void {}

  /** Without the state of the base class, so a loaded dozer begins its task from the start. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser_Ref(refTo(this, 'm_task'), XferType.Enum)
  }

  override loadPostProcess(): void {}
}

function findObjectToRepair(dozer: Object | null): Object | null {
  // sanity
  if (dozer === null) return null
  if (!dozer.getAIUpdateInterface()) return null
  const dozerAI = dozer.getAIUpdateInterface()!.getDozerAIInterface()!

  const filter1 = new PartitionFilterSamePlayer(dozer.getControllingPlayer())
  const filter2 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)
  const filterMapStatus = new PartitionFilterSameMapStatus(dozer)
  const filters = [filter1, filter2, filterMapStatus, null]
  const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
    dozer.getPosition(), dozerAI.getBoredRange(), DistanceCalculationType.FROM_CENTER_2D, filters)!

  let closestRepairTarget: Object | null = null
  let closestRepairTargetDistSqr = 0
  for (let obj = iter.first(); obj; obj = iter.next()) {
    // ignore objects we cant repair
    if (!G.TheActionManager!.canRepairObject(dozer, obj, CommandSourceType.CMD_FROM_AI)) continue

    // target the closest valid repair target
    if (closestRepairTarget === null) {
      closestRepairTarget = obj
      closestRepairTargetDistSqr = G.ThePartitionManager!.getDistanceSquared(dozer, obj, DistanceCalculationType.FROM_CENTER_2D)
    } else {
      // only use this command center if it's closer than the last one we found
      const distSqr = G.ThePartitionManager!.getDistanceSquared(dozer, obj, DistanceCalculationType.FROM_CENTER_2D)
      if (distSqr < closestRepairTargetDistSqr) {
        closestRepairTarget = obj
        closestRepairTargetDistSqr = distSqr
      }
    }
  }

  iter.destroy()
  return closestRepairTarget
}

function findMine(dozer: Object | null): Object | null {
  // sanity
  if (dozer === null) return null
  if (!dozer.getAIUpdateInterface()) return null
  const dozerAI = dozer.getAIUpdateInterface()!.getDozerAIInterface()!

  // srj sez: only clear enemy or neutal mines. clearing allied mines (ie, OURS) is really dumb.
  // (and no, PossibleToAttack won't necessarily filter these out.)
  const { ALLOW_ENEMIES, ALLOW_NEUTRAL } = PartitionFilterRelationship_RelationshipAllowTypes
  const filterTeam = new PartitionFilterRelationship(dozer, ALLOW_ENEMIES | ALLOW_NEUTRAL)
  const filterAttack = new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, dozer, CommandSourceType.CMD_FROM_DOZER)
  const filterMapStatus = new PartitionFilterSameMapStatus(dozer)
  const filters = [filterTeam, filterAttack, filterMapStatus, null]
  return G.ThePartitionManager!.getClosestObject(dozer, dozerAI.getBoredRange(), DistanceCalculationType.FROM_CENTER_2D, filters)
}

// Available primary Dozer states
/** dozer is idle */
const DOZER_PRIMARY_IDLE = 0
/** dozer is building a structure for the player */
const DOZER_PRIMARY_BUILD = 1
/** dozer is repairing something */
const DOZER_PRIMARY_REPAIR = 2
/** dozer is fortifying a civilian building, making it stronger */
const DOZER_PRIMARY_FORTIFY = 3
/** dozer has nothing else to do so it will return a command center */
const DOZER_PRIMARY_GO_HOME = 4

/** Dozer primary idle state */
class DozerPrimaryIdleState extends State {
  /** when this is more than our idle too long time we try to do something about it */
  m_idleTooLongTimestamp: number
  /** Remember what list we were added to. */
  m_idlePlayerNumber: number
  m_isMarkedAsIdle: boolean

  constructor(machine: StateMachine) {
    super(machine, 'DozerPrimaryIdleState')
    this.m_idleTooLongTimestamp = 0
    this.m_idlePlayerNumber = 0
    this.m_isMarkedAsIdle = false
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_idleTooLongTimestamp'))
    xfer.xferInt(refTo(this, 'm_idlePlayerNumber'))
    xfer.xferBool(refTo(this, 'm_isMarkedAsIdle'))
  }

  override loadPostProcess(): void {}

  /** Upon entering the dozer primary idle state */
  override onEnter(): StateReturnType {
    //
    // upon entering this state we begin tracking how long we're idle for to try to do something
    // about it every once in a while
    //
    this.m_idleTooLongTimestamp = G.TheGameLogic!.getFrame()
    this.m_isMarkedAsIdle = false

    this.getMachineOwner()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it

    return StateReturnType.STATE_CONTINUE
  }

  /** Upon exiting the dozer primary idle state */
  override onExit(status: StateExitType): void {
    if (this.m_isMarkedAsIdle) {
      G.TheInGameUI!.removeIdleWorker(this.getMachineOwner(), this.m_idlePlayerNumber)
      this.m_idlePlayerNumber = -1
      this.m_isMarkedAsIdle = false
    }
  }

  /** Dozer idle behavior */
  override update(): StateReturnType {
    const dozer = this.getMachineOwner()!
    const ai = dozer.getAIUpdateInterface()
    if (!ai) return StateReturnType.STATE_FAILURE
    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return StateReturnType.STATE_FAILURE

    //
    // These are to add into the IngameUI idle worker button thingy
    // we don't want to add in if we're already in the list or if
    // we're "Effectively dead"
    //
    if (ai.isIdle() && !this.m_isMarkedAsIdle && !dozer.isEffectivelyDead()) {
      this.m_idlePlayerNumber = dozer.getControllingPlayer()!.getPlayerIndex()
      G.TheInGameUI!.addIdleWorker(this.getMachineOwner())
      this.m_isMarkedAsIdle = true
      this.getMachineOwner()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it
    }
    if (this.m_isMarkedAsIdle && (!ai.isIdle() || dozer.isEffectivelyDead())) {
      G.TheInGameUI!.removeIdleWorker(this.getMachineOwner(), this.m_idlePlayerNumber)
      this.m_idlePlayerNumber = -1
      this.m_isMarkedAsIdle = false
    }

    //
    // if our actual real AI state machine is not idle we're doing something so let's reset
    // our idle too long timestamp
    //
    if (!ai.isIdle()) this.m_idleTooLongTimestamp = G.TheGameLogic!.getFrame()

    //
    // if we're just sitting here in idle, and there is no task pending ... after so long we'll
    // try to go to the nearest command center
    //
    if (fround((G.TheGameLogic!.getFrame() - this.m_idleTooLongTimestamp) >>> 0) > dozerAI.getBoredTime() && !dozerAI.isAnyTaskPending()) {
      //
      // to prevent us from doing this potentially expensive logic to find objects every frame
      // we'll only try it every once in a while so set our idle too long timestamp to the
      // current frame
      //
      this.m_idleTooLongTimestamp = G.TheGameLogic!.getFrame()

      // try to find something around us that we can repair
      const repairTarget = findObjectToRepair(dozer)
      if (repairTarget) {
        //
        // in theory we would need to "interrupt" whatever it is the Dozer is doing now, but
        // we know we're in the idle state doing nothing so we don't really need to
        //
        ai.aiRepair(repairTarget, CommandSourceType.CMD_FROM_AI)
      } else {
        this.getMachineOwner()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it
        const mine = findMine(dozer)
        if (mine !== null) ai.aiAttackObject(mine, 1, CommandSourceType.CMD_FROM_DOZER)
      }
    }

    return StateReturnType.STATE_CONTINUE
  }
}

/** Dozer action state */
class DozerActionState extends State {
  /** task for this state (and therefore sub-machine too) */
  m_task: DozerTask
  m_actionMachine: StateMachine

  constructor(machine: StateMachine, task: DozerTask) {
    super(machine, 'DozerActionState')
    this.m_task = task
    this.m_actionMachine = new DozerActionStateMachine(this.getMachineOwner(), task)
    this.m_actionMachine.initDefaultState()
  }

  override destroy(): void {
    this.m_actionMachine.destroy()
    super.destroy()
  }

  /**
   * Note that we DON'T use CONVERT_SLEEP_TO_CONTINUE; since we're not doing anything else
   * interesting in update, we can sleep when this machine sleeps
   */
  override update(): StateReturnType { return this.m_actionMachine.updateStateMachine() }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUser_Ref(refTo(this, 'm_task'), XferType.Enum)
    xfer.xferSnapshot(this.m_actionMachine)
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    // save this as the current action of the dozer
    const dozer = this.getMachineOwner()!
    if (!dozer.getAIUpdateInterface()) return StateReturnType.STATE_FAILURE
    const dozerAI = dozer.getAIUpdateInterface()!.getDozerAIInterface()!
    dozerAI.setCurrentTask(this.m_task)

    //
    // we have a machine within this state all it's own ...
    // note that during an onEnter, since the action machine is persistent, anytime we transition
    // into doing an action, we need to reset our state machine to do that action as it may
    // have been left in any state from the previous time we ran it
    //
    this.m_actionMachine.resetToDefaultState()

    return StateReturnType.STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    // save the current action of the dozer as none
    const dozer = this.getMachineOwner()!
    if (!dozer.getAIUpdateInterface()) return
    const dozerAI = dozer.getAIUpdateInterface()!.getDozerAIInterface()!
    dozerAI.setCurrentTask(DozerTask.DOZER_TASK_INVALID)
  }
}

/** Dozer primary going home state */
class DozerPrimaryGoingHomeState extends State {
  constructor(machine: StateMachine) { super(machine, 'DozerPrimaryGoingHomeState') }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override update(): StateReturnType { return StateReturnType.STATE_FAILURE }
}

/** The Dozer primary state machine */
export class DozerPrimaryStateMachine extends StateMachine {
  constructor(owner: Object | null) {
    super(owner, 'DozerPrimaryStateMachine')

    const idleConditions = [
      new StateConditionInfo(DozerPrimaryStateMachine.isBuildMostImportant, DOZER_PRIMARY_BUILD, null),
      new StateConditionInfo(DozerPrimaryStateMachine.isRepairMostImportant, DOZER_PRIMARY_REPAIR, null),
      new StateConditionInfo(DozerPrimaryStateMachine.isFortifyMostImportant, DOZER_PRIMARY_FORTIFY, null),
      new StateConditionInfo(null, 0, null), // keep last
    ]

    // order matters: first state is the default state.
    this.defineState(DOZER_PRIMARY_IDLE, new DozerPrimaryIdleState(this), INVALID_STATE_ID, INVALID_STATE_ID, idleConditions)
    this.defineState(DOZER_PRIMARY_BUILD, new DozerActionState(this, DozerTask.DOZER_TASK_BUILD), DOZER_PRIMARY_IDLE, DOZER_PRIMARY_IDLE)
    this.defineState(DOZER_PRIMARY_REPAIR, new DozerActionState(this, DozerTask.DOZER_TASK_REPAIR), DOZER_PRIMARY_IDLE, DOZER_PRIMARY_IDLE)
    this.defineState(DOZER_PRIMARY_FORTIFY, new DozerActionState(this, DozerTask.DOZER_TASK_FORTIFY), DOZER_PRIMARY_IDLE, DOZER_PRIMARY_IDLE)
    this.defineState(DOZER_PRIMARY_GO_HOME, new DozerPrimaryGoingHomeState(this), DOZER_PRIMARY_IDLE, DOZER_PRIMARY_IDLE)
  }

  override destroy(): void { super.destroy() }

  override crc(xfer: Xfer): void { super.crc(xfer) }

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)

    super.xfer(xfer)
  }

  override loadPostProcess(): void { super.loadPostProcess() }

  static isBuildMostImportant(thisState: State, userData: unknown): boolean {
    const dozer = thisState.getMachineOwner()!
    const ai = dozer.getAIUpdateInterface()
    if (!ai) return false
    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return false

    if (!ai.isIdle()) return false // busy doing something else

    // if the most important task is us then return true
    const task = dozerAI.getMostRecentCommand()
    return task === DozerTask.DOZER_TASK_BUILD
  }

  static isRepairMostImportant(thisState: State, userData: unknown): boolean {
    const dozer = thisState.getMachineOwner()!
    const ai = dozer.getAIUpdateInterface()
    if (!ai) return false
    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return false

    if (!ai.isIdle()) return false // busy doing something else

    // if the most important task is us then return true
    const task = dozerAI.getMostRecentCommand()
    return task === DozerTask.DOZER_TASK_REPAIR
  }

  static isFortifyMostImportant(thisState: State, userData: unknown): boolean {
    const dozer = thisState.getMachineOwner()!
    const ai = dozer.getAIUpdateInterface()
    if (!ai) return false
    const dozerAI = ai.getDozerAIInterface()
    if (!dozerAI) return false

    if (!ai.isIdle()) return false // busy doing something else

    // if the most important task is us then return true
    const task = dozerAI.getMostRecentCommand()
    return task === DozerTask.DOZER_TASK_FORTIFY
  }
}

/**
 * This is no longer a leaf behavior.  Someone else needs to combine this
 * with another major AIUpdate.  So provide an interface to satisfy the people
 * who look this up by name.
 */
export abstract class DozerAIInterface {
  abstract onDelete(): void

  /** get health to repair per second */
  abstract getRepairHealthPerSecond(): number
  /** how long till we're bored */
  abstract getBoredTime(): number
  /** when we're bored, we look this far away to do things */
  abstract getBoredRange(): number

  // methods to override for the dozer behaviors
  abstract construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null

  // get task information
  /** return task that was most recently issued */
  abstract getMostRecentCommand(): DozerTask
  /** is there a desire to do the requested task */
  abstract isTaskPending(task: DozerTask): boolean
  /** get target of task */
  abstract getTaskTarget(task: DozerTask): ObjectID
  /** is there any dozer task pending */
  abstract isAnyTaskPending(): boolean

  /** return the current task we're doing */
  abstract getCurrentTask(): DozerTask
  // the following should only be used from inside the Dozer state machine!
  // !!! *DO NOT CALL THIS AND SET THE TASK DIRECTLY TO AFFECT BEHAVIOR* !!! ///
  /** set the current task of the dozer */
  abstract setCurrentTask(task: DozerTask): void

  /** get whether or not this is a rebuild. */
  abstract getIsRebuild(): boolean

  // task actions
  /** set a desire to do the requested task */
  abstract newTask(task: DozerTask, target: Object | null): void
  /** cancel this task from the queue, if it's the current task the dozer will stop working on it */
  abstract cancelTask(task: DozerTask): void

  // internal methods to manage behavior from within the dozer state machine
  /** set a dozer task as successfully completed */
  abstract internalTaskComplete(task: DozerTask): void
  /** cancel this task from the dozer */
  abstract internalCancelTask(task: DozerTask): void
  /** this is called when tasks are cancelled or completed */
  abstract internalTaskCompleteOrCancelled(task: DozerTask): void

  /**
   * return a dock point for the action and task (if valid) ... note it can return null
   * if no point has been set for the combination of task and point
   */
  abstract getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null

  abstract setBuildSubTask(subTask: DozerBuildSubTask): void
  abstract getBuildSubTask(): DozerBuildSubTask

  // repairing
  abstract canAcceptNewRepair(obj: Object | null): boolean
  abstract createBridgeScaffolding(bridgeTower: Object | null): void
  abstract removeBridgeScaffolding(bridgeTower: Object | null): void

  abstract startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void
  abstract finishBuildingSound(): void
}

/** NOTE: If you edit module data you must do it in both the Dozer *AND* the Worker */
export class DozerAIUpdateModuleData extends AIUpdateModuleData {
  /** how many health points per second the dozer repairs at */
  m_repairHealthPercentPerSecond: number = 0
  /** after this many frames, a dozer will try to find something to do on its own */
  m_boredTime: number = 0
  /** range the dozers try to auto repair when they're bored */
  m_boredRange: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}
const dataFieldParse: readonly FieldParse[] = [
  ['RepairHealthPercentPerSecond', INI.parsePercentToReal, null, 'm_repairHealthPercentPerSecond'],
  ['BoredTime', INI.parseDurationReal, null, 'm_boredTime'],
  ['BoredRange', INI.parseReal, null, 'm_boredRange'],
]

const nk = new StaticNameKey('DozerAIUpdate')

/**
 * The Dozer AI Update interface.  Dozers are workers that are capable of building all the
 * structures available to a player, as well as repairing building, and fortifying
 * civilian structures
 */
export class DozerAIUpdate extends AIUpdateInterface implements DozerAIInterface {
  /** tasks we want to do indexed by DozerTask */
  m_task: DozerAIUpdate_DozerTaskInfo[] = Array.from({ length: DozerTask.DOZER_NUM_TASKS }, () => new DozerAIUpdate_DozerTaskInfo())
  /** the custom state machine for Dozer behavior */
  m_dozerMachine: DozerPrimaryStateMachine | null
  /** current task the dozer is attending to (if any) */
  m_currentTask: DozerTask
  /** sound is pulled from the object we are building! */
  m_buildingSound: AudioEventRTS = new AudioEventRTS()
  /** is this a rebuild of a previous building? */
  m_isRebuild: boolean = false
  /**
   * the following info array can be used if we want to have more complicated approaches
   * to our target depending on our task
   */
  m_dockPoint: DozerAIUpdate_DozerDockPointInfo[][] = Array.from({ length: DozerTask.DOZER_NUM_TASKS }, () =>
    Array.from({ length: DozerDockPoint.DOZER_NUM_DOCK_POINTS }, () => new DozerAIUpdate_DozerDockPointInfo()))
  /** for building and actually docking for the build */
  m_buildSubTask: DozerBuildSubTask

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    this.m_currentTask = DozerTask.DOZER_TASK_INVALID

    this.m_buildSubTask = DozerBuildSubTask.DOZER_SELECT_BUILD_DOCK_LOCATION // irrelevant, but I want non-garbage value

    //
    // initialize the dozer machine to null, we want to do this and create it during the update
    // implementation because at this point we don't have the object all setup
    //
    this.m_dozerMachine = null

    this.createMachines()
  }

  override destroy(): void {
    // delete our behavior state machine
    if (this.m_dozerMachine) this.m_dozerMachine.destroy()

    // no orders
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      this.m_task[i]!.m_targetObjectID = ObjectID.INVALID_ID
      this.m_task[i]!.m_taskOrderFrame = 0
    }

    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DozerAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getDozerAIUpdateModuleData(): DozerAIUpdateModuleData { return this.getModuleData() as DozerAIUpdateModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DozerAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DozerAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getDozerAIInterface(): DozerAIInterface | null { return this }

  /** return the current task we're doing */
  getCurrentTask(): DozerTask { return this.m_currentTask }
  /** set the current task of the dozer */
  setCurrentTask(task: DozerTask): void { this.m_currentTask = task }

  /** get whether or not this building is a rebuild. */
  getIsRebuild(): boolean { return this.m_isRebuild }

  setBuildSubTask(subTask: DozerBuildSubTask): void { this.m_buildSubTask = subTask }
  getBuildSubTask(): DozerBuildSubTask { return this.m_buildSubTask }

  /** Create any sub machines we need to do all our behavior */
  createMachines(): void {
    if (this.m_dozerMachine === null) {
      this.m_dozerMachine = new DozerPrimaryStateMachine(this.getObject())
      this.m_dozerMachine.initDefaultState()
    }
  }

  /** Create the bridge scaffolding if necessary for the bridge that is attached to this tower */
  createBridgeScaffolding(bridgeTower: Object | null): void {
    // sanity
    if (bridgeTower === null) return

    // get the bridge behavior interface from the bridge object that this tower is a part of
    const btbi = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(bridgeTower)
    if (btbi === null) return
    const bridgeObject = G.TheGameLogic!.findObjectByID(btbi.getBridgeID())
    if (bridgeObject === null) return
    const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridgeObject)
    if (bbi === null) return

    // tell the bridge to create scaffolding if necessary
    bbi.createScaffolding()
  }

  /** Remove the bridge scaffolding from the bridge object that is attached to this tower */
  removeBridgeScaffolding(bridgeTower: Object | null): void {
    // sanity
    if (bridgeTower === null) return

    // get the bridge behavior interface from the bridge object that this tower is a part of
    const btbi = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(bridgeTower)
    if (btbi === null) return
    const bridgeObject = G.TheGameLogic!.findObjectByID(btbi.getBridgeID())
    if (bridgeObject === null) return
    const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(bridgeObject)
    if (bbi === null) return

    // tell the bridge to end any scaffolding from repairing
    bbi.removeScaffolding()
  }

  /**
   * NOTE: Any changes to DozerAIUpdate you probably want to reflect and copy into
   * WorkerAIUpdate as well ... sigh
   */
  override update(): UpdateSleepTime {
    //
    // now that we're really executing we have all the necessary object modules in place to
    // correctly create a state machine and set the default state
    //
    this.createMachines()

    // extend the normal AI system
    super.update()

    // do nothing if we're dead
    ///@todo shouldn't this be at a higher level?
    if (this.getObject()!.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // get and validate our current task
    const currentTask = this.getCurrentTask()
    if (currentTask !== DozerTask.DOZER_TASK_INVALID) {
      const taskTarget = this.getTaskTarget(currentTask)
      const targetObject = G.TheGameLogic!.findObjectByID(taskTarget)
      let invalidTask = false

      // validate the task and the target
      if (currentTask === DozerTask.DOZER_TASK_REPAIR && !G.TheActionManager!.canRepairObject(this.getObject(), targetObject, this.getLastCommandSource())) {
        invalidTask = true
      }

      // cancel the task if it's now invalid
      if (invalidTask) this.cancelTask(currentTask)
    } else this.getObject()!.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL) // maybe go clear some mines, if I feel like it

    // run our own state machine
    this.m_dozerMachine!.updateStateMachine()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /**
   * The entry point of a construct command to the Dozer
   * !!! NOTE: If you modify this you must modify the worker too !!!
   */
  override construct(what: ThingTemplate | null, pos: Coord3D | null, angle: number, owningPlayer: Player | null, isRebuild: boolean): Object | null {
    // create our machines if they don't yet exist
    ///@todo make 'construct' a real AI command and you won't need a special case
    this.m_isRebuild = isRebuild

    this.createMachines()

    // sanity
    if (what === null || pos === null || owningPlayer === null) return null

    // if we're not rebuilding, we have a few checks to pass first for sanity
    if (!isRebuild) {
      // AI has weaker restriction on building
      const dozerIsAI = owningPlayer.getPlayerType() === PlayerType.PLAYER_COMPUTER
      if (dozerIsAI) {
        // Just build it.  The ai will validate, or cheat.  jba.
      } else {
        // make sure the player is capable of building this
        if (G.TheBuildAssistant!.canMakeUnit(this.getObject(), what) !== CanMakeType.CANMAKE_OK) return null

        // validate the the position to build at is valid
        const { TERRAIN_RESTRICTIONS, CLEAR_PATH, NO_OBJECT_OVERLAP, SHROUD_REVEALED } = BuildAssistant_LocalLegalToBuildOptions
        if (G.TheBuildAssistant!.isLocationLegalToBuild(pos, what, angle, TERRAIN_RESTRICTIONS | CLEAR_PATH | NO_OBJECT_OVERLAP | SHROUD_REVEALED,
          this.getObject(), null) !== LegalBuildCode.LBC_OK) return null
      }
    }

    //
    // what will our initial status bits be, it is important to do this early
    // before the hooks add/subtract power from a player are executed
    //
    const statusBits = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION).clone()
    if (isRebuild) statusBits.set(ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING)

    // create an object at the destination location
    const obj = G.TheThingFactory!.newObject(what, owningPlayer.getDefaultTeam(), statusBits)!

    // even though we haven't actually built anything yet, this keeps things tidy
    obj.setProducer(this.getObject())
    obj.setBuilder(this.getObject())

    // take the required money away from the player
    if (!isRebuild) {
      const money = owningPlayer.getMoney()!

      money.withdraw(what.calcCostToBuild(owningPlayer) >>> 0)
    }

    // initialize object
    obj.setPosition(pos)
    obj.setOrientation(angle)

    // Flatten the terrain underneath the object, then adjust to the flattened height. jba.
    G.TheTerrainLogic!.flattenTerrain(obj)
    const adjustedPos = pos.clone()
    adjustedPos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
    obj.setPosition(adjustedPos)

    // Note - very important that we add to map AFTER we flatten terrain. jba.
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(obj)
    // "callback" event for structure created (note that it's not yet "complete")
    owningPlayer.onStructureCreated(this.getObject(), obj)

    // set a construction percent for the new object to zero and a status for under construction
    obj.setConstructionPercent(0)

    // newly constructed objects start at one hit point
    const body = obj.getBodyModule()!
    body.internalChangeHealth(fround(-body.getHealth() + 1))

    // set the model action state to awaiting construction
    obj.clearAndSetModelConditionFlags(
      MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_PARTIALLY_CONSTRUCTED, ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED),
      MAKE_MODELCONDITION_MASK(ModelConditionFlagType.MODELCONDITION_AWAITING_CONSTRUCTION),
    )

    // we have a construction pending
    this.newTask(DozerTask.DOZER_TASK_BUILD, obj)

    return obj
  }

  /** Given our current task and repair target, can we accept this as a new repair target */
  canAcceptNewRepair(obj: Object | null): boolean {
    // sanity
    if (obj === null) return false

    // if we're not repairing right now, we don't have any accept restrictions
    if (this.getCurrentTask() !== DozerTask.DOZER_TASK_REPAIR) return true

    // get current repair target
    const currentRepair = G.TheGameLogic!.findObjectByID(this.m_task[DozerTask.DOZER_TASK_REPAIR]!.m_targetObjectID)

    if (currentRepair) {
      // check for same object
      if (currentRepair === obj) return false

      // check for repairing any tower on the same bridge
      if (currentRepair.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) && obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) {
        const currentTowerInterface = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(currentRepair)
        const newTowerInterface = BridgeTowerBehavior.getBridgeTowerBehaviorInterfaceFromObject(obj)

        // sanity
        if (currentTowerInterface === null || newTowerInterface === null) return false

        // if they are part of the same bridge, ignore this repair command
        if (currentTowerInterface.getBridgeID() === newTowerInterface.getBridgeID()) return false
      }
    }

    // all is well
    return true
  }

  /** Issue an order for the Dozer to go repair the target 'obj' */
  override privateRepair(obj: Object | null, cmdSource: CommandSourceType): void {
    const dozer = this.getObject()!

    // if we are already repairing this target do nothing
    if (!this.canAcceptNewRepair(obj)) return

    // sanity, if we can't repair the object then get out of there
    if (!G.TheActionManager!.canRepairObject(dozer, obj, cmdSource)) return

    // if this object is already actively being repaired by another dozertype we won't also try to go repair it
    const currentRepairer = obj!.getSoleHealingBenefactor()
    if (currentRepairer !== ObjectID.INVALID_ID && currentRepairer !== dozer.getID()) return

    // start the new task
    this.newTask(DozerTask.DOZER_TASK_REPAIR, obj)
  }

  /** Resume construction on a building */
  override privateResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void {
    // sanity
    if (obj === null) return

    // make sure we can resume construction on this
    if (!G.TheActionManager!.canResumeConstructionOf(this.getObject(), obj, cmdSource)) return

    // start the new task for construction
    this.newTask(DozerTask.DOZER_TASK_BUILD, obj)
  }

  static findGoodBuildOrRepairPosition(me: Object, target: Object, positionOut: Coord3D): boolean {
    // The place we go to build or repair is the closest spot from us to them
    const ourPosition = me.getPosition()!
    const theirPosition = target.getPosition()!

    const bestPosition = theirPosition.clone() // This answer is the best, as it includes findPositionAround
    const workingPosition = theirPosition.clone() // But if findPositionAround fails, we need to say something.

    const offset = new Vector3(fround(ourPosition.x - theirPosition.x), fround(ourPosition.y - theirPosition.y), fround(ourPosition.z - theirPosition.z))
    offset.Normalize()
    // This scaler makes FindPositionAround bias towards our side
    offset.timesEquals(fround(target.getGeometryInfo().getMajorRadius() / 2))

    workingPosition.x = fround(workingPosition.x + offset.X)
    workingPosition.y = fround(workingPosition.y + offset.Y)
    workingPosition.z = fround(workingPosition.z + offset.Z)

    // this is a little cheesy... the idea is that we can only choose a location that is pretty close
    // in z to the desired one. this prevents us from choosing a space at the bottom of a cliff when
    // the space we want is at the top of the cliff. ideally we should do a funky terrain-zone compare
    // but that isn't well-exposed... (srj)
    const MAX_Z_DELTA = 10

    const fpOptions = new FindPositionOptions()
    fpOptions.minRadius = 0
    fpOptions.maxRadius = 100
    fpOptions.sourceToPathToDest = me // This makes it find a place forWhom can get to.
    if (!me.isUsingAirborneLocomotor()) fpOptions.maxZDelta = MAX_Z_DELTA
    if (me.isUsingAirborneLocomotor()) fpOptions.ignoreObject = target // Flyers can ignore stuff, so they can approach right over the target if they want.

    const spotFound = G.ThePartitionManager!.findPositionAround(workingPosition, fpOptions, bestPosition)

    positionOut.set(spotFound ? bestPosition : workingPosition)

    return spotFound
  }

  static findGoodBuildOrRepairPositionAndTarget(me: Object, target: Object, positionOut: Coord3D): Object | null {
    if (target.isKindOf(KindOfType.KINDOF_BRIDGE)) {
      const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(target)
      if (bbi) {
        const ai = me.getAI()!

        // have to repair at a tower.
        let bestDistSqr = fround(1e10)
        let bestTower: Object | null = null
        const tmp = new Coord3D()
        for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) {
          const tower = G.TheGameLogic!.findObjectByID(bbi.getTowerID(i as BridgeTowerType))
          if (tower) {
            const found = DozerAIUpdate.findGoodBuildOrRepairPosition(me, tower, tmp)
            // do isPathAvail against the result of this, NOT the tower pos,
            // since towers are often in cliff cells.
            if (found && ai.isPathAvailable(tmp)) {
              const thisDistSqr = fround(sqr(fround(me.getPosition()!.x - tmp.x)) + sqr(fround(me.getPosition()!.y - tmp.y)))
              if (thisDistSqr < bestDistSqr) {
                positionOut.set(tmp)
                bestDistSqr = thisDistSqr
                bestTower = tower
              }
            }
          }
        }
        return bestTower
      }
    }

    DozerAIUpdate.findGoodBuildOrRepairPosition(me, target, positionOut)
    return target
  }

  /** Issue and order to the dozer */
  newTask(task: DozerTask, target: Object | null): void {
    // sanity
    if (target === null) return

    //
    // special check for the build task, we should never be given more than one of them ...
    // for the other tasks we just forget what we were doing and the new target takes
    // precedence for the task
    //
    if (task === DozerTask.DOZER_TASK_BUILD || task === DozerTask.DOZER_TASK_REPAIR) {
      // handle getting two tasks
      if (this.isTaskPending(task)) this.cancelTask(task)

      // get our object
      const me = this.getObject()!

      const position = new Coord3D()
      target = DozerAIUpdate.findGoodBuildOrRepairPositionAndTarget(me, target, position)
      if (target === null) return // could happen for some bridges

      //
      // for building, we say that even "thinking" about building or rebuilding an object
      // sets us as the current builder of that object.  this allows any dozers that are
      // ordered later to resume construction on something to see that somebody is already taking
      // care of it and then they won't be even try to resume a build since we don't allow
      // multiple dozers/workers to double up on construction efforts
      //
      if (task === DozerTask.DOZER_TASK_BUILD) target.setBuilder(me)

      const dockPoint = this.m_dockPoint[task]!
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_START]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_START]!.location.set(position)
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_ACTION]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_ACTION]!.location.set(position)
      const offset = new Coord3D(fround(position.x - target.getPosition()!.x), fround(position.y - target.getPosition()!.y), 0)
      offset.normalize()
      offset.scale(fround(5 * PATHFIND_CELL_SIZE_F))
      position.add(offset) // move away from the dock point at the end of build.
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_END]!.valid = true
      dockPoint[DozerDockPoint.DOZER_DOCK_POINT_END]!.location.set(position)
    }

    // set the new task target and the frame in which we got this order
    this.m_task[task]!.m_targetObjectID = target.getID()
    this.m_task[task]!.m_taskOrderFrame = G.TheGameLogic!.getFrame()

    // reset the dozer behavior so that it can re-evaluate which task to continue working on
    this.m_dozerMachine!.resetToDefaultState()
  }

  /**
   * Cancel a task and reset the dozer behavior state machine so that it can
   * re-evaluate what it wants to do if it was working on the task being
   * cancelled
   */
  cancelTask(task: DozerTask): void {
    // clear the order
    this.internalCancelTask(task)

    // reset the machine to we can re-evaluate what we want to do
    this.m_dozerMachine!.resetToDefaultState()
  }

  /** Is there a given task waiting to be done */
  isTaskPending(task: DozerTask): boolean {
    return this.m_task[task]!.m_targetObjectID !== 0
  }

  /** Is there any task pending */
  isAnyTaskPending(): boolean {
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) if (this.isTaskPending(i as DozerTask)) return true

    return false
  }

  /** Get the target object of a given task */
  getTaskTarget(task: DozerTask): ObjectID {
    return this.m_task[task]!.m_targetObjectID
  }

  /** Set a task as successfully completed */
  internalTaskComplete(task: DozerTask): void {
    // call the single method that gets called for completing and canceling tasks
    this.internalTaskCompleteOrCancelled(task)

    // remove the info for this task
    this.m_task[task]!.m_targetObjectID = ObjectID.INVALID_ID
    this.m_task[task]!.m_taskOrderFrame = 0

    // remove dock point info for this task
    for (let i = 0; i < DozerDockPoint.DOZER_NUM_DOCK_POINTS; i++) this.m_dockPoint[task]![i]!.valid = false
  }

  /**
   * Clear a task from the Dozer for consideration, we can use this when a goal object becomes
   * invalid/destroyed etc.
   */
  internalCancelTask(task: DozerTask): void {
    if (task < 0 || task >= DozerTask.DOZER_NUM_TASKS) return // DAMNIT!  You CANNOT assert and then not handle the damn error!  The.  Code.  Must.  Not.  Crash.

    // call the single method that gets called for completing and canceling tasks
    this.internalTaskCompleteOrCancelled(task)

    // remove the info for this task
    this.m_task[task]!.m_targetObjectID = ObjectID.INVALID_ID
    this.m_task[task]!.m_taskOrderFrame = 0

    // remove dock point info for this task
    for (let i = 0; i < DozerDockPoint.DOZER_NUM_DOCK_POINTS; i++) this.m_dockPoint[task]![i]!.valid = false

    // stop the dozer from moving
    const ai = this.getObject()!.getAIUpdateInterface()!
    ai.aiIdle(CommandSourceType.CMD_FROM_AI)
  }

  /** This method is called whenever a task is completed *OR* cancelled */
  internalTaskCompleteOrCancelled(task: DozerTask): void {
    switch (task) {
      case DozerTask.DOZER_TASK_INVALID:
        break // do nothing, this is really no task

      case DozerTask.DOZER_TASK_BUILD:
        // the builder is no longer actively building something
        this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

        // And the thing we were working on is no longer being actively built
        ///@todo This would be correct except that we don't have idle crane animations and it is December.
        break

      case DozerTask.DOZER_TASK_REPAIR:
        // the builder is no longer actively repairing something
        this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)
        break

      case DozerTask.DOZER_TASK_FORTIFY:
        break
    }
  }

  /** If we were building something, kill the active-construction flag on it */
  override onDelete(): void {
    // cancel any of the tasks we had queued up
    for (let i: number = DozerTask.DOZER_TASK_FIRST; i < DozerTask.DOZER_NUM_TASKS; ++i) if (this.isTaskPending(i as DozerTask)) this.cancelTask(i as DozerTask)

    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      const goalObject = G.TheGameLogic!.findObjectByID(this.m_task[i]!.m_targetObjectID)
      if (goalObject !== null) goalObject.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_BEING_CONSTRUCTED)
    }
  }

  /** Get the most recently issued task */
  getMostRecentCommand(): DozerTask {
    let mostRecentTask: DozerTask = DozerTask.DOZER_TASK_INVALID
    let mostRecentFrame = 0

    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      if (this.isTaskPending(i as DozerTask)) {
        if (this.m_task[i]!.m_taskOrderFrame > mostRecentFrame) {
          mostRecentTask = i as DozerTask
          mostRecentFrame = this.m_task[i]!.m_taskOrderFrame
        }
      }
    }

    return mostRecentTask
  }

  getDockPoint(task: DozerTask, point: DozerDockPoint): Coord3D | null {
    // sanity
    if (task < 0 || task >= DozerTask.DOZER_NUM_TASKS) return null

    // sanity
    if (point < 0 || point >= DozerDockPoint.DOZER_NUM_DOCK_POINTS) return null

    // if the point has been set (is valid) then return it
    if (this.m_dockPoint[task]![point]!.valid) return this.m_dockPoint[task]![point]!.location

    // no valid point has been set for this dock point on this task
    return null
  }

  getRepairHealthPerSecond(): number {
    return this.getDozerAIUpdateModuleData().m_repairHealthPercentPerSecond
  }

  getBoredTime(): number {
    return this.getDozerAIUpdateModuleData().m_boredTime
  }

  getBoredRange(): number {
    if (this.getObject()!.getControllingPlayer() && this.getObject()!.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      return fround(G.TheAI!.getAiData()!.m_aiDozerBoredRadiusModifier * this.getDozerAIUpdateModuleData().m_boredRange)
    }
    return this.getDozerAIUpdateModuleData().m_boredRange
  }

  /**
   * This is overridden so that if a player issues a command the dozer
   * can exit the internal state machine and do whatever the player says
   */
  override aiDoCommand(parms: AICommandParms): void {
    //
    // anytime we get a command, just remove any model condition that has us actively building
    // if we need to show that, that bit will be set anyway again during the build process
    //
    this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ACTIVELY_CONSTRUCTING)

    if (!this.isAllowedToRespondToAiCommands(parms)) return

    // if we haven't made the dozer machine yet, do so now
    this.createMachines()

    switch (parms.m_cmd) {
      case AICommandType.AICMD_MOVE_AWAY_FROM_UNIT: {
        const otherObj = parms.m_obj
        let otherIsDozer = false
        if (otherObj) otherIsDozer = otherObj.isKindOf(KindOfType.KINDOF_DOZER)
        // We only want to do this if we aren't busy doing dozer things. jba.
        // Or if the other guy is a dozer too.
        if (!otherIsDozer && this.getCurrentTask() !== DozerTask.DOZER_TASK_INVALID) return // just ignore it.  jba.
        // issue the command
        super.aiDoCommand(parms)
        break
      }

      case AICommandType.AICMD_REPAIR:
        // if we have no task right now, go idle so we can immediately respond to this
        if (this.getCurrentTask() === DozerTask.DOZER_TASK_INVALID) this.aiIdle(CommandSourceType.CMD_FROM_AI)

        // do the repair
        this.privateRepair(parms.m_obj, parms.m_cmdSource)
        break

      case AICommandType.AICMD_RESUME_CONSTRUCTION:
        // if we have no task right now, go idle so we can immediately respond to this
        if (this.getCurrentTask() === DozerTask.DOZER_TASK_INVALID) this.aiIdle(CommandSourceType.CMD_FROM_AI)

        // do the command
        this.privateResumeConstruction(parms.m_obj, parms.m_cmdSource)
        break

      default:
        // if this is from the player, cancel our current task
        if (parms.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER && this.getCurrentTask() !== DozerTask.DOZER_TASK_INVALID) this.cancelTask(this.getCurrentTask())

        // issue the command
        super.aiDoCommand(parms)

        // when a player issues commands, this will cause the dozer to re-evaluate what it's doing
        if (parms.m_cmdSource === CommandSourceType.CMD_FROM_PLAYER) this.m_dozerMachine!.resetToDefaultState()
        break
    }
  }

  startBuildingSound(sound: AudioEventRTS | null, constructionSiteID: ObjectID): void {
    this.m_buildingSound.set(sound!)
    this.m_buildingSound.setObjectID(constructionSiteID)
    this.m_buildingSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_buildingSound))
  }

  finishBuildingSound(): void {
    G.TheAudio!.removeAudioEvent(this.m_buildingSound.getPlayingHandle())
  }

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    const numTasks = ref<number>(DozerTask.DOZER_NUM_TASKS)
    xfer.xferInt(numTasks)
    if (numTasks.value !== DozerTask.DOZER_NUM_TASKS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      xfer.xferObjectID(refTo(this.m_task[i]!, 'm_targetObjectID'))
      xfer.xferUnsignedInt(refTo(this.m_task[i]!, 'm_taskOrderFrame'))
    }
    xfer.xferSnapshot(this.m_dozerMachine)
    xfer.xferUser_Ref(refTo(this, 'm_currentTask'), XferType.Enum)

    const dockPoints = ref<number>(DozerDockPoint.DOZER_NUM_DOCK_POINTS)
    xfer.xferInt(dockPoints)
    if (dockPoints.value !== DozerDockPoint.DOZER_NUM_DOCK_POINTS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < DozerTask.DOZER_NUM_TASKS; i++) {
      for (let j = 0; j < DozerDockPoint.DOZER_NUM_DOCK_POINTS; j++) {
        xfer.xferBool(refTo(this.m_dockPoint[i]![j]!, 'valid'))
        xfer.xferCoord3D(this.m_dockPoint[i]![j]!.location)
      }
    }
    xfer.xferUser_Ref(refTo(this, 'm_buildSubTask'), XferType.Enum)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}

export class DozerAIUpdate_DozerTaskInfo {
  /** target object ID of task */
  m_targetObjectID: ObjectID = ObjectID.INVALID_ID
  /** logic frame we decided we wanted to do this task */
  m_taskOrderFrame: number = 0
}

export class DozerAIUpdate_DozerDockPointInfo {
  /** this point has been set and is valid */
  valid: boolean = false
  /** WORLD location */
  location: Coord3D = new Coord3D()
}
