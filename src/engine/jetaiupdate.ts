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

// Translated to TypeScript and changed: JetAIUpdate.h and JetAIUpdate.cpp.

import {
  AICommandParms, AICommandParmsStorage, AICommandType, AIFaceState, AIFollowPathState, AIInternalMoveToState, AIMoveOutOfTheWayState, AIStateMachine, AIStateType,
  AIUpdateInterface, AIUpdateModuleData, AudioEventRTS, type Bool, CanEnterType, CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, DistanceCalculationType,
  Drawable, type FieldParse, FindPositionOptions, G, HUGE_DIST, INI, type Int, JetAIUpdate_FlagType, KINDOFMASK_NONE, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType,
  MAKE_KINDOF_MASK, MAKE_OBJECT_STATUS_MASK, Matrix3D, ModelConditionFlagType, Module, ModuleData, MultiIniFieldParse, NameKeyType, OBJECT_STATUS_MASK_NONE, Object, ObjectID,
  ObjectStatusTypes, PI, ParkingPlaceBehaviorInterface, ParkingPlaceBehaviorInterface_PPInfo, PartitionFilter, PartitionFilterAcceptByKindOf, PartitionFilterAlive,
  PartitionFilterRejectByObjectStatus, PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, Path, PathfindLayerEnum,
  type Real, type Ref, RunwayReservationType, SECONDS_PER_LOGICFRAME_REAL, Sin, State, StateExitType, StateMachine, StateReturnType, StaticNameKey, SuccessState,
  TheLocomotorSetNames, Thing, type UnsignedInt, UpdateSleepTime, WWMath, WeaponReloadType, WeaponSlotType, WeaponStatus, Xfer, ref, refTo, sqr, stdAngleDiff, toInt, RTS, Pro,
} from './all.ts'

const fround = Math.fround

const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { AI_IDLE } = AIStateType
/** What nobody can do without ammunition */
const ATTACKS: ReadonlySet<AICommandType> = new Set([
  AICommandType.AICMD_ATTACKMOVE_TO_POSITION, AICommandType.AICMD_ATTACK_AREA, AICommandType.AICMD_ATTACK_OBJECT, AICommandType.AICMD_ATTACK_POSITION, AICommandType.AICMD_ATTACK_TEAM, AICommandType.AICMD_FORCE_ATTACK_OBJECT,
  AICommandType.AICMD_GUARD_AREA, AICommandType.AICMD_GUARD_OBJECT, AICommandType.AICMD_GUARD_POSITION, AICommandType.AICMD_GUARD_RETALIATE, AICommandType.AICMD_HUNT,
])
const { KINDOF_FS_AIRFIELD, KINDOF_PRODUCED_AT_HELIPAD } = KindOfType
const { OBJECT_STATUS_DECK_HEIGHT_OFFSET, OBJECT_STATUS_IS_ATTACKING, OBJECT_STATUS_REASSIGN_PARKING, OBJECT_STATUS_SOLD, OBJECT_STATUS_UNDER_CONSTRUCTION } = ObjectStatusTypes
const { LOCOMOTORSET_NORMAL, LOCOMOTORSET_TAXIING } = LocomotorSetType
const { WEAPONSLOT_COUNT } = WeaponSlotType
const { LAYER_GROUND } = PathfindLayerEnum
const { CMD_FROM_AI } = CommandSourceType
const {
  HAS_PENDING_COMMAND, ALLOW_AIR_LOCO, HAS_PRODUCER_LOCATION, TAKEOFF_IN_PROGRESS, LANDING_IN_PROGRESS, USE_SPECIAL_RETURN_LOCO, ALLOW_CIRCLING,
  ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, TAXI_IN_PROGRESS,
} = JetAIUpdate_FlagType

const BIGNUM: Real = 99999

const TaxiType = { FROM_HANGAR: 0, FROM_PARKING: 1, TO_PARKING: 2 } as const
type TaxiType = (typeof TaxiType)[keyof typeof TaxiType]
const { FROM_HANGAR, FROM_PARKING, TO_PARKING } = TaxiType

/** note that these must be distinct (numerically) from AIStateType. ick. */
export const JetAIStateType = {
  JETAISTATETYPE_FIRST: 1000, TAXI_FROM_HANGAR: 1001, TAKING_OFF_AWAIT_CLEARANCE: 1002, TAXI_TO_TAKEOFF: 1003, PAUSE_BEFORE_TAKEOFF: 1004, TAKING_OFF: 1005,
  LANDING_AWAIT_CLEARANCE: 1006, LANDING: 1007, TAXI_FROM_LANDING: 1008, ORIENT_FOR_PARKING_PLACE: 1009, RELOAD_AMMO: 1010, RETURNING_FOR_LANDING: 1011,
  RETURN_TO_DEAD_AIRFIELD: 1012, CIRCLING_DEAD_AIRFIELD: 1013, JETAISTATETYPE_LAST: 1014,
} as const
export type JetAIStateType = (typeof JetAIStateType)[keyof typeof JetAIStateType]
const {
  JETAISTATETYPE_FIRST, TAXI_FROM_HANGAR, TAKING_OFF_AWAIT_CLEARANCE, TAXI_TO_TAKEOFF, PAUSE_BEFORE_TAKEOFF, TAKING_OFF, LANDING_AWAIT_CLEARANCE, LANDING, TAXI_FROM_LANDING,
  ORIENT_FOR_PARKING_PLACE, RELOAD_AMMO, RETURNING_FOR_LANDING, RETURN_TO_DEAD_AIRFIELD, CIRCLING_DEAD_AIRFIELD, JETAISTATETYPE_LAST,
} = JetAIStateType

// For what the functions that run each frame keep on the stack.
const scratchBestPos = new Coord3D()
const scratchVector = new Coord3D()
const scratchHoverloc = new Coord3D()
const scratchDesiredPos = new Coord3D()
const scratchLockonPos = new Coord3D()
const scratchOldIndex = ref(0)
const scratchNewIndex = ref(0)
const scratchPPInfo = new ParkingPlaceBehaviorInterface_PPInfo()
/** Only its height is ever changed. */
const scratchMatrix = new Matrix3D(true)

function getPP(id: ObjectID, airfieldPP: Ref<Object | null> | null = null): ParkingPlaceBehaviorInterface | null {
  if (airfieldPP) airfieldPP.value = null

  const airfield = G.TheGameLogic!.findObjectByID(id)
  if (airfield === null || airfield.isEffectivelyDead() || !airfield.isKindOf(KINDOF_FS_AIRFIELD) || airfield.testStatus(OBJECT_STATUS_SOLD)) return null

  if (airfieldPP) airfieldPP.value = airfield

  let pp: ParkingPlaceBehaviorInterface | null = null
  for (const i of airfield.getBehaviorModules()) {
    if ((pp = i.getParkingPlaceBehaviorInterface()) !== null) break
  }

  return pp
}

class PartitionFilterHasParkingPlace extends PartitionFilter {
  declare m_id: ObjectID
  constructor(id: ObjectID) {
    super()
    this.m_id = id
  }
  /** This reserves a place at each airfield that it is asked about. */
  override allow(objOther: Object | null): boolean {
    const pp = getPP(objOther!.getID())
    if (pp !== null && pp.reserveSpace(this.m_id, 0, null)) return true
    return false
  }
}

function findSuitableAirfield(jet: Object): Object | null {
  const filterKind = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KINDOF_FS_AIRFIELD), KINDOFMASK_NONE)
  const filterStatus = new PartitionFilterRejectByObjectStatus(MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_UNDER_CONSTRUCTION), OBJECT_STATUS_MASK_NONE)
  const filterStatusTwo = new PartitionFilterRejectByObjectStatus(MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_SOLD), OBJECT_STATUS_MASK_NONE) // Independent to make it an OR
  const filterTeam = new PartitionFilterRelationship(jet, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES)
  const filterAlive = new PartitionFilterAlive()
  const filterMapStatus = new PartitionFilterSameMapStatus(jet)
  const filterPP = new PartitionFilterHasParkingPlace(jet.getID())

  const filters: (PartitionFilter | null)[] = [filterKind, filterStatus, filterStatusTwo, filterTeam, filterAlive, filterPP, filterMapStatus, null]

  return G.ThePartitionManager!.getClosestObject(jet, HUGE_DIST, DistanceCalculationType.FROM_CENTER_2D, filters)
}

/** What a state saves that has nothing to save. */
function xferVersionOnly(xfer: Xfer): void {
  const cv = 1
  const v = ref<number>(cv)
  xfer.xferVersion(v, cv)
}

/*
  Success: we have runway clearance
  Failure: no runway clearance
*/
class JetAwaitingRunwayState extends State {
  declare readonly m_landing: Bool
  constructor(machine: StateMachine | null, landing: Bool) {
    super(machine, 'JetAwaitingRunwayState')
    this.m_landing = landing
  }

  override crc(_xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void { xferVersionOnly(xfer!) }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    jetAI.friend_setTakeoffInProgress(!this.m_landing)
    jetAI.friend_setLandingInProgress(this.m_landing)
    jetAI.friend_setAllowCircling(true)
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    const pp = getPP(jet.getProducerID())
    if (pp === null) {
      // no producer? just skip this step. A closed fault: whose airfield goes while he comes home lands where it was, and falls to his death.
      return Pro.repairs ? STATE_FAILURE : STATE_SUCCESS
    }

    // gotta reserve a space in order to reserve a runway
    if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), null)) return STATE_FAILURE

    if (pp.reserveRunway(jet.getID(), this.m_landing)) {
      return STATE_SUCCESS
    } else if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET) && !this.m_landing) {
      // If we're trying to take off an aircraft carrier and fail to reserve a
      // runway, it's because we need to be at the front of the carrier queue.
      // Therefore, we need to move forward whenever possible until we are in
      // the front.
      const bestPos = scratchBestPos
      if (pp.calcBestParkingAssignment(jet.getID(), bestPos)) {
        jetAI.friend_setTaxiInProgress(true)
        jetAI.friend_setAllowAirLoco(false)
        jetAI.chooseLocomotorSet(LOCOMOTORSET_TAXIING)

        jetAI.destroyPath()
        const movePath = Path.newInstance()
        const pos = jet.getPosition()!.clone()
        movePath.prependNode(pos, LAYER_GROUND)
        movePath.markOptimized()
        movePath.appendNode(bestPos, LAYER_GROUND)

        G.TheAI!.pathfinder()!.setDebugPath(movePath)

        jetAI.friend_setPath(movePath)
        jetAI.getCurLocomotor()!.setUsePreciseZPos(true)
        jetAI.getCurLocomotor()!.setUltraAccurate(true)
        jetAI.getCurLocomotor()!.setAllowInvalidPosition(true)
        jetAI.ignoreObstacleID(jet.getProducerID())
      }
    }

    // can't get a runway? gotta wait.
    jetAI.setLocomotorGoalNone()
    return STATE_CONTINUE
  }

  override onExit(_status: StateExitType): void {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (jetAI) {
      jetAI.friend_setTakeoffInProgress(false)
      jetAI.friend_setLandingInProgress(false)
      jetAI.friend_setAllowCircling(false)
    }
  }
}

/** only recheck for new airfields every second or so */
const HOW_OFTEN_TO_CHECK = LOGICFRAMES_PER_SECOND

/*
  Success: a new suitable airfield has appeared
  Failure: shouldn't normally happen
*/
class JetOrHeliCirclingDeadAirfieldState extends State {
  m_checkAirfield: Int = 0
  constructor(machine: StateMachine | null) { super(machine, 'JetOrHeliCirclingDeadAirfieldState') }

  // The state will check immediately after a load game, but I think that's ok.  jba.
  override crc(_xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void { xferVersionOnly(xfer!) }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    // obscure case: if the jet wasn't spawned, but just placed directly on the map,
    // it might not have an owning airfield, and it might be trying to return
    // simply due to being idle, not out of ammo. so check and don't die in that
    // case, but just punt back out to idle.
    if (!jetAI.isOutOfSpecialReloadAmmo() && jet.getProducerID() === ObjectID.INVALID_ID) return STATE_FAILURE

    // just stay where we are.
    jetAI.setLocomotorGoalNone()

    this.m_checkAirfield = HOW_OFTEN_TO_CHECK

    // Play the "low fuel" voice whenever the craft is circling above the airfield.
    const soundToPlay = jet.getTemplate()!.getPerUnitSound('VoiceLowFuel')!.clone()
    soundToPlay.setObjectID(jet.getID())
    G.TheAudio!.addAudioEvent(soundToPlay)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    // just stay where we are.
    jetAI.setLocomotorGoalNone()

    let damageRate = jetAI.friend_getOutOfAmmoDamagePerSecond()
    if (damageRate > 0) {
      // convert to damage/sec to damage/frame
      damageRate = fround(damageRate * SECONDS_PER_LOGICFRAME_REAL)
      // since it's a percentage, multiply times the max health
      damageRate = fround(damageRate * jet.getBodyModule()!.getMaxHealth())

      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
      damageInfo.in.m_sourceID = ObjectID.INVALID_ID
      damageInfo.in.m_amount = damageRate
      jet.attemptDamage(damageInfo)
    }

    if (--this.m_checkAirfield <= 0) {
      this.m_checkAirfield = HOW_OFTEN_TO_CHECK
      const airfield = findSuitableAirfield(jet)
      if (airfield) {
        jet.setProducer(airfield)
        return STATE_SUCCESS
      }
    }

    return STATE_CONTINUE
  }
}

/*
  Success: we returned to the dead-airfield location
  Failure: shouldn't normally happen
*/
class JetOrHeliReturningToDeadAirfieldState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'JetOrHeliReturningToDeadAirfieldState') }

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    this.setAdjustsDestination(true)
    this.m_goalPosition.set(jetAI.friend_getProducerLocation())

    return super.onEnter()
  }
}

/** This solution uses the http://www.faqs.org/faqs/graphics/algorithms-faq/ Subject 1.03 */
function intersectInfiniteLine2D(ax: Real, ay: Real, ao: Real, cx: Real, cy: Real, co: Real, ix: Ref<Real>, iy: Ref<Real>): Bool {
  const bx = fround(ax + Cos(ao))
  const by = fround(ay + Sin(ao))
  const dx = fround(cx + Cos(co))
  const dy = fround(cy + Sin(co))

  const denom = fround(fround(fround(bx - ax) * fround(dy - cy)) - fround(fround(by - ay) * fround(dx - cx)))
  if (denom === 0) {
    // the lines are parallel.
    return false
  }

  // The lines intersect.
  const r = fround(fround(fround(fround(ay - cy) * fround(dx - cx)) - fround(fround(ax - cx) * fround(dy - cy))) / denom)
  ix.value = fround(ax + fround(r * fround(bx - ax)))
  iy.value = fround(ay + fround(r * fround(by - ay)))
  return true
}

/*
  Success: we are on the ground at the runway start
  Failure: we are unable to get on the ground
*/
class JetOrHeliTaxiState extends AIMoveOutOfTheWayState {
  declare m_taxiMode: TaxiType
  constructor(machine: StateMachine | null, m: TaxiType) {
    super(machine)
    this.m_taxiMode = m
  }

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    jetAI.setCanPathThroughUnits(true)
    jetAI.friend_setTakeoffInProgress(this.m_taxiMode !== TO_PARKING)
    jetAI.friend_setLandingInProgress(this.m_taxiMode === TO_PARKING)
    jetAI.friend_setTaxiInProgress(true)

    if (this.m_taxiMode === TO_PARKING) {
      // Instantly reload flares.
      const cbi = jet.getCountermeasuresBehaviorInterface()
      if (cbi) cbi.reloadCountermeasures()
    }

    jetAI.friend_setAllowAirLoco(false)
    jetAI.chooseLocomotorSet(LOCOMOTORSET_TAXIING)

    const pp = getPP(jet.getProducerID())
    if (pp === null) return Pro.repairs ? STATE_FAILURE : STATE_SUCCESS // no airfield? just skip this step.

    const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
    if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) return STATE_FAILURE // full?

    const intermedPt = new Coord3D()
    let intermed = false
    const orient = WWMath.Atan2(fround(ppinfo.runwayPrep.y - ppinfo.parkingSpace.y), fround(ppinfo.runwayPrep.x - ppinfo.parkingSpace.x))
    if (Math.abs(stdAngleDiff(orient, ppinfo.parkingOrientation)) > fround(PI / 128)) {
      intermedPt.z = fround(fround(ppinfo.parkingSpace.z + ppinfo.runwayPrep.z) * 0.5)
      intermed = intersectInfiniteLine2D(
        ppinfo.parkingSpace.x, ppinfo.parkingSpace.y, ppinfo.parkingOrientation,
        ppinfo.runwayPrep.x, ppinfo.runwayPrep.y, fround(ppinfo.parkingOrientation + fround(PI / 2)),
        refTo(intermedPt, 'x'), refTo(intermedPt, 'y'))
    }

    jetAI.destroyPath()
    const movePath = Path.newInstance()
    const pos = jet.getPosition()!.clone()
    movePath.prependNode(pos, LAYER_GROUND)
    movePath.markOptimized()

    if (this.m_taxiMode === TO_PARKING) {
      if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        // We're on an aircraft carrier.
        const pTaxiLocations = pp.getTaxiLocations(jet.getID())
        if (pTaxiLocations) {
          for (const it of pTaxiLocations) movePath.appendNode(it, LAYER_GROUND)
        }

        // We just landed... see if we can get a better space forward so we don't stop and pause
        // at our initially assigned spot.
        const pos = new Coord3D()
        pp.calcBestParkingAssignment(jet.getID(), pos)
        movePath.appendNode(pos, LAYER_GROUND)
      } else {
        // We're on a normal airfield
        movePath.appendNode(ppinfo.runwayPrep, LAYER_GROUND)
        if (intermed) movePath.appendNode(intermedPt, LAYER_GROUND)
        movePath.appendNode(ppinfo.parkingSpace, LAYER_GROUND)
      }
    } else if (this.m_taxiMode === FROM_PARKING) {
      if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        if (!ppinfo.runwayStart.equals(ppinfo.runwayPrep)) movePath.appendNode(ppinfo.runwayStart, LAYER_GROUND)
      } else {
        if (intermed) movePath.appendNode(intermedPt, LAYER_GROUND)
        movePath.appendNode(ppinfo.runwayPrep, LAYER_GROUND)
        movePath.appendNode(ppinfo.runwayStart, LAYER_GROUND)
      }
    } else if (this.m_taxiMode === FROM_HANGAR) {
      if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        // Aircraft carrier
        if (jet.testStatus(OBJECT_STATUS_REASSIGN_PARKING)) {
          // This status means we are being reassigned a parking space. We're not actually moving from the
          // hangar. So simply move to the new parking spot which was just switched from under us in
          // FlightDeckBehavior::update()
          jet.clearStatus(MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_REASSIGN_PARKING))
          movePath.appendNode(ppinfo.runwayPrep, LAYER_GROUND)
        } else {
          const pCreationLocations = pp.getCreationLocations(jet.getID())
          if (!pCreationLocations) return STATE_FAILURE
          let firstNode = true
          for (const it of pCreationLocations) {
            if (firstNode) {
              // Skip the first node because it's the creation location.
              firstNode = false
              continue
            }
            movePath.appendNode(it, LAYER_GROUND)
          }
          movePath.appendNode(ppinfo.runwayPrep, LAYER_GROUND)
        }
      } else {
        // Airfield
        movePath.appendNode(ppinfo.parkingSpace, LAYER_GROUND)
      }
    }

    this.m_waitingForPath = false
    G.TheAI!.pathfinder()!.setDebugPath(movePath)

    this.setAdjustsDestination(false) // precision is necessary

    jetAI.friend_setPath(movePath)
    jetAI.getCurLocomotor()!.setUsePreciseZPos(true)
    jetAI.getCurLocomotor()!.setUltraAccurate(true)
    jetAI.getCurLocomotor()!.setAllowInvalidPosition(true)
    jetAI.ignoreObstacleID(jet.getProducerID())

    return super.onEnter()
  }

  override update(): StateReturnType {
    if (RTS.GENERALS) return super.update() // It lacks this function.

    const jet = this.getMachineOwner()!
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    if (this.m_taxiMode === TO_PARKING || this.m_taxiMode === FROM_HANGAR) {
      // Keep checking to see if there is a better spot as it moves forward. If we find a better spot, then
      // append the position to our move.
      const pp = getPP(jet.getProducerID())
      const bestPos = scratchBestPos
      // Check pp for null, as it is possible for your airfield to get destroyed while taxiing.jba [8/27/2003]
      if (pp !== null && pp.calcBestParkingAssignment(jet.getID(), bestPos, scratchOldIndex, scratchNewIndex)) {
        const path = jetAI.friend_getPath()
        if (path) path.appendNode(bestPos, LAYER_GROUND)
      }
    }

    return super.update()
  }

  override onExit(status: StateExitType): void {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (jetAI) {
      jetAI.getCurLocomotor()!.setUsePreciseZPos(false)
      jetAI.getCurLocomotor()!.setUltraAccurate(false)
      jetAI.getCurLocomotor()!.setAllowInvalidPosition(false)
      jetAI.friend_setTakeoffInProgress(false)
      jetAI.friend_setLandingInProgress(false)
      jetAI.friend_setTaxiInProgress(false)
      jetAI.setCanPathThroughUnits(false)
    }

    super.onExit(status)
  }
}

/*
  Success: we are on the ground at the runway start
  Failure: we are unable to get on the ground
*/
class JetTakeoffOrLandingState extends AIFollowPathState {
  m_maxLift: Real = 0
  m_maxSpeed: Real = 0
  declare m_landing: Bool
  m_landingSoundPlayed: Bool = false
  constructor(machine: StateMachine | null, landing: Bool) {
    super(machine, 'JetTakeoffOrLandingState')
    this.m_landing = landing
  }

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    if (jet.isEffectivelyDead()) return STATE_FAILURE

    jetAI.friend_setTakeoffInProgress(!this.m_landing)
    jetAI.friend_setLandingInProgress(this.m_landing)
    jetAI.friend_setAllowAirLoco(true)
    jetAI.chooseLocomotorSet(LOCOMOTORSET_NORMAL)
    const loco = jetAI.getCurLocomotor()!
    loco.setMaxLift(BIGNUM)
    const bdt = jet.getBodyModule()!.getDamageState()
    this.m_maxLift = loco.getMaxLift(bdt)
    this.m_maxSpeed = loco.getMaxSpeedForCondition(bdt)
    this.m_landingSoundPlayed = false
    if (this.m_landing) {
      loco.setMaxSpeed(loco.getMinSpeed())
    } else {
      loco.setMaxLift(0)
    }
    loco.setUsePreciseZPos(true)
    loco.setUltraAccurate(true)
    jetAI.ignoreObstacleID(jet.getProducerID())

    const pp = getPP(jet.getProducerID())
    if (pp === null) return Pro.repairs ? STATE_FAILURE : STATE_SUCCESS // no airfield? just skip this step

    const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
    if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) {
      // it's full.
      return STATE_FAILURE
    }

    // only check this for landing; we might have already given up the reservation to the guy behind us for takeoff
    if (this.m_landing) {
      if (!pp.reserveRunway(jet.getID(), this.m_landing)) return STATE_FAILURE
    }

    const path: Coord3D[] = []
    if (this.m_landing) {
      path.push(ppinfo.runwayApproach.clone())
      if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        // Assigned to an aircraft carrier which has separate landing strips.
        path.push(ppinfo.runwayLandingStart.clone())
        path.push(ppinfo.runwayLandingEnd.clone())
      } else {
        // Assigned to an airstrip -- land the same way we took off but in reverse.
        path.push(ppinfo.runwayEnd.clone())
        path.push(ppinfo.runwayStart.clone())
      }
    } else {
      ppinfo.runwayEnd.z = ppinfo.runwayApproach.z
      path.push(ppinfo.runwayEnd.clone())
      path.push(ppinfo.runwayExit.clone())
    }

    this.setAdjustsDestination(false) // precision is necessary
    this.setAdjustFinalDestination(false) // especially at the endpoint!

    jetAI.friend_setGoalPath(path)

    return super.onEnter()
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    if (this.m_landing) {
      jetAI.getCurLocomotor()!.setMaxLift(BIGNUM)

      if (!this.m_landingSoundPlayed) {
        const pp = getPP(jet.getProducerID())
        const zPos = jet.getPosition()!.z
        const zSlop = 0.25
        const layer = G.TheTerrainLogic!.getHighestLayerForDestination(jet.getPosition())
        let groundZ = G.TheTerrainLogic!.getLayerHeight(jet.getPosition()!.x, jet.getPosition()!.y, layer)
        if (pp) groundZ = fround(groundZ + pp.getLandingDeckHeightOffset())

        if (fround(zPos - zSlop) <= groundZ) {
          this.m_landingSoundPlayed = true
          const soundToPlay = G.TheAudio!.getMiscAudio()!.m_aircraftWheelScreech.clone()
          soundToPlay.setPosition(jet.getPosition())
          G.TheAudio!.addAudioEvent(soundToPlay)
        }
      }
    } else {
      const pp = getPP(jet.getProducerID())
      if (pp) pp.transferRunwayReservationToNextInLineForTakeoff(jet.getID())

      // Calculate the distance of the jet from the end of the runway as a ratio from the start.
      // As it approaches the end of the runway, the plane will gain more lift, even if it's already
      // going quickly. Using speed for lift is bad in the case of the aircraft carrier, because
      // we don't want it to take off quickly.
      if (RTS.GENERALS) {
        const speed = fround(jet.getPhysics()!.getVelocityMagnitude() / fround(this.m_maxSpeed * jetAI.getJetAIUpdateModuleData().m_takeoffSpeedForMaxLift))
        jetAI.getCurLocomotor()!.setMaxLift(fround(this.m_maxLift * (speed < 0 ? 0 : speed > 1 ? 1 : speed)))
        return super.update()
      }

      const ppinfo = scratchPPInfo
      // calcPPInfo sets nothing if the airfield has given our place away.
      ppinfo.runwayEnd.zero()
      ppinfo.runwayTakeoffDist = 0
      // The C++ stops here when the airfield is sold or destroyed while somebody takes off. He has all his lift then, as in the engine in Rust.
      if (!pp) {
        jetAI.getCurLocomotor()!.setMaxLift(this.m_maxLift)
        return super.update()
      }
      pp.calcPPInfo(jet.getID(), ppinfo)
      const vector = scratchVector.set(ppinfo.runwayEnd)
      vector.sub(jet.getPosition()!)
      const dist = vector.length()

      let ratio = fround(1 - fround(dist / ppinfo.runwayTakeoffDist))
      ratio = fround(ratio * ratio) // dampen it....
      if (ratio < 0) ratio = 0
      if (ratio > 1) ratio = 1
      jetAI.getCurLocomotor()!.setMaxLift(fround(this.m_maxLift * ratio))
    }

    return super.update()
  }

  override onExit(status: StateExitType): void {
    super.onExit(status)

    // just in case.
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return

    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)
    jetAI.friend_enableAfterburners(false)

    // Paranoia checks - sometimes onExit is called when we are
    // shutting down, and not all pieces are valid.  CurLocomotor
    // is definitely null in some cases. jba.
    const loco = jetAI.getCurLocomotor()
    if (loco) {
      loco.setUsePreciseZPos(false)
      loco.setUltraAccurate(false)
      // don't restore lift if dead -- this may fight with JetSlowDeathBehavior!
      if (!jet.isEffectivelyDead()) loco.setMaxLift(BIGNUM)
    }
    jetAI.ignoreObstacleID(ObjectID.INVALID_ID)
    const pp = getPP(jet.getProducerID())
    if (!this.m_landing) {
      if (pp && !jetAI.friend_keepsParkingSpaceWhenAirborne()) pp.releaseSpace(jet.getID())
    }
    if (pp) pp.releaseRunway(jet.getID())
  }
}

function calcDistSqr(a: Coord3D, b: Coord3D): Real {
  return fround(fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y))) + sqr(fround(a.z - b.z)))
}

/*
  Success: we are on the ground at the runway start
  Failure: we are unable to get on the ground
*/
class HeliTakeoffOrLandingState extends State {
  readonly m_path: readonly [Coord3D, Coord3D] = [new Coord3D(), new Coord3D()]
  m_index: Int = 0
  readonly m_parkingLoc = new Coord3D()
  m_parkingOrientation: Real = 0
  declare m_landing: Bool
  constructor(machine: StateMachine | null, landing: Bool) {
    super(machine, 'HeliTakeoffOrLandingState')
    this.m_landing = landing
  }

  override crc(_xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // set on create. xfer->xferBool(&m_landing);
    xfer!.xferCoord3D(this.m_path[0])
    xfer!.xferCoord3D(this.m_path[1])
    xfer!.xferInt(refTo(this, 'm_index'))
    xfer!.xferCoord3D(this.m_parkingLoc)
    xfer!.xferReal(refTo(this, 'm_parkingOrientation'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    jetAI.friend_setTakeoffInProgress(!this.m_landing)
    jetAI.friend_setLandingInProgress(this.m_landing)
    jetAI.friend_setAllowAirLoco(true)
    jetAI.chooseLocomotorSet(LOCOMOTORSET_NORMAL)

    const loco = jetAI.getCurLocomotor()!
    loco.setUsePreciseZPos(true)
    loco.setUltraAccurate(true)
    jetAI.ignoreObstacleID(jet.getProducerID())

    const pp = getPP(jet.getProducerID())
    if (pp === null) return Pro.repairs ? STATE_FAILURE : STATE_SUCCESS // no airfield? just skip this step

    const landingApproach = new Coord3D()
    if (jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
      if (this.m_landing) {
        this.m_parkingLoc.set(jetAI.friend_getLandingPosForHelipadStuff())
        this.m_parkingOrientation = jet.getOrientation()
      } else {
        this.m_parkingOrientation = jet.getOrientation()
        this.m_parkingLoc.set(jet.getPosition()!)
      }
      landingApproach.set(this.m_parkingLoc)
      landingApproach.z = fround(landingApproach.z + fround(pp.getApproachHeight() + pp.getLandingDeckHeightOffset()))
    } else {
      const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
      if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) return STATE_FAILURE
      this.m_parkingLoc.set(ppinfo.parkingSpace)
      this.m_parkingOrientation = ppinfo.parkingOrientation
      landingApproach.set(this.m_parkingLoc)
      landingApproach.z = fround(landingApproach.z + fround(ppinfo.runwayApproach.z - ppinfo.runwayEnd.z))
    }

    if (this.m_landing) {
      this.m_path[0].set(landingApproach)
      this.m_path[1].set(this.m_parkingLoc)
    } else {
      this.m_path[0].set(this.m_parkingLoc)
      this.m_path[1].set(landingApproach)
      this.m_path[1].z = landingApproach.z
    }
    this.m_index = 0

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    if (jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD) || !this.m_landing) {
      G.TheAI!.pathfinder()!.adjustDestination(jet, jetAI.getLocomotorSet(), this.m_path[this.m_index]!)
      G.TheAI!.pathfinder()!.updateGoal(jet, this.m_path[this.m_index]!, LAYER_GROUND)
    }

    jetAI.setLocomotorGoalPositionExplicit(this.m_path[this.m_index]!)

    const THRESH = 3
    const THRESH_SQR = THRESH * THRESH
    const a = jet.getPosition()!
    const b = this.m_path[this.m_index]!
    const distSqr = calcDistSqr(a, b)
    if (distSqr <= THRESH_SQR) ++this.m_index

    if (this.m_index >= 2) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(_status: StateExitType): void {
    // just in case.
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return

    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)

    // Paranoia checks - sometimes onExit is called when we are
    // shutting down, and not all pieces are valid.  CurLocomotor
    // is definitely null in some cases. jba.
    const loco = jetAI.getCurLocomotor()
    if (loco) {
      loco.setUsePreciseZPos(false)
      loco.setUltraAccurate(false)
      // don't restore lift if dead -- this may fight with JetSlowDeathBehavior!
      if (!jet.isEffectivelyDead()) loco.setMaxLift(BIGNUM)
    }

    jetAI.ignoreObstacleID(ObjectID.INVALID_ID)
    const pp = getPP(jet.getProducerID())
    if (this.m_landing) {
      jetAI.friend_setAllowAirLoco(false)
      jetAI.chooseLocomotorSet(LOCOMOTORSET_TAXIING)
    } else {
      if (pp && !jetAI.friend_keepsParkingSpaceWhenAirborne()) pp.releaseSpace(jet.getID())
    }
  }
}

class JetOrHeliParkOrientState extends State {
  constructor(machine: StateMachine | null) { super(machine, 'JetOrHeliParkOrientState') }

  override crc(_xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void { xferVersionOnly(xfer!) }
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    if (jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) return STATE_SUCCESS

    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(true)

    jetAI.ignoreObstacleID(jet.getProducerID())
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    const pp = getPP(jet.getProducerID())
    if (pp === null) return STATE_FAILURE

    const ppinfo = scratchPPInfo
    if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) return STATE_FAILURE

    const THRESH = fround(0.001)
    if (Math.abs(stdAngleDiff(jet.getOrientation(), ppinfo.parkingOrientation)) <= THRESH) return STATE_SUCCESS

    // magically position it correctly.
    jet.getPhysics()!.scrubVelocity2D(0)
    const hoverloc = scratchHoverloc.set(ppinfo.parkingSpace)
    if (jet.testStatus(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) hoverloc.set(ppinfo.runwayPrep)

    hoverloc.z = jet.getPosition()!.z
    jet.setPosition(hoverloc)

    jetAI.setLocomotorGoalOrientation(ppinfo.parkingOrientation)

    return STATE_CONTINUE
  }

  override onExit(_status: StateExitType): void {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return

    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)
    jetAI.ignoreObstacleID(ObjectID.INVALID_ID)
  }
}

class JetPauseBeforeTakeoffState extends AIFaceState {
  m_when: UnsignedInt = 0
  m_whenTransfer: UnsignedInt = 0
  m_waitedForTaxiID: ObjectID = ObjectID.INVALID_ID
  m_resetTimer: Bool = false
  m_afterburners: Bool = false
  constructor(machine: StateMachine | null) { super(machine, false) }

  override crc(_xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // set on create. xfer->xferBool(&m_landing);
    xfer!.xferUnsignedInt(refTo(this, 'm_when'))
    xfer!.xferUnsignedInt(refTo(this, 'm_whenTransfer'))
    xfer!.xferBool(refTo(this, 'm_afterburners'))
    xfer!.xferBool(refTo(this, 'm_resetTimer'))
    xfer!.xferObjectID(refTo(this, 'm_waitedForTaxiID'))
  }

  override loadPostProcess(): void {}

  findWaiter(): Bool {
    const jet = this.getMachineOwner()!
    const pp = getPP(this.getMachineOwner()!.getProducerID())
    if (pp) {
      const count = pp.getRunwayCount()
      for (let i = 0; i < count; ++i) {
        const otherJet = G.TheGameLogic!.findObjectByID(pp.getRunwayReservation(i, RunwayReservationType.RESERVATION_TAKEOFF))
        if (otherJet === null || otherJet === jet) continue

        const ai = otherJet.getAIUpdateInterface()
        if (ai === null) continue

        if (ai.getCurrentStateID() === TAXI_TO_TAKEOFF) {
          if (this.m_waitedForTaxiID === ObjectID.INVALID_ID) this.m_waitedForTaxiID = otherJet.getID()
          return true
        }
      }
    }
    return false
  }

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    jetAI.friend_setTakeoffInProgress(true)
    jetAI.friend_setLandingInProgress(false)

    this.m_when = 0
    this.m_whenTransfer = 0
    this.m_waitedForTaxiID = ObjectID.INVALID_ID
    this.m_resetTimer = false
    this.m_afterburners = false

    const pp = getPP(jet.getProducerID())
    if (pp === null) return STATE_SUCCESS // no airfield? just skip this step.

    const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
    if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) return STATE_SUCCESS // full?

    this.getMachine()!.setGoalPosition(ppinfo.runwayEnd)

    return super.onEnter()
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate
    if (jet.isEffectivelyDead()) return STATE_FAILURE

    // always call this.
    const superStatus = super.update()

    if (this.findWaiter()) return STATE_CONTINUE

    const now = G.TheGameLogic!.getFrame()
    if (!this.m_resetTimer) {
      // we had to wait, but now everyone else is ready, so restart our countdown.
      this.m_when = (now + jetAI.friend_getTakeoffPause()) >>> 0
      if (this.m_waitedForTaxiID === ObjectID.INVALID_ID) {
        this.m_waitedForTaxiID = jet.getID() // just so we don't pick up anyone else
        this.m_whenTransfer = (now + 1) >>> 0
      } else {
        this.m_whenTransfer = (now + 2) >>> 0 // 2 seems odd, but is correct
      }
      this.m_resetTimer = true
    }

    if (!this.m_afterburners) {
      jetAI.friend_enableAfterburners(true)
      this.m_afterburners = true
    }

    // once we start the final wait, release the runways for guys behind us, so they can start taxiing
    const pp = getPP(jet.getProducerID())
    if (pp && now >= this.m_whenTransfer) pp.transferRunwayReservationToNextInLineForTakeoff(jet.getID())

    if (now >= this.m_when) return superStatus

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate
    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)
    super.onExit(status)
  }
}

class JetOrHeliReloadAmmoState extends State {
  m_reloadTime: UnsignedInt = 0
  m_reloadDoneFrame: UnsignedInt = 0
  constructor(machine: StateMachine | null) { super(machine, 'JetOrHeliReloadAmmoState') }

  override crc(_xfer: Xfer | null): void {}

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // set on create. xfer->xferBool(&m_landing);
    xfer!.xferUnsignedInt(refTo(this, 'm_reloadTime'))
    xfer!.xferUnsignedInt(refTo(this, 'm_reloadDoneFrame'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate | null
    if (!jetAI) return STATE_FAILURE

    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)
    jetAI.friend_setUseSpecialReturnLoco(false)

    this.m_reloadTime = 0
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      const w = jet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (w === null) continue

      const remaining = w.getRemainingAmmo()
      const clipSize = w.getClipSize()
      let rt = w.getClipReloadTime(jet)
      if (clipSize > 0) {
        // bias by amount empty.
        const needed = (clipSize - remaining) | 0
        rt = (Math.imul(rt, needed) / clipSize) | 0
      }
      if (rt >>> 0 > this.m_reloadTime) this.m_reloadTime = rt >>> 0
    }

    if (this.m_reloadTime < 1) this.m_reloadTime = 1
    this.m_reloadDoneFrame = (this.m_reloadTime + G.TheGameLogic!.getFrame()) >>> 0
    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const jet = this.getMachineOwner()!
    if (Pro.repairs && getPP(jet.getProducerID()) === null) return STATE_FAILURE // see HeliAIStateMachine
    const now = G.TheGameLogic!.getFrame()
    let allDone = true
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      const w = jet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (w === null) continue

      if (now >= this.m_reloadDoneFrame) w.setClipPercentFull(1, false)
      else w.setClipPercentFull(fround(fround((this.m_reloadTime - (this.m_reloadDoneFrame - now)) >>> 0) / fround(this.m_reloadTime)), false)

      if (w.getRemainingAmmo() !== w.getClipSize() >>> 0) allDone = false
    }

    if (allDone) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(_status: StateExitType): void {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate
    jetAI.friend_setTakeoffInProgress(false)
    jetAI.friend_setLandingInProgress(false)
  }
}

/*
  Success: we are close enough to a friendly airfield to land
  Failure: we are unable to get close enough to a friendly airfield to land
*/
class JetOrHeliReturnForLandingState extends AIInternalMoveToState {
  constructor(machine: StateMachine | null) { super(machine, 'JetOrHeliReturnForLandingState') }

  override onEnter(): StateReturnType {
    const jet = this.getMachineOwner()!
    const jetAI = jet.getAIUpdateInterface() as JetAIUpdate

    let pp = getPP(jet.getProducerID())
    if (pp === null) {
      // nuke the producer id, since it's dead
      jet.setProducer(null)

      const airfield = findSuitableAirfield(jet)
      pp = airfield ? getPP(airfield.getID()) : null
      if (airfield && pp) {
        jet.setProducer(airfield)
      } else {
        return STATE_FAILURE
      }
    }

    if (jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
      this.m_goalPosition.set(jetAI.friend_getLandingPosForHelipadStuff())
    } else {
      const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
      if (!pp.reserveSpace(jet.getID(), jetAI.friend_getParkingOffset(), ppinfo)) return STATE_FAILURE

      this.m_goalPosition.set(jetAI.friend_needsRunway() ? ppinfo.runwayApproach : ppinfo.parkingSpace)
    }
    this.setAdjustsDestination(false) // precision is necessary

    return super.onEnter()
  }
}

class JetAIStateMachine extends AIStateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, name)
    this.defineState(RETURNING_FOR_LANDING, new JetOrHeliReturnForLandingState(this), LANDING_AWAIT_CLEARANCE, RETURN_TO_DEAD_AIRFIELD)
    this.defineState(TAKING_OFF_AWAIT_CLEARANCE, new JetAwaitingRunwayState(this, false), TAXI_TO_TAKEOFF, AI_IDLE)
    this.defineState(TAXI_TO_TAKEOFF, new JetOrHeliTaxiState(this, FROM_PARKING), PAUSE_BEFORE_TAKEOFF, AI_IDLE)
    this.defineState(PAUSE_BEFORE_TAKEOFF, new JetPauseBeforeTakeoffState(this), TAKING_OFF, AI_IDLE)
    this.defineState(TAKING_OFF, new JetTakeoffOrLandingState(this, false), AI_IDLE, AI_IDLE)
    this.defineState(LANDING_AWAIT_CLEARANCE, new JetAwaitingRunwayState(this, true), LANDING, AI_IDLE)
    this.defineState(LANDING, new JetTakeoffOrLandingState(this, true), TAXI_FROM_LANDING, AI_IDLE)
    this.defineState(TAXI_FROM_LANDING, new JetOrHeliTaxiState(this, TO_PARKING), ORIENT_FOR_PARKING_PLACE, AI_IDLE)
    this.defineState(TAXI_FROM_HANGAR, new JetOrHeliTaxiState(this, FROM_HANGAR), ORIENT_FOR_PARKING_PLACE, AI_IDLE)
    this.defineState(ORIENT_FOR_PARKING_PLACE, new JetOrHeliParkOrientState(this), RELOAD_AMMO, AI_IDLE)
    this.defineState(RELOAD_AMMO, new JetOrHeliReloadAmmoState(this), AI_IDLE, AI_IDLE)
    this.defineState(RETURN_TO_DEAD_AIRFIELD, new JetOrHeliReturningToDeadAirfieldState(this), CIRCLING_DEAD_AIRFIELD, RETURN_TO_DEAD_AIRFIELD)
    this.defineState(CIRCLING_DEAD_AIRFIELD, new JetOrHeliCirclingDeadAirfieldState(this), AI_IDLE, AI_IDLE)
  }
}

class HeliAIStateMachine extends AIStateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, name)
    this.defineState(RETURNING_FOR_LANDING, new JetOrHeliReturnForLandingState(this), LANDING_AWAIT_CLEARANCE, RETURN_TO_DEAD_AIRFIELD)
    this.defineState(TAKING_OFF_AWAIT_CLEARANCE, new SuccessState(this), TAKING_OFF, AI_IDLE)
    this.defineState(TAKING_OFF, new HeliTakeoffOrLandingState(this, false), AI_IDLE, AI_IDLE)
    this.defineState(LANDING_AWAIT_CLEARANCE, new SuccessState(this), ORIENT_FOR_PARKING_PLACE, AI_IDLE)
    this.defineState(ORIENT_FOR_PARKING_PLACE, new JetOrHeliParkOrientState(this), LANDING, AI_IDLE)
    // A closed fault: a helicopter whose airfield goes while it is there never takes off again by itself.
    const without = Pro.repairs ? TAKING_OFF : AI_IDLE
    this.defineState(LANDING, new HeliTakeoffOrLandingState(this, true), RELOAD_AMMO, without)
    this.defineState(RELOAD_AMMO, new JetOrHeliReloadAmmoState(this), AI_IDLE, without)
    this.defineState(RETURN_TO_DEAD_AIRFIELD, new JetOrHeliReturningToDeadAirfieldState(this), CIRCLING_DEAD_AIRFIELD, RETURN_TO_DEAD_AIRFIELD)
    this.defineState(CIRCLING_DEAD_AIRFIELD, new JetOrHeliCirclingDeadAirfieldState(this), AI_IDLE, AI_IDLE)
    this.defineState(TAXI_FROM_HANGAR, new JetOrHeliTaxiState(this, FROM_HANGAR), AI_IDLE, AI_IDLE)
  }
}

export class JetAIUpdateModuleData extends AIUpdateModuleData {
  /**
   * amount of damage to take per SEC (not per frame) when out of ammo
   * note that it's expressed as a percent of max health, not an absolute
   */
  m_outOfAmmoDamagePerSecond: Real = 0
  /** percent of distance from start (100%) to end (0%) that gives us max lift. Higher value lifts off sooner. */
  m_takeoffDistForMaxLift: Real = 0
  /** in Generals only: percent of the top speed that gives us max lift */
  m_takeoffSpeedForMaxLift: Real = 1
  /** how far off the ground to lift the drawable when taxiing */
  m_minHeight: Real = 0
  /** tweaking the park loc */
  m_parkingOffset: Real = 0
  /** our sneaky offset when attacking (or zero) */
  m_sneakyOffsetWhenAttacking: Real = 0
  /** if t, keeps its parking space reservation even when airborne */
  m_keepsParkingSpaceWhenAirborne: Bool = true
  /** if t, needs runways to takeoff/land */
  m_needsRunway: Bool = true
  /** pre-takeoff pause */
  m_takeoffPause: UnsignedInt = 0
  /** custom attacking loco */
  m_attackingLoco: LocomotorSetType = LOCOMOTORSET_NORMAL
  /** custom return-for-ammo loco */
  m_returningLoco: LocomotorSetType = LOCOMOTORSET_NORMAL
  /** if we have a custom attack loco, it persists for this long after attack is done */
  m_attackLocoPersistTime: UnsignedInt = 0
  /** how long after our attack we continue immunity */
  m_attackersMissPersistTime: UnsignedInt = 0
  /** time it takes for someone to lock-on to us. */
  m_lockonTime: UnsignedInt = 0
  /** template used for lockon. */
  m_lockonCursor: string = ''
  /** how far away the lockon cursor starts. */
  m_lockonInitialDist: Real = 100
  m_lockonFreq: Real = 0.5
  /** how many times to spin around it */
  m_lockonAngleSpin: Real = 720
  /** A Real in the C++, into which parseBool writes one byte. It is only asked whether it is 0. */
  m_lockonBlinky: Bool = false
  /** if we're idle for this long, return to base */
  m_returnToBaseIdleTime: UnsignedInt = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)

    const dataFieldParse: readonly FieldParse<JetAIUpdateModuleData>[] = [
      ['OutOfAmmoDamagePerSecond', INI.parsePercentToReal, null, 'm_outOfAmmoDamagePerSecond'],
      ['NeedsRunway', INI.parseBool, null, 'm_needsRunway'],
      ['KeepsParkingSpaceWhenAirborne', INI.parseBool, null, 'm_keepsParkingSpaceWhenAirborne'],
      ['TakeoffDistForMaxLift', INI.parsePercentToReal, null, 'm_takeoffDistForMaxLift'],
      ['TakeoffSpeedForMaxLift', INI.parsePercentToReal, null, 'm_takeoffSpeedForMaxLift'],
      ['TakeoffPause', INI.parseDurationUnsignedInt, null, 'm_takeoffPause'],
      ['MinHeight', INI.parseReal, null, 'm_minHeight'],
      ['ParkingOffset', INI.parseReal, null, 'm_parkingOffset'],
      ['SneakyOffsetWhenAttacking', INI.parseReal, null, 'm_sneakyOffsetWhenAttacking'],
      ['AttackLocomotorType', INI.parseIndexList, TheLocomotorSetNames, 'm_attackingLoco'],
      ['AttackLocomotorPersistTime', INI.parseDurationUnsignedInt, null, 'm_attackLocoPersistTime'],
      ['AttackersMissPersistTime', INI.parseDurationUnsignedInt, null, 'm_attackersMissPersistTime'],
      ['ReturnForAmmoLocomotorType', INI.parseIndexList, TheLocomotorSetNames, 'm_returningLoco'],
      ['LockonTime', INI.parseDurationUnsignedInt, null, 'm_lockonTime'],
      ['LockonCursor', INI.parseAsciiString, null, 'm_lockonCursor'],
      ['LockonInitialDist', INI.parseReal, null, 'm_lockonInitialDist'],
      ['LockonFreq', INI.parseReal, null, 'm_lockonFreq'],
      ['LockonAngleSpin', INI.parseAngleReal, null, 'm_lockonAngleSpin'],
      ['LockonBlinky', INI.parseBool, null, 'm_lockonBlinky'],
      ['ReturnToBaseIdleTime', INI.parseDurationUnsignedInt, null, 'm_returnToBaseIdleTime'],
      [null, null, null, 0],
    ]
    p.add(dataFieldParse)
  }
}

const moduleNameKey = new StaticNameKey('JetAIUpdate')

export class JetAIUpdate extends AIUpdateInterface {
  /** remember this, so that if our producer dies, we have a place to circle aimlessly */
  readonly m_producerLocation = new Coord3D()
  readonly m_mostRecentCommand: AICommandParmsStorage = new AICommandParmsStorage()
  /** Sound when afterburners on */
  readonly m_afterburnerSound = new AudioEventRTS()
  m_attackLocoExpireFrame: UnsignedInt = 0
  m_attackersMissExpireFrame: UnsignedInt = 0
  /** if nonzero, return to base at this frame when we are idle, even if not out of ammo */
  m_returnToBaseFrame: UnsignedInt = 0
  /** object(s) currently targeting us, if any */
  readonly m_targetedBy: ObjectID[] = []
  m_untargetableExpireFrame: UnsignedInt = 0
  m_lockonDrawable: Drawable | null = null
  m_flags: Int = 0
  readonly m_landingPosForHelipadStuff = new Coord3D()
  m_enginesOn: Bool = true

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_afterburnerSound.set(this.getObject()!.getTemplate()!.getPerUnitSound('Afterburner')!)
    this.m_afterburnerSound.setObjectID(this.getObject()!.getID())
  }

  override destroy(): void {
    if (this.m_lockonDrawable) {
      G.TheGameClient!.destroyDrawable(this.m_lockonDrawable)
      this.m_lockonDrawable = null
    }
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new JetAIUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getJetAIUpdateModuleData(): JetAIUpdateModuleData { return this.getModuleData() as JetAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new JetAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, JetAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getJetAIUpdate(): JetAIUpdate | null { return this }

  friend_getProducerLocation(): Coord3D { return this.m_producerLocation }
  friend_getOutOfAmmoDamagePerSecond(): Real { return this.getJetAIUpdateModuleData().m_outOfAmmoDamagePerSecond }
  friend_keepsParkingSpaceWhenAirborne(): Bool { return this.getJetAIUpdateModuleData().m_keepsParkingSpaceWhenAirborne }
  friend_needsRunway(): Bool { return this.getJetAIUpdateModuleData().m_needsRunway }
  friend_getMinHeight(): Real { return this.getJetAIUpdateModuleData().m_minHeight }
  friend_getParkingOffset(): Real { return this.getJetAIUpdateModuleData().m_parkingOffset }
  friend_getTakeoffPause(): UnsignedInt { return this.getJetAIUpdateModuleData().m_takeoffPause }
  friend_setGoalPath(path: Coord3D[] | null): void { this.getStateMachine()!.setGoalPath(path) }
  friend_setTakeoffInProgress(v: Bool): void { this.setFlag(TAKEOFF_IN_PROGRESS, v) }
  friend_setLandingInProgress(v: Bool): void { this.setFlag(LANDING_IN_PROGRESS, v) }
  friend_setTaxiInProgress(v: Bool): void { this.setFlag(TAXI_IN_PROGRESS, v) }
  friend_setUseSpecialReturnLoco(v: Bool): void { this.setFlag(USE_SPECIAL_RETURN_LOCO, v) }
  friend_setAllowCircling(v: Bool): void { this.setFlag(ALLOW_CIRCLING, v) }
  friend_getLandingPosForHelipadStuff(): Coord3D { return this.m_landingPosForHelipadStuff }
  friend_isTakeoffOrLandingInProgress(): Bool { return this.getFlag(TAKEOFF_IN_PROGRESS) || this.getFlag(LANDING_IN_PROGRESS) }

  getFlag(f: JetAIUpdate_FlagType): Bool {
    return (this.m_flags & (1 << f)) !== 0
  }

  setFlag(f: JetAIUpdate_FlagType, v: Bool): void {
    if (v) this.m_flags |= 1 << f
    else this.m_flags &= ~(1 << f)
  }

  isOutOfSpecialReloadAmmo(): Bool {
    const jet = this.getObject()!
    // if we have at least one special reload weapon,
    // AND all such weapons are out of ammo,
    // return true.
    let specials = 0
    let out = 0
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = jet.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (weapon === null || weapon.getReloadType() !== WeaponReloadType.RETURN_TO_BASE_TO_RELOAD) continue
      ++specials
      if (weapon.getStatus() === WeaponStatus.OUT_OF_AMMO) ++out
    }
    return specials > 0 && out === specials
  }

  override makeStateMachine(): AIStateMachine | null {
    if (this.getJetAIUpdateModuleData().m_needsRunway) return new JetAIStateMachine(this.getObject(), 'JetAIStateMachine')
    else return new HeliAIStateMachine(this.getObject(), 'HeliAIStateMachine')
  }

  override isIdle(): Bool {
    // we need to do this because we enter an idle state briefly between takeoff/landing in these cases,
    // but scripting relies on us never claiming to be "idle"...
    if (this.getFlag(HAS_PENDING_COMMAND)) return false

    return super.isIdle()
  }

  isReloading(): Bool {
    const stateID = this.getStateMachine()!.getCurrentStateID()
    if (stateID === RELOAD_AMMO) return true
    return false
  }

  /** only applies to jets interacting with runways. */
  override isTaxiingToParking(): Bool {
    const stateID = this.getStateMachine()!.getCurrentStateID()
    switch (stateID) {
      case TAXI_FROM_HANGAR:
      case TAXI_FROM_LANDING:
      case ORIENT_FOR_PARKING_PLACE:
      case RELOAD_AMMO:
      case TAKING_OFF_AWAIT_CLEARANCE:
      case TAXI_TO_TAKEOFF:
      case PAUSE_BEFORE_TAKEOFF:
      case TAKING_OFF:
        return true
    }
    return false
  }

  override onObjectCreated(): void {
    super.onObjectCreated()
    this.friend_setAllowAirLoco(false)
    this.chooseLocomotorSet(LOCOMOTORSET_TAXIING)
  }

  override onDelete(): void {
    super.onDelete()
    const pp = getPP(this.getObject()!.getProducerID())
    if (pp) pp.releaseSpace(this.getObject()!.getID())
  }

  getProducerLocation(): void {
    if (this.getFlag(HAS_PRODUCER_LOCATION)) return

    const jet = this.getObject()!
    const airfield = G.TheGameLogic!.findObjectByID(jet.getProducerID())
    if (airfield === null) this.m_producerLocation.set(jet.getPosition()!)
    else this.m_producerLocation.set(airfield.getPosition()!)

    /*
      if we aren't allowed to fly, then we should be parked (or at least taxiing),
      which implies we have a parking place reserved. If we don't, it's probably
      because we were directly spawned via script (or directly placed on the map).
      So, check to see if we have no parking place, and if not, quietly enable flight.
    */
    const pp = getPP(jet.getProducerID())
    if (!pp || !pp.hasReservedSpace(jet.getID())) {
      this.friend_setAllowAirLoco(true)
      this.chooseLocomotorSet(LOCOMOTORSET_NORMAL)
    } else {
      this.friend_setAllowAirLoco(false)
      this.chooseLocomotorSet(LOCOMOTORSET_TAXIING)
    }

    this.setFlag(HAS_PRODUCER_LOCATION, true)
  }

  override update(): UpdateSleepTime {
    const d = this.getJetAIUpdateModuleData()

    this.getProducerLocation()

    const jet = this.getObject()!

    const pp = getPP(this.getObject()!.getProducerID())

    // If idle & out of ammo, return
    // have to call our parent's isIdle, because we override it to never return true
    // when we have a pending command...
    const now = G.TheGameLogic!.getFrame()

    // srj sez: not 100% sure on this. calling RELOAD_AMMO "idle" allows us to get healed while reloading,
    // but might have other side effects we didn't want. if this does prove to cause a bug, be sure
    // that jets (and ESPECIALLY comanches) are still getting healed at airfields.
    if (super.isIdle() || this.getStateMachine()!.getCurrentStateID() === RELOAD_AMMO) {
      if (pp !== null) {
        if (!this.getFlag(ALLOW_AIR_LOCO) &&
            !this.getFlag(HAS_PENDING_COMMAND) &&
            jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD) &&
            jet.getBodyModule()!.getHealth() === jet.getBodyModule()!.getMaxHealth()) {
          // we're completely healed, so take off again
          pp.setHealee(jet, false)
          this.friend_setAllowAirLoco(true)
          this.getStateMachine()!.clear()
          this.setLastCommandSource(CMD_FROM_AI)
          this.getStateMachine()!.setState(TAKING_OFF_AWAIT_CLEARANCE)
        } else {
          pp.setHealee(jet, !this.getFlag(ALLOW_AIR_LOCO))
        }
      }

      // note that we might still have weapons with ammo, but still be forced to return to reload.
      if (this.isOutOfSpecialReloadAmmo() && this.getFlag(ALLOW_AIR_LOCO)) {
        this.m_returnToBaseFrame = 0

        // this is really a "just-in-case" to ensure the targeter list doesn't spin out of control (srj)
        this.pruneDeadTargeters()

        this.setFlag(USE_SPECIAL_RETURN_LOCO, true)
        this.setLastCommandSource(CMD_FROM_AI)
        this.getStateMachine()!.setState(RETURNING_FOR_LANDING)
      } else if (this.getFlag(HAS_PENDING_COMMAND) &&
                 // srj sez: if we are reloading ammo, wait will we are done before processing the pending command.
                 this.getStateMachine()!.getCurrentStateID() !== RELOAD_AMMO) {
        this.m_returnToBaseFrame = 0

        const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION, CMD_FROM_AI) // values don't matter, will be wiped by next line
        this.m_mostRecentCommand.reconstitute(parms)
        this.setFlag(HAS_PENDING_COMMAND, false)

        this.aiDoCommand(parms)
      } else if (this.m_returnToBaseFrame !== 0 && now >= this.m_returnToBaseFrame && this.getFlag(ALLOW_AIR_LOCO)) {
        this.m_returnToBaseFrame = 0
        this.setFlag(USE_SPECIAL_RETURN_LOCO, false)
        this.setLastCommandSource(CMD_FROM_AI)
        this.getStateMachine()!.setState(RETURNING_FOR_LANDING)
      } else if (this.m_returnToBaseFrame === 0 && d.m_returnToBaseIdleTime > 0 && this.getFlag(ALLOW_AIR_LOCO)) {
        this.m_returnToBaseFrame = (now + d.m_returnToBaseIdleTime) >>> 0
      }
    } else {
      if (pp !== null) pp.setHealee(this.getObject(), false)
      this.m_returnToBaseFrame = 0
      if (this.getFlag(ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD) &&
          this.isOutOfSpecialReloadAmmo() && this.getFlag(ALLOW_AIR_LOCO)) {
        this.setFlag(USE_SPECIAL_RETURN_LOCO, true)
        this.setFlag(HAS_PENDING_COMMAND, true)
        this.setFlag(ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, false)
        this.setLastCommandSource(CMD_FROM_AI)
        this.getStateMachine()!.setState(RETURNING_FOR_LANDING)
      }
    }

    let minHeight = this.friend_getMinHeight()
    if (pp) minHeight = fround(minHeight + pp.getLandingDeckHeightOffset())

    const draw = jet.getDrawable()
    if (draw !== null) {
      const id = this.getStateMachine()!.getCurrentStateID()
      const needToCheckMinHeight = (id >= JETAISTATETYPE_FIRST && id <= JETAISTATETYPE_LAST) ||
        !jet.isAboveTerrain() ||
        !this.getFlag(ALLOW_AIR_LOCO)
      if (needToCheckMinHeight || jet.getStatusBits().test(OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        const ht = jet.isAboveTerrain() ? jet.getHeightAboveTerrain() : 0
        if (ht < minHeight) {
          const tmp = scratchMatrix
          tmp.Set_Z_Translation(fround(minHeight - ht))
          draw.setInstanceMatrix(tmp)
        } else {
          draw.setInstanceMatrix(null)
        }
      } else {
        draw.setInstanceMatrix(null)
      }
    }

    const physics = jet.getPhysics()!
    if (physics.getVelocityMagnitude() > 0 && this.getFlag(ALLOW_AIR_LOCO)) jet.setModelConditionState(ModelConditionFlagType.MODELCONDITION_JETEXHAUST)
    else jet.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_JETEXHAUST)

    if (jet.testStatus(OBJECT_STATUS_IS_ATTACKING)) {
      this.m_attackLocoExpireFrame = (now + d.m_attackLocoPersistTime) >>> 0
      this.m_attackersMissExpireFrame = (now + d.m_attackersMissPersistTime) >>> 0
    } else {
      if (this.m_attackLocoExpireFrame !== 0 && now >= this.m_attackLocoExpireFrame) {
        this.m_attackLocoExpireFrame = 0
        if (Pro.repairs) this.chooseLocomotorSet(LOCOMOTORSET_NORMAL) // A closed fault: whose attack is called off flies on as fast as in an attack.
      }
      if (this.m_attackersMissExpireFrame !== 0 && now >= this.m_attackersMissExpireFrame) this.m_attackersMissExpireFrame = 0
    }

    if (this.m_untargetableExpireFrame !== 0 && now >= this.m_untargetableExpireFrame) this.m_untargetableExpireFrame = 0

    this.positionLockon()

    if (this.m_attackLocoExpireFrame !== 0) {
      this.chooseLocomotorSet(d.m_attackingLoco)
    } else if (this.getFlag(USE_SPECIAL_RETURN_LOCO)) {
      this.chooseLocomotorSet(d.m_returningLoco)
    }

    if (!jet.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
      const draw = jet.getDrawable()
      if (draw) {
        if (this.getFlag(TAKEOFF_IN_PROGRESS) ||
            this.getFlag(LANDING_IN_PROGRESS) ||
            this.getObject()!.isSignificantlyAboveTerrain() ||
            this.isMoving() ||
            this.isWaitingForPath()) {
          if (!this.m_enginesOn) {
            // We just started moving, therefore turn on the engines!
            draw.enableAmbientSound(true)
            this.m_enginesOn = true
          }
        } else if (this.m_enginesOn) {
          // We're no longer moving, so turn off the engines!
          draw.enableAmbientSound(false)
          this.m_enginesOn = false
        }
      }
    }

    super.update()
    /// @todo srj -- someday, make sleepy. for now, must not sleep.
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override chooseLocomotorSet(wst: LocomotorSetType): Bool {
    const d = this.getJetAIUpdateModuleData()
    if (!this.getFlag(ALLOW_AIR_LOCO)) {
      wst = LOCOMOTORSET_TAXIING
    } else if (this.m_attackLocoExpireFrame !== 0) {
      wst = d.m_attackingLoco
    } else if (this.getFlag(USE_SPECIAL_RETURN_LOCO)) {
      wst = d.m_returningLoco
    }
    return super.chooseLocomotorSet(wst)
  }

  override setLocomotorGoalNone(): void {
    if ((this.getFlag(TAKEOFF_IN_PROGRESS) || this.getFlag(LANDING_IN_PROGRESS)) &&
        this.getFlag(ALLOW_AIR_LOCO) && !this.getFlag(ALLOW_CIRCLING)) {
      const jet = this.getObject()!
      const desiredPos = scratchDesiredPos.set(jet.getPosition()!)
      const dir = jet.getUnitDirectionVector2D()!
      desiredPos.x = fround(desiredPos.x + fround(dir.x * 1000))
      desiredPos.y = fround(desiredPos.y + fround(dir.y * 1000))
      this.setLocomotorGoalPositionExplicit(desiredPos)
    } else {
      super.setLocomotorGoalNone()
    }
  }

  override getSneakyTargetingOffset(offset: Coord3D | null): Bool {
    if (this.m_attackersMissExpireFrame !== 0 && G.TheGameLogic!.getFrame() < this.m_attackersMissExpireFrame) {
      if (offset) {
        const d = this.getJetAIUpdateModuleData()
        const jet = this.getObject()!
        const dir = jet.getUnitDirectionVector2D()!
        offset.x = fround(dir.x * d.m_sneakyOffsetWhenAttacking)
        offset.y = fround(dir.y * d.m_sneakyOffsetWhenAttacking)
        offset.z = 0
      }
      return true
    } else {
      return false
    }
  }

  pruneDeadTargeters(): void {
    for (let it = 0; it < this.m_targetedBy.length; /* empty */) {
      if (G.TheGameLogic!.findObjectByID(this.m_targetedBy[it]!) === null) this.m_targetedBy.splice(it, 1)
      else ++it
    }
  }

  /** `isHeard`: with Rust he hears it from there. */
  positionLockon(isHeard = true): void {
    if (!this.m_lockonDrawable) return

    if (this.m_untargetableExpireFrame === 0) {
      G.TheGameClient!.destroyDrawable(this.m_lockonDrawable)
      this.m_lockonDrawable = null
      return
    }

    const d = this.getJetAIUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()
    const remaining = (this.m_untargetableExpireFrame - now) >>> 0
    const elapsed = (d.m_lockonTime - remaining) >>> 0

    const pos = scratchLockonPos.set(this.getObject()!.getPosition()!)
    const frac = fround(fround(remaining) / fround(d.m_lockonTime))
    const finalDist = this.getObject()!.getGeometryInfo().getBoundingCircleRadius()
    const dist = fround(finalDist + fround(fround(d.m_lockonInitialDist - finalDist) * frac))
    const angle = fround(d.m_lockonAngleSpin * frac)

    pos.x = fround(pos.x + fround(Cos(angle) * dist))
    pos.y = fround(pos.y + fround(Sin(angle) * dist))
    // pos.z is untouched

    this.m_lockonDrawable.setPosition(pos)
    const dx = fround(this.getObject()!.getPosition()!.x - pos.x)
    const dy = fround(this.getObject()!.getPosition()!.y - pos.y)
    if (dx !== 0 || dy !== 0) this.m_lockonDrawable.setOrientation(WWMath.Atan2(dy, dx))

    // the Gaussian sum, to avoid keeping a running total:
    //
    //    1+2+3+...n = n*(n+1)/2
    //
    const elapsedTimeSumPrev = fround(fround(0.5 * fround((elapsed - 1) >>> 0)) * fround(elapsed))
    const elapsedTimeSumCurr = fround(elapsedTimeSumPrev + fround(elapsed))
    const factor = fround(d.m_lockonFreq / fround(d.m_lockonTime))
    const lastPhase = (toInt(fround(factor * elapsedTimeSumPrev)) & 1) !== 0
    const thisPhase = (toInt(fround(factor * elapsedTimeSumCurr)) & 1) !== 0

    if (isHeard && lastPhase && !thisPhase) {
      const lockonSound = G.TheAudio!.getMiscAudio()!.m_lockonTickSound.clone()
      lockonSound.setObjectID(this.getObject()!.getID())
      G.TheAudio!.addAudioEvent(lockonSound)
      if (d.m_lockonBlinky) this.m_lockonDrawable.setDrawableHidden(false)
    } else {
      if (d.m_lockonBlinky) this.m_lockonDrawable.setDrawableHidden(true)
    }
  }

  buildLockonDrawableIfNecessary(isHeard = true): void {
    if (this.m_untargetableExpireFrame === 0) return

    const d = this.getJetAIUpdateModuleData()
    if (d.m_lockonCursor !== '' && this.m_lockonDrawable === null) {
      const tt = G.TheThingFactory!.findTemplate(d.m_lockonCursor)
      if (tt) this.m_lockonDrawable = G.TheThingFactory!.newDrawable(tt)
    }
    this.positionLockon(isHeard)
  }

  override addTargeter(id: ObjectID, add: Bool): void {
    const d = this.getJetAIUpdateModuleData()
    const lockonTime = d.m_lockonTime
    if (lockonTime !== 0) {
      const it = this.m_targetedBy.indexOf(id)
      if (add) {
        if (it === -1) {
          this.m_targetedBy.push(id)
          if (this.m_untargetableExpireFrame === 0 && this.m_targetedBy.length === 1) {
            this.m_untargetableExpireFrame = (G.TheGameLogic!.getFrame() + lockonTime) >>> 0
            this.buildLockonDrawableIfNecessary()
          }
        }
      } else {
        if (it !== -1) {
          this.m_targetedBy.splice(it, 1)
          if (this.m_targetedBy.length === 0) this.m_untargetableExpireFrame = 0
        }
      }
    }
  }

  override isTemporarilyPreventingAimSuccess(): Bool {
    return this.m_untargetableExpireFrame !== 0 && G.TheGameLogic!.getFrame() < this.m_untargetableExpireFrame
  }

  override isAllowedToMoveAwayFromUnit(): Bool {
    // parked (or landing) units don't get to do this.
    if (!this.getFlag(ALLOW_AIR_LOCO) || this.getFlag(TAKEOFF_IN_PROGRESS) || this.getFlag(LANDING_IN_PROGRESS)) return false

    return super.isAllowedToMoveAwayFromUnit()
  }

  override isDoingGroundMovement(): Bool {
    // srj per jba: Air units should never be doing ground movement, even when taxiing...
    // (exception: see getTreatAsAircraftForLocoDistToGoal)
    return false
  }

  override getTreatAsAircraftForLocoDistToGoal(): Bool {
    // exception to isDoingGroundMovement: should never treat as aircraft for dist-to-goal when taxiing.
    if (this.getFlag(TAXI_IN_PROGRESS)) {
      return false
    } else {
      return super.getTreatAsAircraftForLocoDistToGoal()
    }
  }

  /** Follow the path defined by the given array of points */
  override privateFollowPath(path: Coord3D[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType, exitProduction: Bool): void {
    if (exitProduction) {
      this.getStateMachine()!.clear()
      if (ignoreObject) this.ignoreObstacle(ignoreObject)
      this.setLastCommandSource(cmdSource)
      if (this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) this.getStateMachine()!.setState(TAKING_OFF_AWAIT_CLEARANCE)
      else this.getStateMachine()!.setState(TAXI_FROM_HANGAR)
    } else {
      super.privateFollowPath(path, ignoreObject, cmdSource, exitProduction)
    }
  }

  override privateFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    // nothing yet... might need to override. not sure. (srj)
    super.privateFollowPathAppend(pos, cmdSource)
  }

  doLandingCommand(airfield: Object | null, cmdSource: CommandSourceType): void {
    if (this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
      this.m_landingPosForHelipadStuff.set(airfield!.getPosition()!)

      const tmp = new Coord3D()
      const options = new FindPositionOptions()
      options.maxRadius = fround(airfield!.getGeometryInfo().getBoundingCircleRadius() * 10)
      if (G.ThePartitionManager!.findPositionAround(this.m_landingPosForHelipadStuff, options, tmp)) this.m_landingPosForHelipadStuff.set(tmp)
    }

    for (const i of airfield!.getBehaviorModules()) {
      const pp = i.getParkingPlaceBehaviorInterface()
      if (pp === null) continue

      if (this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD) ||
          pp.reserveSpace(this.getObject()!.getID(), this.friend_getParkingOffset(), null)) {
        // if we had a space at another airfield, release it
        const oldPP = getPP(this.getObject()!.getProducerID())
        if (oldPP !== null && oldPP !== pp) oldPP.releaseSpace(this.getObject()!.getID())

        this.getObject()!.setProducer(airfield)
        this.setFlag(USE_SPECIAL_RETURN_LOCO, false)
        this.setFlag(ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, false)
        this.setLastCommandSource(cmdSource)
        this.getStateMachine()!.setState(RETURNING_FOR_LANDING)
        return
      }
    }
  }

  override notifyVictimIsDead(): void {
    if (this.getJetAIUpdateModuleData().m_needsRunway) this.m_returnToBaseFrame = G.TheGameLogic!.getFrame()
  }

  /** Enter the given object */
  override privateEnter(objectToEnter: Object | null, cmdSource: CommandSourceType): void {
    // we are already landing. just ignore it.
    if (this.getFlag(LANDING_IN_PROGRESS)) return

    if (!G.TheActionManager!.canEnterObject(this.getObject(), objectToEnter, cmdSource, CanEnterType.DONT_CHECK_CAPACITY)) return

    this.doLandingCommand(objectToEnter, cmdSource)
  }

  /** Get repaired at the repair depot */
  override privateGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void {
    // we are already landing. just ignore it.
    if (this.getFlag(LANDING_IN_PROGRESS)) return

    // sanity, if we can't get repaired from here get out of here
    if (G.TheActionManager!.canGetRepairedAt(this.getObject(), repairDepot, cmdSource) === false) return

    // dock with the repair depot
    this.doLandingCommand(repairDepot, cmdSource)
  }

  isParkedAt(obj: Object | null): Bool {
    if (!this.getFlag(ALLOW_AIR_LOCO) &&
        !this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD) &&
        obj !== null) {
      const airfield = ref<Object | null>(null)
      const pp = getPP(this.getObject()!.getProducerID(), airfield)
      if (pp !== null && airfield.value !== null && airfield.value === obj) return true
    }

    return false
  }

  override aiDoCommand(parms: AICommandParms | null): void {
    // call this from aiDoCommand as well as update, because this can
    // be called before update ever is... if the unit is placed on a map,
    // and a script tells it to do something with a condition of TRUE!
    this.getProducerLocation()

    if (!this.isAllowedToRespondToAiCommands(parms)) return

    // note that we always store this, even if nothing will be "pending".
    this.m_mostRecentCommand.store(parms!)

    if (this.getFlag(TAKEOFF_IN_PROGRESS) || this.getFlag(LANDING_IN_PROGRESS)) {
      // have to wait for takeoff or landing to complete, just store the sucker
      this.setFlag(HAS_PENDING_COMMAND, true)
      return
    } else if (parms!.m_cmd === AICommandType.AICMD_IDLE && this.getStateMachine()!.getCurrentStateID() === RELOAD_AMMO) {
      // uber-special-case... if we are told to idle, but are reloading ammo, ignore it for now,
      // since we're already doing "nothing" and responding to this will cease our reload...
      // don't just return, tho, in case we were (say) reloading during a guard stint.
      this.setFlag(HAS_PENDING_COMMAND, true)
      return
    } else if (!RTS.GENERALS && parms!.m_cmd === AICommandType.AICMD_IDLE && this.getObject()!.isAirborneTarget() && !this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
      this.getStateMachine()!.clear()
      this.setLastCommandSource(CMD_FROM_AI)
      this.getStateMachine()!.setState(RETURNING_FOR_LANDING)
      return
    } else if (!this.getFlag(ALLOW_AIR_LOCO)) {
      switch (parms!.m_cmd) {
        case AICommandType.AICMD_IDLE:
        case AICommandType.AICMD_BUSY:
        case AICommandType.AICMD_FOLLOW_EXITPRODUCTION_PATH:
          // don't need (or want) to take off for these
          break

        case AICommandType.AICMD_ENTER:
        case AICommandType.AICMD_GET_REPAIRED:
          // if we're already parked at the airfield in question, just ignore.
          if (this.isParkedAt(parms!.m_obj)) return

          // else fall thru to the default case!

        default: {
          // A closed fault: who has no ammunition takes off for an attack all the same, and comes back. Now he goes when he has it.
          if (Pro.repairs && this.isOutOfSpecialReloadAmmo() && ATTACKS.has(parms!.m_cmd)) {
            this.setFlag(HAS_PENDING_COMMAND, true)
            return
          }

          // nuke any existing pending cmd
          this.m_mostRecentCommand.store(parms!)
          this.setFlag(HAS_PENDING_COMMAND, true)

          this.getStateMachine()!.clear()
          this.setLastCommandSource(CMD_FROM_AI)
          this.getStateMachine()!.setState(TAKING_OFF_AWAIT_CLEARANCE)

          return
        }
      }
    }

    switch (parms!.m_cmd) {
      case AICommandType.AICMD_GUARD_POSITION:
      case AICommandType.AICMD_GUARD_OBJECT:
      case AICommandType.AICMD_GUARD_AREA:
      case AICommandType.AICMD_HUNT:
      case AICommandType.AICMD_GUARD_RETALIATE:
        this.setFlag(ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, true)
        break
      default:
        this.setFlag(ALLOW_INTERRUPT_AND_RESUME_OF_CUR_STATE_FOR_RELOAD, false)
        break
    }

    this.setFlag(HAS_PENDING_COMMAND, false)
    super.aiDoCommand(parms)
  }

  friend_setAllowAirLoco(allowAirLoco: Bool): void {
    this.setFlag(ALLOW_AIR_LOCO, allowAirLoco)
  }

  friend_enableAfterburners(v: Bool): void {
    const jet = this.getObject()!
    if (v) {
      jet.setModelConditionState(ModelConditionFlagType.MODELCONDITION_JETAFTERBURNER)
      if (!this.m_afterburnerSound.isCurrentlyPlaying()) {
        this.m_afterburnerSound.setObjectID(jet.getID())
        this.m_afterburnerSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_afterburnerSound))
      }
    } else {
      jet.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_JETAFTERBURNER)
      if (this.m_afterburnerSound.isCurrentlyPlaying()) G.TheAudio!.removeAudioEvent(this.m_afterburnerSound.getPlayingHandle())
    }
  }

  friend_getPendingCommandType(): AICommandType {
    if (this.getFlag(HAS_PENDING_COMMAND)) return this.m_mostRecentCommand.getCommandType()
    return AICommandType.AICMD_NO_COMMAND
  }

  friend_purgePendingCommand(): void {
    this.setFlag(HAS_PENDING_COMMAND, false)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    xfer!.xferCoord3D(this.m_producerLocation)
    this.m_mostRecentCommand.doXfer(xfer)
    xfer!.xferUnsignedInt(refTo(this, 'm_attackLocoExpireFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_attackersMissExpireFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_returnToBaseFrame'))
    xfer!.xferSTLObjectIDList(this.m_targetedBy)

    xfer!.xferUnsignedInt(refTo(this, 'm_untargetableExpireFrame'))

    // Set on create.
    // AudioEventRTS m_afterburnerSound; ///< Sound when afterburners on

    const drawName = ref('')
    if (this.m_lockonDrawable) drawName.value = this.m_lockonDrawable.getTemplate()!.getName()
    xfer!.xferAsciiString(drawName)
    if (drawName.value !== '' && this.m_lockonDrawable === null) {
      const tt = G.TheThingFactory!.findTemplate(drawName.value)
      if (tt) this.m_lockonDrawable = G.TheThingFactory!.newDrawable(tt)
    }
    xfer!.xferInt(refTo(this, 'm_flags'))

    if (version.value >= 2) {
      xfer!.xferBool(refTo(this, 'm_enginesOn'))
    } else {
      // We don't have to be accurate -- this is a patch.
      if (this.getFlag(TAKEOFF_IN_PROGRESS) || this.getFlag(LANDING_IN_PROGRESS) || this.getObject()!.isSignificantlyAboveTerrain() ||
          this.getObject()!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
        this.m_enginesOn = true
      } else {
        this.m_enginesOn = false
      }
    }
  }

  /** Load post process */
  override loadPostProcess(): void {
    // When drawables are created, so are their ambient sounds. After loading, only turn off the
    // ambient sound if the engine is off.
    if (!this.m_enginesOn) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.stopAmbientSound()
    }

    // extend base class
    super.loadPostProcess()
  }
}
