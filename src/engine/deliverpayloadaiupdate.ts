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

// Translated to TypeScript and changed: DeliverPayloadAIUpdate.cpp and DeliverPayloadAIUpdate.h.

import {
  type AICommandParms, AIFreeToExitType, AIStateMachine, AIStateType, AIUpdateInterface, AIUpdateModuleData, APPROACH, CLEAN_UP, CONSIDER_NEW_APPROACH, CommandSourceType, Coord3D, DELIVERING,
  DeliverPayloadAIUpdate_DiveState, DistanceCalculationType, FXList, type FieldParse, G, GameLogicRandomValueReal, type GenerateMinefieldBehavior, HEAD_OFF_MAP, INI, INVALID_STATE_ID,
  ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, PhysicsTurningType, REAL_TO_INT_CEIL, RECOVER_FROM_OFF_MAP, RadiusDecal,
  RadiusDecalTemplate, type Ref, Region3D, type SmartBombTargetHomingUpdate, State, StateConditionInfo, type StateExitType, StateMachine, StateReturnType, StaticNameKey, TheWeaponSlotTypeNamesLookupList,
  type Thing, type ThingTemplate, UpdateSleepTime, WWMath, WeaponLockType, type WeaponSlotType, type WeaponTemplate, type Xfer, XferMode, XferType, format, ref, refTo, sqr, RTS, Pro,
} from './all.ts'

const fround = Math.fround

const { AI_IDLE, AI_MOVE_TO } = AIStateType
const { CMD_FROM_AI } = CommandSourceType
const { DIVESTATE_PREDIVE, DIVESTATE_DIVING, DIVESTATE_POSTDIVE } = DeliverPayloadAIUpdate_DiveState
const { FROM_CENTER_2D, FROM_CENTER_3D } = DistanceCalculationType
const { MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING } = ModelConditionFlagType
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType

const nk = new StaticNameKey('DeliverPayloadAIUpdate')
const key_GenerateMinefieldBehavior = new StaticNameKey('GenerateMinefieldBehavior')
const key_SmartBombTargetHomingUpdate = new StaticNameKey('SmartBombTargetHomingUpdate')

/** Of functions that run each frame. */
const mapRegion = new Region3D()
const strafeVelocity = new Coord3D()
const backwards = new Coord3D()
const strafePoint = new Coord3D()
const currentDirection = new Coord3D()
const dropPos = new Coord3D()
const dropForce = new Coord3D()
const bonePos = [new Coord3D()]

export class DeliverPayloadStateMachine extends StateMachine {
  constructor(owner: Object | null) {
    super(owner, 'DeliverPayloadStateMachine')

    const considerConditions = [new StateConditionInfo(DeliverPayloadStateMachine.isOffMap, RECOVER_FROM_OFF_MAP, null)]

    // order matters: first state is the default state.
    this.defineState(APPROACH, new ApproachState(this), DELIVERING, CONSIDER_NEW_APPROACH)
    this.defineState(DELIVERING, new DeliveringState(this), HEAD_OFF_MAP, CONSIDER_NEW_APPROACH)
    this.defineState(CONSIDER_NEW_APPROACH, new ConsiderNewApproachState(this), APPROACH, HEAD_OFF_MAP, considerConditions)
    this.defineState(RECOVER_FROM_OFF_MAP, new RecoverFromOffMapState(this), APPROACH, APPROACH)
    this.defineState(HEAD_OFF_MAP, new HeadOffMapState(this), CLEAN_UP, CLEAN_UP)
    this.defineState(CLEAN_UP, new CleanUpState(this), INVALID_STATE_ID, INVALID_STATE_ID)
  }

  static isOffMap(thisState: State | null, userData: unknown): boolean {
    const owner = thisState!.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return true
    return ai.isOffMap()
  }

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)

    super.xfer(xfer)
  }
}

/** Approaching the drop zone */
export class ApproachState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'ApproachState') }

  /** Give the move command */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE
    if (ai.isAiInDeadState()) return STATE_FAILURE
    ai.aiMoveToPosition(ai.getMoveToPos(), CMD_FROM_AI)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    if (ai.isAiInDeadState()) return STATE_FAILURE

    if (ai.isCloseEnoughToTarget()) return STATE_SUCCESS

    if (ai.getAIStateType() !== AI_MOVE_TO) {
      // Because something outside us has told us to IDLE, so geez, ignore it and try our approach again
      if (!RTS.GENERALS && ai.getAIStateType() === AI_IDLE) return STATE_FAILURE
      else ai.aiMoveToPosition(ai.getMoveToPos(), CMD_FROM_AI)
    }

    return STATE_CONTINUE
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}
}

/** Kickin' stuff out the door */
export class DeliveringState extends State {
  m_dropDelayLeft: number = 0
  m_didOpen: boolean = false

  constructor(machine: StateMachine | null) { super(machine, 'DeliveringState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_dropDelayLeft'))
    xfer.xferBool(refTo(this, 'm_didOpen'))
  }

  override loadPostProcess(): void {}

  /** Open the pod bay doors, Hal */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    // for now, this assumes at most one door
    owner.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_CLOSING, MODELCONDITION_DOOR_1_OPENING)
    this.m_dropDelayLeft = ai.getDoorDelay()
    this.m_didOpen = false
    return STATE_CONTINUE
  }

  /** Kick a dude out every so often */
  override update(): StateReturnType {
    if (this.m_dropDelayLeft > 0) {
      --this.m_dropDelayLeft
      return STATE_CONTINUE
    }

    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    ai.friend_setFreeToExit(true)

    this.m_didOpen = true
    this.m_dropDelayLeft = ai.getDropDelay()

    if (!ai.isCloseEnoughToTarget()) return STATE_FAILURE

    const data = ai.getData()
    const items = owner.getContain() ? owner.getContain()!.getContainedItemsList() : null
    if ((!items || !items.length) && ai.getVisibleItemsDelivered() === data.m_visibleNumBones) {
      // We are out of payload to drop AND our visible payload is empty. It's possible for deliverers to
      // have one or the other or even both.
      return STATE_SUCCESS
    }

    // Handle contained payload delivery.
    if (items) {
      // While there is visible payload left, the list can be empty. The C++ takes its first item all the same: NULL, and without a weapon to fire that ends the game.
      const item = items[0]!

      if (ai.isFireWeapon()) {
        const pos = dropPos.set(ai.getTargetPos())
        pos.x = fround(pos.x + ai.getDropOffset().x)
        pos.y = fround(pos.y + ai.getDropOffset().y)
        pos.z = fround(pos.z + ai.getDropOffset().z)
        owner.fireCurrentWeapon_Coord3D(pos)
        G.TheGameLogic!.destroyObject(item)
      } else {
        const itemAI = item.getAIUpdateInterface()
        if (itemAI) itemAI.aiExit(null, CMD_FROM_AI)
        const pos = dropPos.set(item.getPosition()!)

        const variance = ai.getDropVariance()
        if (variance.x > 0) pos.x = fround(pos.x + GameLogicRandomValueReal(-variance.x, variance.x))
        if (variance.y > 0) pos.y = fround(pos.y + GameLogicRandomValueReal(-variance.y, variance.y))
        if (variance.z > 0) pos.z = fround(pos.z + GameLogicRandomValueReal(-variance.z, variance.z))

        pos.x = fround(pos.x + ai.getDropOffset().x)
        pos.y = fround(pos.y + ai.getDropOffset().y)
        pos.z = fround(pos.z + ai.getDropOffset().z)
        item.setPosition(pos)

        const contain = item.getContain()
        if (data.m_isParachuteDirectly && contain) {
          contain.setOverrideDestination(ai.getTargetPos()) // go for the direct hit
        } else if (itemAI) {
          // This will most likely be ignored, as the item is still in the transport, and therefore Held.
          itemAI.aiMoveToPosition(ai.getMoveToPos(), CMD_FROM_AI)
        }

        const mfb = item.findUpdateModule(key_GenerateMinefieldBehavior.key()) as GenerateMinefieldBehavior | null
        if (mfb) mfb.setMinefieldTarget(ai.getMoveToPos())

        const smthu = item.findUpdateModule(key_SmartBombTargetHomingUpdate.key()) as SmartBombTargetHomingUpdate | null
        if (smthu) smthu.SetTargetPosition(ai.getMoveToPos())

        if (data.m_inheritTransportVelocity) {
          const velocity = dropForce.set(owner.getPhysics()!.getVelocity()!)
          item.getPhysics()!.applyForce(velocity)
        }
      }
    }

    // Handle visible payload delivery.
    if (ai.getVisibleItemsDelivered() < data.m_visibleNumBones) {
      let attemptDrops = data.m_visibleItemsDroppedPerInterval
      const draw = owner.getDrawable()
      let updateSubObjects = false
      while (attemptDrops && ai.getVisibleItemsDelivered() < data.m_visibleNumBones) {
        // Drop an item!
        if (draw) {
          // First hide the subobject as it becomes the delivered payload.
          if (data.m_visibleSubObjectName !== '') {
            draw.showSubObject(format('%s%02d', data.m_visibleSubObjectName, ai.getVisibleItemsDelivered() + 1), false)
            updateSubObjects = true
          }

          // Second, create the subobject for real
          if (data.m_visiblePayloadTemplateName !== '') {
            const thing = G.TheThingFactory!.findTemplate(data.m_visiblePayloadTemplateName)
            const payload = G.TheThingFactory!.newObject(thing, owner.getControllingPlayer()!.getDefaultTeam())

            if (payload) {
              payload.setProducer(owner)

              if (data.m_visibleDropBoneName !== '') {
                const pos = bonePos[0]!
                if (draw.getPristineBonePositions(data.m_visibleDropBoneName, ai.getVisibleItemsDelivered() + 1, bonePos, null, 1) > 0) {
                  draw.convertBonePosToWorldPos(pos, null, pos, null)
                  payload.setPosition(pos)
                } else {
                  payload.setPosition(owner.getPosition())
                }
              } else {
                payload.setPosition(owner.getPosition())
              }
              payload.setOrientation(owner.getOrientation())

              // If we want the payload to inherit the transport's velocity, do so now.
              if (data.m_inheritTransportVelocity) {
                const startingForce = dropForce.set(owner.getPhysics()!.getVelocity()!)
                startingForce.scale(payload.getPhysics()!.getMass())
                payload.getPhysics()!.applyMotiveForce(startingForce)

                const backPosition = dropPos.set(owner.getPhysics()!.getVelocity()!)
                backPosition.scale(-1)
                backPosition.add(payload.getPosition()!)
                payload.setPosition(backPosition)
              }

              // Are we firing a missile?
              let projectileFired = false
              for (const u of payload.getBehaviorModules()) {
                const pui = u.getProjectileUpdateInterface()
                if (pui) {
                  // Missile!
                  const weaponTemplate = data.m_visiblePayloadWeaponTemplate
                  if (!weaponTemplate) break
                  const v = owner.getVeterancyLevel()
                  pui.projectileFireAtObjectOrPosition(null, ai.getTargetPos(), weaponTemplate, weaponTemplate.getProjectileExhaust(v))
                  projectileFired = true
                  break
                }
              }

              // If not, are we dropping a bomb?
              if (!projectileFired) {
                // If the payload needs to pitch, do so now.
                if (data.m_exitPitchRate !== 0) {
                  const pitchRate = fround(payload.getPhysics()!.getCenterOfMassOffset() * data.m_exitPitchRate)
                  payload.getPhysics()!.setPitchRate(pitchRate)
                }

                // If payload can move independently, order the move. A lot of bombs don't have locomotors,
                // in which case the "start move sound" is played, but nothing else actually happens.
                if (payload.getAIUpdateInterface()) payload.getAIUpdateInterface()!.aiMoveToPosition(ai.getMoveToPos(), CMD_FROM_AI)
              }
            }
          }
        }

        // Update the counters
        attemptDrops--
        ai.setVisibleItemsDelivered(ai.getVisibleItemsDelivered() + 1)
      }
      if (updateSubObjects) draw!.updateSubObjects()
    }

    return STATE_CONTINUE
  }

  /** Close the doors */
  override onExit(status: StateExitType): void {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (ai) ai.friend_setFreeToExit(false)

    // for now, this assumes at most one door
    owner.clearAndSetModelConditionState(MODELCONDITION_DOOR_1_OPENING, MODELCONDITION_DOOR_1_CLOSING)
  }
}

/** Should I try again?  Has own data to keep track. */
export class ConsiderNewApproachState extends State {
  m_numberEntriesToState: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'ConsiderNewApproachState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferInt(refTo(this, 'm_numberEntriesToState'))
  }

  override loadPostProcess(): void {}

  /** Increment local counter o' futility */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    ++this.m_numberEntriesToState

    if (this.m_numberEntriesToState > ai.getMaxNumberAttempts()) return STATE_FAILURE

    // ok, play some games here... the pathfinder is pretty dumb about things with big turning radii,
    // so we have to force the issue here... basically, estimate our necessary turning radius
    // based on loco values, move off far enough so we can turn, then head back. (if we just say
    // "head back directly", the code will just keep turning in circles, not realizing that our
    // turning radius is too large for that ever to work.)
    const minTurnRadius = ai.calcMinTurnRadius(null)

    // how far is "far enough"? we must be at least 2*radius dist away from our target.
    // (we add a little fudge since we may not be able to travel our max speed while
    // turning.)
    const DIST_FUDGE = fround(2.2)
    const minReApproachDist = fround(minTurnRadius * DIST_FUDGE)

    const dir = owner.getUnitDirectionVector2D()!

    const reApproachPoint = new Coord3D()
    reApproachPoint.x = fround(owner.getPosition()!.x + fround(dir.x * minReApproachDist))
    reApproachPoint.y = fround(owner.getPosition()!.y + fround(dir.y * minReApproachDist))
    reApproachPoint.z = 0 // yeah, yeah, should be terrainpos, but doesn't really matter here...

    ai.aiMoveToPosition(reApproachPoint, CMD_FROM_AI)

    // we allow these guys to go to invalid (ie, off-map) positions
    ai.getCurLocomotor()!.setAllowInvalidPosition(true)

    return STATE_CONTINUE
  }

  /** Success if we should try again, failure if we should give up */
  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    // stay in this state 'till we reach our goal.
    if (ai.getAIStateType() !== AI_MOVE_TO) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return

    // "go back to normal", says the original, and yet allows it again.
    ai.getCurLocomotor()!.setAllowInvalidPosition(true)
  }
}

export class RecoverFromOffMapState extends State {
  m_reEntryFrame: number = 0

  constructor(machine: StateMachine | null) { super(machine, 'RecoverFromOffMapState') }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferUnsignedInt(refTo(this, 'm_reEntryFrame'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    // have him hold in place, if possible.
    ai.aiMoveToPosition(owner.getPosition(), CMD_FROM_AI)

    // a little cheesy... make a delay based on turn-radius time to simulate offscreen
    // maneuvering.
    const timeToTravelThatDist = ref(0)
    ai.calcMinTurnRadius(timeToTravelThatDist)
    this.m_reEntryFrame = (G.TheGameLogic!.getFrame() + REAL_TO_INT_CEIL(timeToTravelThatDist.value)) >>> 0

    // kill its momentum
    const physics = owner.getPhysics()!
    physics.resetDynamicPhysics()

    G.ThePartitionManager!.unRegisterObject(owner)
    if (owner.getDrawable()) owner.getDrawable()!.setDrawableHidden(true)

    return STATE_CONTINUE
  }

  /** Success if we should try again, failure if we should give up */
  override update(): StateReturnType {
    if (G.TheGameLogic!.getFrame() < this.m_reEntryFrame) return STATE_CONTINUE

    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    G.ThePartitionManager!.registerObject(owner)
    if (owner.getDrawable()) owner.getDrawable()!.setDrawableHidden(false)

    const enterCoord = G.TheTerrainLogic!.findClosestEdgePoint(owner.getPosition())
    if (owner.isAboveTerrain()) enterCoord.z = owner.getPosition()!.z
    owner.setPosition(enterCoord)

    const enterAngle = WWMath.Atan2(fround(ai.getMoveToPos().y - enterCoord.y), fround(ai.getMoveToPos().x - enterCoord.x))
    owner.setOrientation(enterAngle)

    const physics = owner.getPhysics()!
    physics.resetDynamicPhysics()

    return STATE_SUCCESS
  }
}

/** I'm outta here */
export class HeadOffMapState extends State {
  facingDirectionUponDelivery: Coord3D = new Coord3D()

  constructor(machine: StateMachine | null) { super(machine, 'HeadOffMapState') }

  /** Give move order out of town */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    ai.killDeliveryDecal()

    // this makes delivery unit pop away like a bubble...
    if (ai.getData().m_selfDestructObject) {
      G.TheGameLogic!.destroyObject(owner)
      return STATE_CONTINUE
    }

    // just keep moving straight ahead till we exit the map.
    const exitCoord = owner.getPosition()!.clone()
    const dir = owner.getUnitDirectionVector2D()!

    const terrainExtent = new Region3D()
    G.TheTerrainLogic!.getExtent(terrainExtent)
    const FUDGE = fround(1.2)
    const HUGE_DIST = fround(FUDGE * WWMath.Sqrt(fround(sqr(fround(terrainExtent.hi.x - terrainExtent.lo.x)) + sqr(fround(terrainExtent.hi.y - terrainExtent.lo.y)))))

    exitCoord.x = fround(exitCoord.x + fround(dir.x * HUGE_DIST))
    exitCoord.y = fround(exitCoord.y + fround(dir.y * HUGE_DIST))

    ai.getCurLocomotor()!.setAllowInvalidPosition(true)
    ai.getCurLocomotor()!.setUltraAccurate(true) // set ultra-accurate just so AI won't try to adjust our dest
    ai.aiMoveToPosition(exitCoord, CMD_FROM_AI)

    // once we get into head-off-map state, we're done... don't respond to anything else.
    // this addresses the bug where a plane delivering team "foo" hasn't made it off the map
    // before all of team "foo" lands, whereupon team "foo" is given a script command to
    // (say) move to a given point... and since the cargo plane might be a member of "foo"
    // it would respond to said command, which sucks and is confusing.
    ai.friend_setAcceptingCommands(false)

    owner.getUnitDirectionVector3D(this.facingDirectionUponDelivery)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as DeliverPayloadAIUpdate | null
    if (!ai) return STATE_FAILURE

    if (ai.isOffMap()) return STATE_SUCCESS

    // greasy as this hack seems... if terrain or objects or whatever have turned me away from the map-edge that I had first headed for,...
    // I blow up, rather than face eternally spinning on the point of a mineret or derrick or something awful.
    if (owner.getPhysics()!.getTurning() !== PhysicsTurningType.TURN_NONE) {
      owner.getUnitDirectionVector3D(currentDirection)
      const facing = this.facingDirectionUponDelivery
      const dot = fround(fround(fround(facing.x * currentDirection.x) + fround(facing.y * currentDirection.y)) + fround(facing.z * currentDirection.z))

      if (!RTS.GENERALS && dot < fround(0.3)) owner.kill()
    }

    return STATE_CONTINUE
  }

  override crc(xfer: Xfer): void {}

  /** The direction is not saved. */
  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}
}

/** Made it off map, delete ourselves */
export class CleanUpState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'CleanUpState') }

  override update(): StateReturnType { return STATE_CONTINUE }

  /** Delete my successful butt */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    G.TheGameLogic!.destroyObject(owner)

    return STATE_CONTINUE
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const cv = 1
    const v = ref<number>(cv)
    xfer.xferVersion(v, cv)
  }

  override loadPostProcess(): void {}
}

/** These values are only for scripted reinforcements, which use deliverPayloadViaModuleData(). */
export class DeliverPayloadAIUpdateModuleData extends AIUpdateModuleData {
  m_doorDelay: number = 0
  /** How far away from target I can unload, plus how far after target I need to turn around at */
  m_maxDistanceToTarget: number = 0
  /** How many times I can re-approach */
  m_maxNumberAttempts: number = 0
  /** How long to wait after entering Deliver state (to allow for doors opening) */
  m_dropDelay: number = 0
  /** where to disgorge the guys, relative to me */
  m_dropOffset: Coord3D = new Coord3D()
  /** variance in dropping position among guys that I am dropping */
  m_dropVariance: Coord3D = new Coord3D()
  m_putInContainerName: string = ''
  m_deliveryDecalTemplate: RadiusDecalTemplate = new RadiusDecalTemplate()
  m_deliveryDecalRadius: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(DeliverPayloadAIUpdateModuleData_dataFieldParse)
  }
}

const DeliverPayloadAIUpdateModuleData_dataFieldParse: readonly FieldParse<DeliverPayloadAIUpdateModuleData>[] = [
  ['DoorDelay', INI.parseDurationUnsignedInt, null, 'm_doorDelay'],
  ['PutInContainer', INI.parseAsciiString, null, 'm_putInContainerName'],
  ['DeliveryDistance', INI.parseReal, null, 'm_maxDistanceToTarget'],
  ['MaxAttempts', INI.parseInt, null, 'm_maxNumberAttempts'],
  ['DropDelay', INI.parseDurationUnsignedInt, null, 'm_dropDelay'],
  ['DropOffset', INI.parseCoord3D, null, 'm_dropOffset'],
  ['DropVariance', INI.parseCoord3D, null, 'm_dropVariance'],
  ['DeliveryDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_deliveryDecalTemplate'],
  ['DeliveryDecalRadius', INI.parseReal, null, 'm_deliveryDecalRadius'],
  [null, null, null, 0],
]

/**
 * This data is set by DeliverPayloadNugget in ObjectCreationList. This struct contains
 * all the necessary information for DeliverPayloadAIUpdate to perform it's necessary
 * functions.
 */
export class DeliverPayloadData {
  /** Where the payload is created (offset by current bone number 01-xx) */
  m_visibleDropBoneName: string = ''
  /** Visible subobject to show or hide (offset by current drop number 01-xx) */
  m_visibleSubObjectName: string = ''
  m_visiblePayloadTemplateName: string = ''
  m_distToTarget: number = 0
  m_preOpenDistance: number = 0
  m_maxAttempts: number = 1
  m_dropOffset: Coord3D = new Coord3D()
  m_dropVariance: Coord3D = new Coord3D()
  m_dropDelay: number = 0
  m_fireWeapon: boolean = false
  m_selfDestructObject: boolean = false
  /** The number of visible bones to process. */
  m_visibleNumBones: number = 0
  m_diveStartDistance: number = 0
  m_diveEndDistance: number = 0
  m_strafingWeaponSlot: WeaponSlotType | -1 = -1
  m_visibleItemsDroppedPerInterval: number = 0
  m_inheritTransportVelocity: boolean = false
  /** Instead of parachuting to below the point of exit, go ahead and bunch up on the target */
  m_isParachuteDirectly: boolean = false
  m_exitPitchRate: number = 0
  m_strafeFX: FXList | null = null
  m_strafeLength: number = 0
  m_visiblePayloadWeaponTemplate: WeaponTemplate | null = null
  m_deliveryDecalTemplate: RadiusDecalTemplate = new RadiusDecalTemplate()
  m_deliveryDecalRadius: number = 0

  set(that: DeliverPayloadData): this {
    this.m_visibleDropBoneName = that.m_visibleDropBoneName
    this.m_visibleSubObjectName = that.m_visibleSubObjectName
    this.m_visiblePayloadTemplateName = that.m_visiblePayloadTemplateName
    this.m_distToTarget = that.m_distToTarget
    this.m_preOpenDistance = that.m_preOpenDistance
    this.m_maxAttempts = that.m_maxAttempts
    this.m_dropOffset.set(that.m_dropOffset)
    this.m_dropVariance.set(that.m_dropVariance)
    this.m_dropDelay = that.m_dropDelay
    this.m_fireWeapon = that.m_fireWeapon
    this.m_selfDestructObject = that.m_selfDestructObject
    this.m_visibleNumBones = that.m_visibleNumBones
    this.m_diveStartDistance = that.m_diveStartDistance
    this.m_diveEndDistance = that.m_diveEndDistance
    this.m_strafingWeaponSlot = that.m_strafingWeaponSlot
    this.m_visibleItemsDroppedPerInterval = that.m_visibleItemsDroppedPerInterval
    this.m_inheritTransportVelocity = that.m_inheritTransportVelocity
    this.m_isParachuteDirectly = that.m_isParachuteDirectly
    this.m_exitPitchRate = that.m_exitPitchRate
    this.m_strafeFX = that.m_strafeFX
    this.m_strafeLength = that.m_strafeLength
    this.m_visiblePayloadWeaponTemplate = that.m_visiblePayloadWeaponTemplate
    this.m_deliveryDecalTemplate.set(that.m_deliveryDecalTemplate)
    this.m_deliveryDecalRadius = that.m_deliveryDecalRadius
    return this
  }
  clone(): DeliverPayloadData { return new DeliverPayloadData().set(this) }

  static getFieldParse(): readonly FieldParse<DeliverPayloadData>[] { return DeliverPayloadData_dataFieldParse }
}

const DeliverPayloadData_dataFieldParse: readonly FieldParse<DeliverPayloadData>[] = [
  ['DeliveryDistance', INI.parseReal, null, 'm_distToTarget'],
  ['PreOpenDistance', INI.parseReal, null, 'm_preOpenDistance'],
  ['MaxAttempts', INI.parseInt, null, 'm_maxAttempts'],
  ['DropDelay', INI.parseDurationUnsignedInt, null, 'm_dropDelay'],
  ['DropOffset', INI.parseCoord3D, null, 'm_dropOffset'],
  ['DropVariance', INI.parseCoord3D, null, 'm_dropVariance'],
  ['InheritTransportVelocity', INI.parseBool, null, 'm_inheritTransportVelocity'],
  ['ExitPitchRate', INI.parseAngularVelocityReal, null, 'm_exitPitchRate'],
  ['ParachuteDirectly', INI.parseBool, null, 'm_isParachuteDirectly'],
  ['VisibleItemsDroppedPerInterval', INI.parseInt, null, 'm_visibleItemsDroppedPerInterval'],
  ['VisibleDropBoneBaseName', INI.parseAsciiString, null, 'm_visibleDropBoneName'],
  ['VisibleSubObjectBaseName', INI.parseAsciiString, null, 'm_visibleSubObjectName'],
  ['VisibleNumBones', INI.parseCount, null, 'm_visibleNumBones'],
  ['VisiblePayloadTemplateName', INI.parseAsciiString, null, 'm_visiblePayloadTemplateName'],
  ['VisiblePayloadWeaponTemplate', INI.parseWeaponTemplate, null, 'm_visiblePayloadWeaponTemplate'],
  ['SelfDestructObject', INI.parseBool, null, 'm_selfDestructObject'],
  ['FireWeapon', INI.parseBool, null, 'm_fireWeapon'],
  ['DiveStartDistance', INI.parseReal, null, 'm_diveStartDistance'],
  ['DiveEndDistance', INI.parseReal, null, 'm_diveEndDistance'],
  ['StrafingWeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_strafingWeaponSlot'],
  ['StrafeWeaponFX', INI.parseFXList, null, 'm_strafeFX'],
  ['StrafeLength', INI.parseReal, null, 'm_strafeLength'],
  ['DeliveryDecal', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_deliveryDecalTemplate'],
  ['DeliveryDecalRadius', INI.parseReal, null, 'm_deliveryDecalRadius'],
  [null, null, null, 0],
]

export class DeliverPayloadAIUpdate extends AIUpdateInterface {
  /** Controls my special logic */
  m_deliverPayloadStateMachine: DeliverPayloadStateMachine | null = null
  /** Where I plan to deliver my little friends, if obj is null */
  m_targetPos: Coord3D = new Coord3D()
  /** Where I am moving to. */
  m_moveToPos: Coord3D = new Coord3D()
  m_data: DeliverPayloadData = new DeliverPayloadData()
  m_visibleItemsDelivered: number = 0
  m_deliveryDecal: RadiusDecal = new RadiusDecal()
  m_previousDistanceSqr: number = 0
  m_freeToExit: boolean = false
  m_acceptingCommands: boolean = true
  m_diveState: DeliverPayloadAIUpdate_DiveState = DIVESTATE_PREDIVE

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DeliverPayloadAIUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDeliverPayloadAIUpdateModuleData(): DeliverPayloadAIUpdateModuleData { return this.getModuleData() as DeliverPayloadAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DeliverPayloadAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DeliverPayloadAIUpdateModuleData.buildFieldParse)
    return data
  }

  getTargetPos(): Coord3D { return this.m_targetPos }
  getMoveToPos(): Coord3D { return this.m_moveToPos }
  getDoorDelay(): number { return this.getDeliverPayloadAIUpdateModuleData().m_doorDelay }

  getAllowedDistanceToTarget(): number { return this.m_data.m_distToTarget }
  getPreOpenDistance(): number { return this.m_data.m_preOpenDistance }
  getMaxNumberAttempts(): number { return this.m_data.m_maxAttempts }
  getDropDelay(): number { return this.m_data.m_dropDelay }
  getDropOffset(): Coord3D { return this.m_data.m_dropOffset }
  getDropVariance(): Coord3D { return this.m_data.m_dropVariance }
  isFireWeapon(): boolean { return this.m_data.m_fireWeapon }
  getVisibleItemsDelivered(): number { return this.m_visibleItemsDelivered }
  setVisibleItemsDelivered(num: number): void { this.m_visibleItemsDelivered = num }

  getData(): DeliverPayloadData { return this.m_data }

  friend_setFreeToExit(f: boolean): void { this.m_freeToExit = f }
  friend_setAcceptingCommands(f: boolean): void { this.m_acceptingCommands = f }

  override makeStateMachine(): AIStateMachine | null { return new AIStateMachine(this.getObject(), 'DeliverPayloadBasicAI') }

  override destroy(): void {
    this.m_deliveryDecal.clear()

    this.m_deliverPayloadStateMachine?.Release_Ref()
    super.destroy()
  }

  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType {
    if (this.getObject()!.isEffectivelyDead()) return AIFreeToExitType.NOT_FREE_TO_EXIT

    return this.m_freeToExit ? AIFreeToExitType.FREE_TO_EXIT : AIFreeToExitType.NOT_FREE_TO_EXIT
  }

  killDeliveryDecal(): void { this.m_deliveryDecal.clear() }

  override isAllowedToRespondToAiCommands(parms: AICommandParms | null): boolean {
    if (!this.m_acceptingCommands) return false

    return super.isAllowedToRespondToAiCommands(parms)
  }

  override update(): UpdateSleepTime {
    this.m_deliveryDecal.update()

    if (!this.isAiInDeadState() && this.m_deliverPayloadStateMachine) this.m_deliverPayloadStateMachine.updateStateMachine()

    // Handling diving logic (regardless of state)
    if (this.m_diveState !== DIVESTATE_POSTDIVE) {
      if (this.m_diveState === DIVESTATE_PREDIVE) {
        // Check to see if we are close enough to start diving.
        const startDiveDistanceSquared = sqr(this.getData().m_diveStartDistance)
        const currentDistanceSquared = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.getTargetPos(), FROM_CENTER_2D)
        if (currentDistanceSquared <= startDiveDistanceSquared) {
          this.m_diveState = DIVESTATE_DIVING
          this.getObject()!.getAIUpdateInterface()!.getCurLocomotor()!.setUsePreciseZPos(true)

          const soundDive = this.getObject()!.getTemplate()!.getPerUnitSound('StartDive')!.clone()
          if (soundDive.getEventName() !== '') {
            soundDive.setPosition(this.getObject()!.getPosition())
            G.TheAudio!.addAudioEvent(soundDive)
          }
        }
      } else {
        // Check to see when we shall end diving
        const endDiveDistanceSquared = sqr(this.getData().m_diveEndDistance)
        const currentDistanceSquared = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.getTargetPos(), FROM_CENTER_3D)
        if (currentDistanceSquared <= endDiveDistanceSquared) {
          this.m_diveState = DIVESTATE_POSTDIVE
          this.getObject()!.getAIUpdateInterface()!.getCurLocomotor()!.setUsePreciseZPos(false)
        }

        if (this.m_data.m_strafingWeaponSlot !== -1) {
          // SHOOT!!
          if (this.getObject()!.getPhysics()!.getVelocity()!.z < 5) {
            // Calc strafe ratio
            const startDiveDistance = this.getData().m_diveStartDistance
            const endDiveDistance = WWMath.Sqrt(endDiveDistanceSquared)
            const currentDistance = WWMath.Sqrt(currentDistanceSquared)

            const diveRatio = fround(fround(startDiveDistance - currentDistance) / fround(startDiveDistance - endDiveDistance))

            const velocity = strafeVelocity.set(this.getObject()!.getPhysics()!.getVelocity()!)
            velocity.z = 0
            velocity.normalize()
            velocity.scale(fround(diveRatio * 100))

            backwards.set(velocity)
            backwards.scale(fround(0.33))

            strafePoint.set(this.getTargetPos())
            strafePoint.sub(backwards)

            strafePoint.add(velocity)
            strafePoint.z = G.TheTerrainLogic!.getGroundHeight(strafePoint.x, strafePoint.y)

            // lock it just till the weapon is empty or the attack is "done"
            this.getObject()!.setWeaponLock(this.m_data.m_strafingWeaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
            this.getObject()!.fireCurrentWeapon_Coord3D(strafePoint)
            FXList.doFXPos(this.m_data.m_strafeFX, strafePoint)
          }
        }
      }
    }

    // A closed fault: a plane that comes to a hill from below drops its load into the slope, or drags it along the ground. It flies as high as it will above its target.
    const way = Pro.repairs ? this.getCurLocomotor() : null
    if (way) way.m_leastSurface = G.TheTerrainLogic!.getGroundHeight(this.m_targetPos.x, this.m_targetPos.y)

    super.update()

    return UpdateSleepTime.UPDATE_SLEEP_NONE // ignore our parent, and never sleep
  }

  /** This gets called via object creation lists only. */
  deliverPayload(moveToPos: Coord3D | null, targetPos: Coord3D | null, data: DeliverPayloadData | null): void {
    this.m_deliverPayloadStateMachine?.Release_Ref()
    this.m_deliverPayloadStateMachine = null

    this.m_moveToPos.set(moveToPos!)
    this.m_targetPos.set(targetPos!)
    this.m_data.set(data!)

    this.m_deliveryDecal.clear()
    this.m_data.m_deliveryDecalTemplate.createRadiusDecal(targetPos!, this.m_data.m_deliveryDecalRadius, this.getObject()!.getControllingPlayer(), this.m_deliveryDecal)

    // We can't dive, so setting it to post-dive will prevent
    // dive logic from being processed.
    if (this.m_data.m_diveStartDistance <= 0) this.m_diveState = DIVESTATE_POSTDIVE
    else this.m_diveState = DIVESTATE_PREDIVE

    this.m_visibleItemsDelivered = 0

    // If we have visible bones, then show each of those subobjects.
    const draw = this.getObject()!.getDrawable()
    if (draw) {
      for (let i = 1; i <= this.m_data.m_visibleNumBones; i++) {
        if (this.m_data.m_visibleSubObjectName !== '') draw.showSubObject(format('%s%02d', this.m_data.m_visibleSubObjectName, i), true)
      }
    }

    // must make the state machine AFTER initing the other stuff, since it may inquire of its values...
    this.m_deliverPayloadStateMachine = new DeliverPayloadStateMachine(this.getObject())
    this.m_deliverPayloadStateMachine.initDefaultState()
  }

  /** This gets called for scripted reinforcements only. These don't and can't use object creation lists. */
  deliverPayloadViaModuleData(moveToPos: Coord3D | null): void {
    const data = this.getDeliverPayloadAIUpdateModuleData()

    const dpData = new DeliverPayloadData()
    dpData.m_dropOffset.set(data.m_dropOffset)
    dpData.m_dropVariance.set(data.m_dropVariance)
    dpData.m_distToTarget = data.m_maxDistanceToTarget
    dpData.m_maxAttempts = data.m_maxNumberAttempts
    dpData.m_dropDelay = data.m_dropDelay
    dpData.m_deliveryDecalTemplate.set(data.m_deliveryDecalTemplate)
    dpData.m_deliveryDecalRadius = data.m_deliveryDecalRadius

    this.deliverPayload(moveToPos, moveToPos, dpData)
  }

  getPutInContainerTemplateViaModuleData(): ThingTemplate | null {
    const name = this.getDeliverPayloadAIUpdateModuleData().m_putInContainerName
    return name === '' ? null : G.TheThingFactory!.findTemplate(name)
  }

  calcMinTurnRadius(timeToTravelThatDist: Ref<number> | null): number {
    const loco = this.getCurLocomotor()!
    const bdt = this.getObject()!.getBodyModule()!.getDamageState()
    const maxSpeed = loco.getMaxSpeedForCondition(bdt) // in dist/frame
    const maxTurnRate = loco.getMaxTurnRate(bdt) // in rads/frame

    /*
      our minimum circumference will be like so:

      Real minTurnCircum = maxSpeed * (2*PI / maxTurnRate);

      so therefore our minimum turn radius is:

      Real minTurnRadius = minTurnCircum / 2*PI;

      so we just eliminate the middleman:
    */
    const minTurnRadius = maxTurnRate > 0 ? fround(maxSpeed / maxTurnRate) : 999999

    if (timeToTravelThatDist) timeToTravelThatDist.value = fround(minTurnRadius / maxSpeed)

    return minTurnRadius
  }

  isCloseEnoughToTarget(): boolean {
    // In addition to testing distance, it is also sensitive to being in/outward bound
    // The new getPreOpenDistance() allows the deliver state to fire early, but only if inbound,
    // so the doors can open and payload can get ready...

    let allowedDistanceSqr = sqr(this.getAllowedDistanceToTarget())
    const currentDistanceSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.getTargetPos(), FROM_CENTER_2D)
    const inBound = this.m_previousDistanceSqr > currentDistanceSqr
    this.m_previousDistanceSqr = currentDistanceSqr // for the next test

    if (inBound) allowedDistanceSqr = sqr(fround(this.getAllowedDistanceToTarget() + this.getPreOpenDistance()))

    if (allowedDistanceSqr > currentDistanceSqr) return true

    return false
  }

  isOffMap(): boolean {
    G.TheTerrainLogic!.getExtentIncludingBorder(mapRegion)

    if (!mapRegion.isInRegionNoZ(this.getObject()!.getPosition()!)) return true

    return false
  }

  /**
   * Version Info:
   * 1: Initial version
   * 5: Whoops version.  preOpenDistance just wasn't saved.
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 3 : 5
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferCoord3D(this.m_targetPos)
    xfer.xferCoord3D(this.m_moveToPos)
    xfer.xferInt(refTo(this, 'm_visibleItemsDelivered'))
    xfer.xferUser_Ref(refTo(this, 'm_diveState'), XferType.Enum)

    const data = this.m_data.clone()

    xfer.xferAsciiString(refTo(data, 'm_visibleDropBoneName'))
    xfer.xferAsciiString(refTo(data, 'm_visibleSubObjectName'))
    xfer.xferAsciiString(refTo(data, 'm_visiblePayloadTemplateName'))
    xfer.xferReal(refTo(data, 'm_distToTarget'))
    if (version.value >= 5) xfer.xferReal(refTo(data, 'm_preOpenDistance'))
    xfer.xferInt(refTo(data, 'm_maxAttempts'))
    xfer.xferCoord3D(data.m_dropOffset)
    xfer.xferCoord3D(data.m_dropVariance)
    xfer.xferUnsignedInt(refTo(data, 'm_dropDelay'))
    xfer.xferBool(refTo(data, 'm_fireWeapon'))
    xfer.xferBool(refTo(data, 'm_selfDestructObject'))
    xfer.xferInt(refTo(data, 'm_visibleNumBones'))
    xfer.xferReal(refTo(data, 'm_diveStartDistance'))
    xfer.xferReal(refTo(data, 'm_diveEndDistance'))
    xfer.xferUser_Ref(refTo(data, 'm_strafingWeaponSlot'), XferType.Enum)
    xfer.xferInt(refTo(data, 'm_visibleItemsDroppedPerInterval'))
    xfer.xferBool(refTo(data, 'm_inheritTransportVelocity'))
    xfer.xferBool(refTo(data, 'm_isParachuteDirectly'))
    xfer.xferReal(refTo(data, 'm_exitPitchRate'))
    // m_strafeFX is not saved.
    xfer.xferReal(refTo(data, 'm_strafeLength'))
    const weaponTemplateName = ref('')
    if (data.m_visiblePayloadWeaponTemplate) weaponTemplateName.value = data.m_visiblePayloadWeaponTemplate.getName()
    xfer.xferAsciiString(weaponTemplateName)
    if (xfer.getXferMode() === XferMode.XFER_LOAD && weaponTemplateName.value !== '') {
      data.m_visiblePayloadWeaponTemplate = G.TheWeaponStore!.findWeaponTemplate(weaponTemplateName.value)
    }
    data.m_deliveryDecalTemplate.xferRadiusDecalTemplate(xfer)
    xfer.xferReal(refTo(data, 'm_deliveryDecalRadius'))
    this.m_data.set(data)

    const hasStateMachine = ref(this.m_deliverPayloadStateMachine !== null)
    xfer.xferBool(hasStateMachine)
    if (hasStateMachine.value && this.m_deliverPayloadStateMachine === null) this.m_deliverPayloadStateMachine = new DeliverPayloadStateMachine(this.getObject())
    if (this.m_deliverPayloadStateMachine && version.value >= 2) xfer.xferSnapshot(this.m_deliverPayloadStateMachine)

    this.m_deliveryDecal.xferRadiusDecal(xfer)

    if (version.value >= 2) xfer.xferBool(refTo(this, 'm_freeToExit'))
    if (version.value >= 3) xfer.xferBool(refTo(this, 'm_acceptingCommands'))
    if (version.value >= 4) xfer.xferReal(refTo(this, 'm_previousDistanceSqr'))
  }
}
