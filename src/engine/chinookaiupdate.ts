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

// Translated to TypeScript and changed: ChinookAIUpdate.cpp and ChinookAIUpdate.h.

import {
  AICommandParms, AICommandParmsStorage, AICommandType, AIFreeToExitType, AIMoveToState, AIStateMachine, AIStateType, type AIUpdateInterface, CanEnterType, ChinookFlightStatus, CommandSourceType, Coord3D,
  DisabledType, type Drawable, DrawableID, ExitDoorType, type FieldParse, FindPositionOptions, G, GameClientRandomValueReal, GameLogicRandomValue, INI, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType,
  MAKE_OBJECT_STATUS_MASK, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectShroudStatus, ObjectStatusTypes, type ParkingPlaceBehaviorInterface,
  PathfindLayerEnum, RGBColor, Region3D, State, type StateExitType, type StateMachine, StateReturnType, StaticNameKey, SupplyTruckAIUpdate, SupplyTruckAIUpdateModuleData, type Thing, type UpdateSleepTime,
  type UpgradeTemplate, type Xfer, XferMode, XferType, ref, refTo, sqr, RTS, Sqrt, Pro, GuardTargetType,
} from './all.ts'

const fround = Math.fround

const BIGNUM = 99999

/** These must be distinct (numerically) from AIStateType. */
const ChinookAIStateType = {
  ChinookAIStateType_FIRST: 1000,
  TAKING_OFF: 1001,
  LANDING: 1002,
  MOVE_TO_AND_LAND: 1003,
  MOVE_TO_AND_EVAC: 1004,
  LAND_AND_EVAC: 1005,
  EVAC_AND_TAKEOFF: 1006,
  MOVE_TO_AND_EVAC_AND_EXIT: 1007,
  LAND_AND_EVAC_AND_EXIT: 1008,
  EVAC_AND_EXIT: 1009,
  TAKEOFF_AND_EXIT: 1010,
  HEAD_OFF_MAP: 1011,
  MOVE_TO_COMBAT_DROP: 1012,
  DO_COMBAT_DROP: 1013,
  MOVE_TO_AND_EVAC_AND_EXIT_INIT: 1014,
} as const
const {
  TAKING_OFF, LANDING, MOVE_TO_AND_LAND, MOVE_TO_AND_EVAC, LAND_AND_EVAC, EVAC_AND_TAKEOFF, MOVE_TO_AND_EVAC_AND_EXIT, LAND_AND_EVAC_AND_EXIT, EVAC_AND_EXIT, TAKEOFF_AND_EXIT, HEAD_OFF_MAP,
  MOVE_TO_COMBAT_DROP, DO_COMBAT_DROP, MOVE_TO_AND_EVAC_AND_EXIT_INIT,
} = ChinookAIStateType

const { AI_IDLE } = AIStateType
const { STATE_CONTINUE, STATE_SUCCESS, STATE_FAILURE } = StateReturnType
const { CHINOOK_TAKING_OFF, CHINOOK_FLYING, CHINOOK_DOING_COMBAT_DROP, CHINOOK_LANDING, CHINOOK_LANDED } = ChinookFlightStatus
const { CMD_FROM_PLAYER, CMD_FROM_SCRIPT, CMD_FROM_AI } = CommandSourceType

const RIDER8 = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_RIDER8)

const nk = new StaticNameKey('ChinookAIUpdate')

/** The variables of the file. The template is undefined until getUpgradedSupplyBoost is called for the first time. */
export const ChinookAIUpdateFile = {
  supplyLinesTemplate: undefined as UpgradeTemplate | null | undefined,
}

/** Of functions that run each frame. */
const mapRegion = new Region3D()
const washPos = new Coord3D()

function calcDistSqr(a: Coord3D, b: Coord3D): number {
  return fround(fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y))) + sqr(fround(a.z - b.z)))
}

function getPotentialRappeller(obj: Object): Object | null {
  const items = obj.getContain() ? obj.getContain()!.getContainedItemsList() : null
  if (items) {
    for (const rider of items) {
      if (rider!.isKindOf(KindOfType.KINDOF_CAN_RAPPEL)) return rider
    }
  }
  return null
}

class ChinookEvacuateState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'ChinookEvacuateState')
  }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    if (obj.getContain()) obj.getContain()!.removeAllContained(false)
    obj.getTeam()!.setActive() // why? I don't know.
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    return STATE_SUCCESS
  }
}

/**
 * I'm outta here.
 *
 * The C++ has a function onExit() here that clears OBJECT_STATUS_RIDER8. It lacks the parameter of State::onExit, so it overrides nothing, nobody calls it, and the status stays.
 */
class ChinookHeadOffMapState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'ChinookHeadOffMapState')
  }

  override crc(xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {}
  override loadPostProcess(): void {}

  /** Give move order out of town */
  override onEnter(): StateReturnType {
    const owner = this.getMachineOwner()!
    const ai = owner.getAIUpdateInterface() as ChinookAIUpdate

    if (RTS.GENERALS) {
      // just keep moving straight ahead till we exit the map.
      const exitCoord = owner.getPosition()!.clone()
      const dir = owner.getUnitDirectionVector2D()!
      const terrainExtent = new Region3D()
      G.TheTerrainLogic!.getExtent(terrainExtent)
      const distance = fround(fround(1.2) * Sqrt(fround(sqr(fround(terrainExtent.hi.x - terrainExtent.lo.x)) + sqr(fround(terrainExtent.hi.y - terrainExtent.lo.y)))))
      exitCoord.x = fround(exitCoord.x + fround(dir.x * distance))
      exitCoord.y = fround(exitCoord.y + fround(dir.y * distance))
      ai.aiMoveToPosition(exitCoord, CMD_FROM_AI)
    } else {
      owner.setStatus(RIDER8)
      ai.aiMoveToPosition(ai.getOriginalPosition(), CMD_FROM_AI)
    }
    ai.getCurLocomotor()!.setAllowInvalidPosition(true)

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const owner = this.getMachineOwner()!

    G.TheTerrainLogic!.getExtentIncludingBorder(mapRegion)
    if (!mapRegion.isInRegionNoZ(owner.getPosition()!)) {
      G.TheGameLogic!.destroyObject(owner)
      return STATE_SUCCESS
    }

    return STATE_CONTINUE
  }
}

class ChinookTakeoffOrLandingState extends State {
  m_destLoc = new Coord3D()
  declare m_landing: boolean

  constructor(machine: StateMachine, landing: boolean) {
    super(machine, 'ChinookTakeoffOrLandingState')
    this.m_landing = landing
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferCoord3D(this.m_destLoc)
    xfer.xferBool(refTo(this, 'm_landing'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate

    ai.friend_setFlightStatus(this.m_landing ? CHINOOK_LANDING : CHINOOK_TAKING_OFF)

    if (this.m_landing) {
      // A chinook given transport duty loses his supplies.
      while (ai.loseOneBox());
    }

    // kill any drift...
    obj.getPhysics()!.scrubVelocity2D(0)

    ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_NORMAL)
    const loco = ai.getCurLocomotor()!
    loco.setUsePreciseZPos(true)
    loco.setUltraAccurate(true)

    const m_destLoc = this.m_destLoc
    m_destLoc.set(obj.getPosition()!)
    const onlyHealthyBridges = true // ignore dead bridges.
    let layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(m_destLoc, onlyHealthyBridges)
    m_destLoc.z = G.TheTerrainLogic!.getLayerHeight(m_destLoc.x, m_destLoc.y, layerAtDest)
    if (this.m_landing) {
      const tmp = new Coord3D()
      const options = new FindPositionOptions()
      options.maxRadius = fround(obj.getGeometryInfo().getBoundingCircleRadius() * 100)
      if (G.ThePartitionManager!.findPositionAround(m_destLoc, options, tmp)) {
        m_destLoc.set(tmp)
        G.TheAI!.pathfinder()!.adjustToLandingDestination(obj, m_destLoc)
      }
      // recalc, since it may have changed. note that findPositionAround() will ALWAYS
      // return a position on the ground proper, so if our initial search start pos was
      // above a bridge, this will put us below the bridge, which would be unfortunate.
      // so recheck to be sure. (note that the partitionmgr is 2d-only, so if it sez that
      // the position on the ground at that xy is clear, it will be clear for both the
      // ground proper and the bridge itself.) also note: don't call objectInteractsWithBridgeLayer(),
      // since it assumes that things that aren't close in z shouldn't interact.
      tmp.set(m_destLoc)
      tmp.z = obj.getPosition()!.z
      layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(tmp, onlyHealthyBridges)
      m_destLoc.z = G.TheTerrainLogic!.getLayerHeight(m_destLoc.x, m_destLoc.y, layerAtDest)
      obj.setLayer(layerAtDest)
    } else {
      m_destLoc.z = fround(m_destLoc.z + loco.getPreferredHeight())
      obj.setLayer(PathfindLayerEnum.LAYER_GROUND)
    }

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    if (obj.isEffectivelyDead()) return STATE_FAILURE

    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate

    ai.setLocomotorGoalPositionExplicit(this.m_destLoc)

    const THRESH = 3
    const THRESH_SQR = THRESH * THRESH
    if (calcDistSqr(obj.getPosition()!, this.m_destLoc) <= THRESH_SQR) return STATE_SUCCESS

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate

    ai.friend_setFlightStatus(this.m_landing ? CHINOOK_LANDED : CHINOOK_FLYING)

    // Paranoia checks - sometimes onExit is called when we are
    // shutting down, and not all pieces are valid.  CurLocomotor
    // is definitely null in some cases. jba.
    const loco = ai.getCurLocomotor()
    if (loco) {
      loco.setUsePreciseZPos(false)
      loco.setUltraAccurate(false)
      // don't restore lift if dead -- this may fight with JetSlowDeathBehavior!
      if (!obj.isEffectivelyDead()) loco.setMaxLift(BIGNUM)
    }

    if (this.m_landing) {
      ai.chooseLocomotorSet(LocomotorSetType.LOCOMOTORSET_TAXIING)
    } else {
      // when takeoff is complete, always go back to layer-ground, rather than
      // some bridge layer.
      obj.setLayer(PathfindLayerEnum.LAYER_GROUND)
    }
  }
}

/** Without a drawable the C++ leaves speed and lengths of the rope unset; here they are 0. */
class RopeInfo {
  ropeDrawable: Drawable | null = null
  /** used only during save-load process */
  ropeID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  dropStartMtx = new Matrix3D()
  ropeSpeed = 0
  ropeLen = 0
  ropeLenMax = 0
  nextDropTime = 0
  rappellerIDs: ObjectID[] = []

  set(that: RopeInfo): this {
    this.ropeDrawable = that.ropeDrawable
    this.ropeID = that.ropeID
    this.dropStartMtx.set(that.dropStartMtx)
    this.ropeSpeed = that.ropeSpeed
    this.ropeLen = that.ropeLen
    this.ropeLenMax = that.ropeLenMax
    this.nextDropTime = that.nextDropTime
    this.rappellerIDs = [...that.rappellerIDs]
    return this
  }
}

export class ChinookCombatDropState extends State {
  m_ropes: RopeInfo[] = []

  constructor(machine: StateMachine) {
    super(machine, 'ChinookCombatDropState')
  }

  removeDoneRappellers(): void {
    for (const { rappellerIDs } of this.m_ropes) {
      for (let oit = 0; oit < rappellerIDs.length; ) {
        const rappeller = G.TheGameLogic!.findObjectByID(rappellerIDs[oit]!)
        if (rappeller === null || rappeller.isEffectivelyDead() || !rappeller.isAboveTerrain() || (Pro.repairs && rappeller.getContainedBy())) rappellerIDs.splice(oit, 1)
        else ++oit
      }
    }
  }

  static initRopeParms(rope: Drawable, length: number, width: number, color: RGBColor, wobbleLen: number, wobbleAmp: number, wobbleRate: number): void {
    for (const d of rope.getDrawModules()) {
      const tdi = d.getRopeDrawInterface()
      if (tdi !== null) tdi.initRopeParms(length, width, color, wobbleLen, wobbleAmp, wobbleRate)
    }
  }

  static setRopeCurLen(rope: Drawable, length: number): void {
    for (const d of rope.getDrawModules()) {
      const tdi = d.getRopeDrawInterface()
      if (tdi !== null) tdi.setRopeCurLen(length)
    }
  }

  static setRopeSpeed(rope: Drawable, curSpeed: number, maxSpeed: number, accel: number): void {
    for (const d of rope.getDrawModules()) {
      const tdi = d.getRopeDrawInterface()
      if (tdi !== null) tdi.setRopeSpeed(curSpeed, maxSpeed, accel)
    }
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    const numRopes = ref(this.m_ropes.length)
    xfer.xferInt(numRopes)

    if (version.value >= 2) {
      if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        if (this.m_ropes.length !== 0) throw new Error('SC_INVALID_DATA')
      }

      for (let i = 0; i < numRopes.value; ++i) {
        const info = new RopeInfo()
        if (xfer.getXferMode() === XferMode.XFER_SAVE) {
          info.set(this.m_ropes[i]!)
          // always overwrite this, since it's probably stale
          info.ropeID = info.ropeDrawable ? info.ropeDrawable.getID() : DrawableID.INVALID_DRAWABLE_ID
        }
        xfer.xferDrawableID(refTo(info, 'ropeID'))
        xfer.xferMatrix3D(info.dropStartMtx)
        xfer.xferReal(refTo(info, 'ropeSpeed'))
        xfer.xferReal(refTo(info, 'ropeLen'))
        xfer.xferReal(refTo(info, 'ropeLenMax'))
        xfer.xferUnsignedInt(refTo(info, 'nextDropTime'))
        xfer.xferSTLObjectIDList(info.rappellerIDs)
        if (xfer.getXferMode() === XferMode.XFER_LOAD) {
          info.ropeDrawable = null // filled in via loadPostProcess
          this.m_ropes[i] = info
        }
      }
    }
  }

  override loadPostProcess(): void {
    for (const it of this.m_ropes) {
      it.ropeDrawable = G.TheGameClient!.findDrawableByID(it.ropeID)
      // always nuke this, since we're done with it till we save/load again
      it.ropeID = DrawableID.INVALID_DRAWABLE_ID
    }
  }

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const draw = obj.getDrawable()
    if (draw === null) return STATE_FAILURE

    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate
    const d = ai.friend_getData()

    obj.setDisabled(DisabledType.DISABLED_HELD)
    ai.friend_setFlightStatus(CHINOOK_DOING_COMBAT_DROP)

    // A chinook given combat drop duty also loses his supplies.
    while (ai.loseOneBox());

    const now = G.TheGameLogic!.getFrame()

    const ropeTmpl = G.TheThingFactory!.findTemplate(d.m_ropeName)

    const MAX_BONES = 32
    const ropePos = Array.from({ length: MAX_BONES }, () => new Coord3D())
    const dropMtx = Array.from({ length: MAX_BONES }, () => new Matrix3D())

    const ropeCount = draw.getPristineBonePositions('RopeStart', 1, ropePos, null, MAX_BONES)
    const dropCount = draw.getPristineBonePositions('RopeEnd', 1, null, dropMtx, MAX_BONES)

    let numRopes = d.m_numRopes | 0
    if (numRopes > ropeCount) numRopes = ropeCount
    if (numRopes > dropCount) numRopes = dropCount
    if (numRopes <= 0) return STATE_FAILURE

    this.m_ropes.length = 0
    for (let i = 0; i < numRopes; ++i) {
      const info = new RopeInfo()
      const pos = ropePos[i]!

      obj.convertBonePosToWorldPos(null, dropMtx[i]!, null, info.dropStartMtx)

      info.ropeDrawable = ropeTmpl ? G.TheThingFactory!.newDrawable(ropeTmpl) : null
      if (info.ropeDrawable) {
        obj.convertBonePosToWorldPos(pos, null, pos, null)
        info.ropeDrawable.setPosition(pos)
        info.ropeSpeed = 0
        info.ropeLen = 1

        const onlyHealthyBridges = true // ignore dead bridges.
        const layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(pos, onlyHealthyBridges)

        info.ropeLenMax = fround(fround(pos.z - G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layerAtDest)) - d.m_ropeFinalHeight)

        ChinookCombatDropState.initRopeParms(info.ropeDrawable, info.ropeLenMax, d.m_ropeWidth, d.m_ropeColor, d.m_ropeWobbleLen, d.m_ropeWobbleAmp, d.m_ropeWobbleRate)
      }

      info.nextDropTime = (now + GameLogicRandomValue(d.m_perRopeDelayMin, d.m_perRopeDelayMax) - d.m_perRopeDelayMin) >>> 0

      this.m_ropes.push(info)
    }

    return STATE_CONTINUE
  }

  override update(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate
    const d = ai.friend_getData()

    if (obj.isEffectivelyDead()) return STATE_FAILURE

    // first, eliminate "done" rappellers
    this.removeDoneRappellers()

    const now = G.TheGameLogic!.getFrame()

    // ok, now check each rope: if it's empty, or we're at the next drop time, spawn a new rappeller
    let numRopesInUse = 0
    for (const it of this.m_ropes) {
      if (it.ropeLen < it.ropeLenMax) {
        it.ropeSpeed = fround(it.ropeSpeed + Math.abs(G.TheWritableGlobalData!.m_gravity))
        if (it.ropeSpeed > d.m_ropeDropSpeed) it.ropeSpeed = d.m_ropeDropSpeed
        it.ropeLen = fround(it.ropeLen + it.ropeSpeed)
        ChinookCombatDropState.setRopeCurLen(it.ropeDrawable!, it.ropeLen)
        if (d.m_waitForRopesToDrop) {
          // can't use this rope till it's dropped all the way
          it.nextDropTime = (it.nextDropTime + 1) >>> 0
          continue
        }
      }

      if (now >= it.nextDropTime) {
        const rappeller = getPotentialRappeller(obj)
        if (rappeller !== null) {
          const exitInterface = obj.getObjectExitInterface()
          const exitDoor = !exitInterface ? ExitDoorType.DOOR_NONE_AVAILABLE : Pro.repairs ? ExitDoorType.DOOR_1 : exitInterface.reserveDoorForExit(rappeller.getTemplate(), rappeller)
          if (exitDoor !== ExitDoorType.DOOR_NONE_AVAILABLE) exitInterface!.exitObjectViaDoor(rappeller, exitDoor)

          rappeller.setTransformMatrix(it.dropStartMtx)

          const rappellerAI = rappeller.getAIUpdateInterface()
          if (rappellerAI) {
            rappellerAI.setDesiredSpeed(d.m_rappelSpeed)
            rappellerAI.aiRappelInto(this.getMachineGoalObject(), this.getMachineGoalPosition()!, CMD_FROM_AI)
          }

          it.rappellerIDs.push(rappeller.getID())

          it.nextDropTime = (now + GameLogicRandomValue(d.m_perRopeDelayMin, d.m_perRopeDelayMax)) >>> 0
        }
      }

      if (it.rappellerIDs.length !== 0) ++numRopesInUse
    }

    if (numRopesInUse === 0 && getPotentialRappeller(obj) === null) {
      // we're done!
      return STATE_SUCCESS
    }

    return STATE_CONTINUE
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate
    const d = ai.friend_getData()

    obj.clearDisabled(DisabledType.DISABLED_HELD)
    ai.friend_setFlightStatus(CHINOOK_FLYING)

    if (obj.isEffectivelyDead()) {
      // oops. drop the rangers.
      for (const it of this.m_ropes) {
        for (const oit of it.rappellerIDs) {
          const rappeller = G.TheGameLogic!.findObjectByID(oit)
          const rappellerAI = rappeller ? rappeller.getAIUpdateInterface() : null
          if (rappellerAI !== null) rappellerAI.aiIdle(CMD_FROM_AI)
        }
      }
    }

    const now = G.TheGameLogic!.getFrame()
    for (const it of this.m_ropes) {
      if (it.ropeDrawable) {
        const ROPE_EXPIRATION_TIME = LOGICFRAMES_PER_SECOND * 5
        const m_gravity = G.TheWritableGlobalData!.m_gravity
        const initialSpeed = fround(m_gravity * 30) // give it a little kick
        ChinookCombatDropState.setRopeSpeed(it.ropeDrawable, initialSpeed, d.m_ropeDropSpeed, m_gravity)
        it.ropeDrawable.setExpirationDate((now + ROPE_EXPIRATION_TIME) >>> 0)
        it.ropeDrawable = null // we're done with it, so null it so we won't save it
      }
    }

    this.m_ropes.length = 0
  }
}

/** Move to the GoalPosition, or GoalObject. */
class ChinookMoveToBldgState extends AIMoveToState {
  m_oldPreferredHeight = 0
  m_newPreferredHeight = 0
  m_destZ = 0

  override crc(xfer: Xfer): void {}

  /** Without what the base class saves, as in the C++. */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferReal(refTo(this, 'm_oldPreferredHeight'))
    xfer.xferReal(refTo(this, 'm_newPreferredHeight'))
    xfer.xferReal(refTo(this, 'm_destZ'))
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate
    const d = ai.friend_getData()
    const loco = ai.getCurLocomotor()!
    loco.setUltraAccurate(true)
    this.m_oldPreferredHeight = loco.getPreferredHeight()
    this.m_newPreferredHeight = this.m_oldPreferredHeight

    let destPos: Coord3D
    const bldg = this.getMachineGoalObject()
    if (bldg !== null && !bldg.isEffectivelyDead() && bldg.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      destPos = bldg.getPosition()!
      this.m_newPreferredHeight = fround(bldg.getGeometryInfo().getMaxHeightAbovePosition() + d.m_minDropHeight)
      if (this.m_newPreferredHeight < this.m_oldPreferredHeight) this.m_newPreferredHeight = this.m_oldPreferredHeight
    } else {
      destPos = this.getMachineGoalPosition()!
    }

    loco.setPreferredHeight(this.m_newPreferredHeight)

    this.m_destZ = fround(G.TheTerrainLogic!.getGroundHeight(destPos.x, destPos.y) + this.m_newPreferredHeight)

    return super.onEnter()
  }

  override update(): StateReturnType {
    const obj = this.getMachineOwner()!

    // the normal moveto state will bail when 2d pos matches; we need z, too
    let status = super.update()

    const THRESH = 3
    if (status !== STATE_CONTINUE && Math.abs(fround(obj.getPosition()!.z - this.m_destZ)) > THRESH) status = STATE_CONTINUE

    return status
  }

  override onExit(status: StateExitType): void {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate
    const loco = ai.getCurLocomotor()!
    loco.setPreferredHeight(this.m_oldPreferredHeight)
    loco.setUltraAccurate(false)
    super.onExit(status)
  }
}

/** Store the original position we are assigned to for exit. */
class ChinookRecordCreationState extends State {
  constructor(machine: StateMachine) {
    super(machine, 'ChinookRecordCreationState')
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {}

  override onEnter(): StateReturnType {
    const obj = this.getMachineOwner()!
    const ai = obj.getAIUpdateInterface() as ChinookAIUpdate | null
    if (ai) ai.recordOriginalPosition(obj.getPosition()!)
    return STATE_SUCCESS
  }

  override update(): StateReturnType {
    return STATE_SUCCESS
  }
}

class ChinookAIStateMachine extends AIStateMachine {
  constructor(owner: Object | null, name: string) {
    super(owner, name)

    this.defineState(TAKING_OFF, new ChinookTakeoffOrLandingState(this, false), AI_IDLE, AI_IDLE)
    this.defineState(LANDING, new ChinookTakeoffOrLandingState(this, true), AI_IDLE, AI_IDLE)
    this.defineState(MOVE_TO_COMBAT_DROP, new ChinookMoveToBldgState(this), DO_COMBAT_DROP, AI_IDLE)
    this.defineState(DO_COMBAT_DROP, new ChinookCombatDropState(this), AI_IDLE, AI_IDLE)

    this.defineState(MOVE_TO_AND_LAND, new AIMoveToState(this), LANDING, AI_IDLE)

    this.defineState(MOVE_TO_AND_EVAC, new AIMoveToState(this), LAND_AND_EVAC, AI_IDLE)
    this.defineState(LAND_AND_EVAC, new ChinookTakeoffOrLandingState(this, true), EVAC_AND_TAKEOFF, AI_IDLE)
    this.defineState(EVAC_AND_TAKEOFF, new ChinookEvacuateState(this), TAKING_OFF, AI_IDLE)

    this.defineState(MOVE_TO_AND_EVAC_AND_EXIT_INIT, new ChinookRecordCreationState(this), MOVE_TO_AND_EVAC_AND_EXIT, AI_IDLE)
    this.defineState(MOVE_TO_AND_EVAC_AND_EXIT, new AIMoveToState(this), LAND_AND_EVAC_AND_EXIT, AI_IDLE)
    this.defineState(LAND_AND_EVAC_AND_EXIT, new ChinookTakeoffOrLandingState(this, true), EVAC_AND_EXIT, AI_IDLE)
    this.defineState(EVAC_AND_EXIT, new ChinookEvacuateState(this), TAKEOFF_AND_EXIT, AI_IDLE)
    this.defineState(TAKEOFF_AND_EXIT, new ChinookTakeoffOrLandingState(this, false), HEAD_OFF_MAP, AI_IDLE)
    this.defineState(HEAD_OFF_MAP, new ChinookHeadOffMapState(this), AI_IDLE, AI_IDLE)
  }
}

const dataFieldParse: readonly FieldParse<ChinookAIUpdateModuleData>[] = [
  ['RappelSpeed', INI.parseVelocityReal, null, 'm_rappelSpeed'],
  ['RopeDropSpeed', INI.parseVelocityReal, null, 'm_ropeDropSpeed'],
  ['RopeName', INI.parseAsciiString, null, 'm_ropeName'],
  ['RopeFinalHeight', INI.parseReal, null, 'm_ropeFinalHeight'],
  ['RopeWidth', INI.parseReal, null, 'm_ropeWidth'],
  ['RopeWobbleLen', INI.parseReal, null, 'm_ropeWobbleLen'],
  ['RopeWobbleAmplitude', INI.parseReal, null, 'm_ropeWobbleAmp'],
  ['RopeWobbleRate', INI.parseAngularVelocityReal, null, 'm_ropeWobbleRate'],
  ['RopeColor', INI.parseRGBColor, null, 'm_ropeColor'],
  ['NumRopes', INI.parseUnsignedInt, null, 'm_numRopes'],
  ['PerRopeDelayMin', INI.parseDurationUnsignedInt, null, 'm_perRopeDelayMin'],
  ['PerRopeDelayMax', INI.parseDurationUnsignedInt, null, 'm_perRopeDelayMax'],
  ['MinDropHeight', INI.parseReal, null, 'm_minDropHeight'],
  ['WaitForRopesToDrop', INI.parseBool, null, 'm_waitForRopesToDrop'],
  ['RotorWashParticleSystem', INI.parseAsciiString, null, 'm_rotorWashParticleSystem'],
  ['UpgradedSupplyBoost', INI.parseInt, null, 'm_upgradedSupplyBoost'],
  [null, null, null, 0],
]

export class ChinookAIUpdateModuleData extends SupplyTruckAIUpdateModuleData {
  m_ropeName = 'GenericRope'
  m_rotorWashParticleSystem = ''
  m_rappelSpeed = fround(fround(Math.abs(G.TheWritableGlobalData!.m_gravity) * LOGICFRAMES_PER_SECOND) * 0.5)
  m_ropeDropSpeed = 1e10 // um, fast.
  m_ropeWidth = 0.5
  m_ropeFinalHeight = 0
  m_ropeWobbleLen = 10
  m_ropeWobbleAmp = 1
  m_ropeWobbleRate = fround(0.1)
  m_ropeColor = new RGBColor(fround(0.9), fround(0.8), fround(0.7))
  m_numRopes = 4
  m_perRopeDelayMin = 0x7fffffff
  m_perRopeDelayMax = 0x7fffffff
  m_minDropHeight = 30
  m_waitForRopesToDrop = true
  m_upgradedSupplyBoost = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SupplyTruckAIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function getPP(id: ObjectID): ParkingPlaceBehaviorInterface | null {
  const airfield = G.TheGameLogic!.findObjectByID(id)
  if (airfield === null || airfield.isEffectivelyDead() || !airfield.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) return null

  for (const i of airfield.getBehaviorModules()) {
    const pp = i.getParkingPlaceBehaviorInterface()
    if (pp !== null) return pp
  }

  return null
}

export class ChinookAIUpdate extends SupplyTruckAIUpdate {
  m_pendingCommand = new AICommandParmsStorage()
  m_flightStatus: ChinookFlightStatus = CHINOOK_FLYING // yep, that's right, even if we start "on ground"
  m_airfieldForHealing: ObjectID = ObjectID.INVALID_ID
  m_originalPos = new Coord3D()
  m_hasPendingCommand = false

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ChinookAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getChinookAIUpdateModuleData(): ChinookAIUpdateModuleData { return this.getModuleData() as ChinookAIUpdateModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ChinookAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, ChinookAIUpdateModuleData.buildFieldParse)
    return data
  }

  friend_getData(): ChinookAIUpdateModuleData { return this.getChinookAIUpdateModuleData() }
  friend_setFlightStatus(a: ChinookFlightStatus): void { this.m_flightStatus = a }

  recordOriginalPosition(pos: Coord3D): void { this.m_originalPos.set(pos) }
  getOriginalPosition(): Coord3D { return this.m_originalPos }

  override makeStateMachine(): AIStateMachine | null {
    return new ChinookAIStateMachine(this.getObject(), 'ChinookAIStateMachine')
  }

  setAirfieldForHealing(id: ObjectID): void {
    // make sure we de-register with current one, if any
    if (this.m_airfieldForHealing !== ObjectID.INVALID_ID && this.m_airfieldForHealing !== id) {
      const pp = getPP(this.m_airfieldForHealing)
      if (pp !== null) pp.setHealee(this.getObject(), false)
    }
    this.m_airfieldForHealing = id
  }

  override isIdle(): boolean {
    // we need to do this because we enter an idle state briefly between takeoff/landing in these cases,
    // but scripting relies on us never claiming to be "idle"...
    if (this.m_hasPendingCommand) return false

    let result = super.isIdle()

    if (result && this.m_flightStatus === CHINOOK_LANDED) {
      // ditto: if we are waiting to disgorge some folks, we aren't 'idle'
      const contain = this.getObject()!.getContain()
      if (contain && contain.hasObjectsWantingToEnterOrExit()) result = false
    }

    return result
  }

  override isAvailableForSupplying(): boolean {
    if (!super.isAvailableForSupplying()) return false

    const contain = this.getObject()!.getContain()
    if (!contain || contain.hasObjectsWantingToEnterOrExit() || contain.getContainCount() !== 0 || !RTS.GENERALS && contain.isSpecialOverlordStyleContainer()) return false

    return true
  }

  override isAllowedToAdjustDestination(): boolean {
    if (this.m_flightStatus === CHINOOK_LANDED) return false

    if (!RTS.GENERALS && this.getCurLocomotor()!.isInvalidPositionAllowed()) return false

    return super.isAllowedToAdjustDestination()
  }

  override getBuildingToNotPathAround(): ObjectID {
    const type: number = this.getAIStateType()
    if (type === MOVE_TO_COMBAT_DROP || type === DO_COMBAT_DROP) {
      const goalObj = this.getStateMachine()!.getGoalObject()
      if (goalObj) return goalObj.getID()
    }

    return ObjectID.INVALID_ID
  }

  override getAiFreeToExit(exiter: Object | null): AIFreeToExitType {
    // A closed fault: whoever is told to get out while others go down the ropes jumps, and lives.
    if (this.m_flightStatus === CHINOOK_LANDED || (!Pro.repairs && this.m_flightStatus === CHINOOK_DOING_COMBAT_DROP && exiter!.isKindOf(KindOfType.KINDOF_CAN_RAPPEL))) {
      return AIFreeToExitType.FREE_TO_EXIT
    }

    return AIFreeToExitType.WAIT_TO_EXIT
  }

  override chooseLocomotorSet(wst: LocomotorSetType): boolean {
    if (this.m_flightStatus === CHINOOK_LANDED) wst = LocomotorSetType.LOCOMOTORSET_TAXIING
    return super.chooseLocomotorSet(wst)
  }

  override update(): UpdateSleepTime {
    const pp = getPP(this.m_airfieldForHealing)
    if (pp !== null) {
      if (
        this.m_flightStatus === CHINOOK_LANDED &&
        !this.m_hasPendingCommand &&
        this.getObject()!.getBodyModule()!.getHealth() === this.getObject()!.getBodyModule()!.getMaxHealth() &&
        // A closed fault: it takes off in front of those who are about to get in.
        !(Pro.repairs && this.getObject()!.getContain()?.hasObjectsWantingToEnterOrExit())
      ) {
        // we're completely healed, so take off again
        pp.setHealee(this.getObject(), false)
        this.setMyState(TAKING_OFF, null, null, CMD_FROM_AI)
      } else {
        pp.setHealee(this.getObject(), this.m_flightStatus === CHINOOK_LANDED)
      }
    } else {
      this.setAirfieldForHealing(ObjectID.INVALID_ID)
    }

    // have to call our parent's isIdle, because we override it to never return true
    // when we have a pending command...
    const contain = this.getObject()!.getContain()
    if (contain) {
      const waitingToEnterOrExit = contain.hasObjectsWantingToEnterOrExit()
      if (Pro.repairs && waitingToEnterOrExit && this.m_flightStatus === CHINOOK_FLYING && this.getStateMachine()!.isInGuardIdleState()) {
        // A closed fault: nobody gets into a helicopter that is on guard. It lands for him, and guards the same again.
        const guard = new AICommandParms(AICommandType.AICMD_GUARD_POSITION, CMD_FROM_AI), victim = G.TheGameLogic!.findObjectByID(this.m_objectToGuard)
        if (victim && this.m_guardTargetType[0] === GuardTargetType.GUARDTARGET_OBJECT) guard.m_cmd = AICommandType.AICMD_GUARD_OBJECT
        guard.m_obj = victim
        guard.m_pos.set(this.m_locationToGuard)
        guard.m_intValue = this.m_guardMode
        this.m_pendingCommand.store(guard)
        this.m_hasPendingCommand = true
        this.setMyState(LANDING, null, null, CMD_FROM_AI)
      } else if (super.isIdle()) {
        if (this.m_hasPendingCommand && !(Pro.repairs && waitingToEnterOrExit && this.m_flightStatus === CHINOOK_LANDED && this.m_pendingCommand.m_cmdSource === CMD_FROM_AI)) {
          const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION, CMD_FROM_AI) // values don't matter, will be wiped by next line
          this.m_pendingCommand.reconstitute(parms)
          this.m_hasPendingCommand = false
          this.aiDoCommand(parms)
        } else if (waitingToEnterOrExit && this.m_flightStatus !== CHINOOK_LANDED) {
          this.setMyState(LANDING, null, null, CMD_FROM_AI)
        } else if (!waitingToEnterOrExit && this.m_flightStatus === CHINOOK_LANDED && this.m_airfieldForHealing === ObjectID.INVALID_ID) {
          this.setMyState(TAKING_OFF, null, null, CMD_FROM_AI)
        }
      }

      if (!RTS.GENERALS && G.TheGameLogic!.getFrame() % 10 === 1) {
        const victim = this.getCurrentVictim()
        if (victim) {
          // If we are attacking something, lets make sure our passengers follow suit
          if (contain.isPassengerAllowedToFire()) {
            for (const passenger of contain.getContainedItemsList()!) {
              const passengerAI = passenger!.getAIUpdateInterface()
              if (passengerAI && passengerAI.getCurrentVictim() === null) passengerAI.aiAttackObject(victim, 999, CMD_FROM_AI)
            }
          }
        }
      }
    }

    // Just a handy spot to handle that groovy client effect of the rotor wash
    this.washGround()

    return super.update()
  }

  /** Apart, since with Rust only the page does it. */
  washGround(): void {
    if (!RTS.GENERALS && this.getObject()!.getShroudedStatus(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()) === ObjectShroudStatus.OBJECTSHROUD_CLEAR) {
      if (this.m_flightStatus === CHINOOK_LANDING || this.m_flightStatus === CHINOOK_TAKING_OFF || this.m_flightStatus === CHINOOK_LANDED) {
        const pos = washPos.set(this.getObject()!.getPosition()!)
        let chopperElevation = pos.z
        pos.z = fround(G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y) + 3)
        chopperElevation = fround(chopperElevation - pos.z)

        if (GameClientRandomValueReal(0, chopperElevation) < 5) {
          const tmp = G.TheParticleSystemManager!.findTemplate(this.getChinookAIUpdateModuleData().m_rotorWashParticleSystem)
          if (tmp) {
            const system = G.TheParticleSystemManager!.createParticleSystem(tmp)
            if (system) system.setPosition(pos)
          }
        }
      }
    }
  }

  setMyState(cmd: number, target: Object | null, pos: Coord3D | null, cmdSource: CommandSourceType): void {
    this.getStateMachine()!.clear()
    this.getStateMachine()!.setGoalObject(target)
    this.setGoalPositionClipped(pos, cmdSource) // yeah, null is ok here.
    this.setLastCommandSource(cmdSource)
    this.getStateMachine()!.setState(cmd)
  }

  /** Get repaired at the repair depot */
  override privateGetRepaired(repairDepot: Object, cmdSource: CommandSourceType): void {
    // we are already landing. just ignore it.
    if (this.m_flightStatus === CHINOOK_LANDING || this.m_flightStatus === CHINOOK_LANDED) return

    // sanity, if we can't get repaired from here get out of here
    if (!G.TheActionManager!.canGetRepairedAt(this.getObject(), repairDepot, cmdSource)) return

    this.setAirfieldForHealing(repairDepot.getID())

    const pos = repairDepot.getPosition()!.clone()
    const tmp = new Coord3D()
    const options = new FindPositionOptions()
    options.maxRadius = fround(repairDepot.getGeometryInfo().getBoundingCircleRadius() * 100)
    if (G.ThePartitionManager!.findPositionAround(pos, options, tmp)) pos.set(tmp)

    this.setMyState(MOVE_TO_AND_LAND, null, pos, cmdSource)
  }

  override privateCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    //
    // when there is a target present, we must verify that we can logically do the action when
    // we get commands from players (we'll assume AI knows what its doing)
    //
    if (target !== null && cmdSource === CMD_FROM_PLAYER && !G.TheActionManager!.canEnterObject(this.getObject(), target, cmdSource, CanEnterType.COMBATDROP_INTO)) return

    const localPos = pos.clone()
    if (target === null) {
      // if target is null, we are dropping at a pos, not into a bldg.
      // in this case, ensure there is no structure at the pos... this can happen
      // if you combat-drop into a spot in the fog-of-war.
      const tmp = new Coord3D()
      const options = new FindPositionOptions()
      options.maxRadius = fround(this.getObject()!.getGeometryInfo().getBoundingCircleRadius() * 100)
      if (G.ThePartitionManager!.findPositionAround(localPos, options, tmp)) localPos.set(tmp)
    }

    // start the combat drop process
    this.setMyState(MOVE_TO_COMBAT_DROP, target, localPos, cmdSource)
  }

  override aiDoCommand(parms: AICommandParms): void {
    // A closed fault: it flies off when it, or whoever is chosen with it, is told to get into something that it cannot get into.
    if (Pro.repairs && parms.m_cmd === AICommandType.AICMD_ENTER && !G.TheActionManager!.canEnterObject(this.getObject(), parms.m_obj, parms.m_cmdSource, CanEnterType.DONT_CHECK_CAPACITY)) return
    // A closed fault: who is being repaired flies off unhealed when another one lands on him, or when he is told once more to do what he does.
    if (
      Pro.repairs && this.m_airfieldForHealing !== ObjectID.INVALID_ID && (this.m_flightStatus === CHINOOK_LANDING || this.m_flightStatus === CHINOOK_LANDED) &&
      (parms.m_cmd === AICommandType.AICMD_GET_REPAIRED ? parms.m_obj?.getID() === this.m_airfieldForHealing : parms.m_cmd === AICommandType.AICMD_MOVE_TO_POSITION && parms.m_cmdSource === CMD_FROM_AI)
    ) return
    // this gets reset every time a command is issued. A closed fault: also by letting somebody out, and then nobody repairs it.
    if (!Pro.repairs || (parms.m_cmd !== AICommandType.AICMD_EVACUATE && parms.m_cmd !== AICommandType.AICMD_EXIT)) this.setAirfieldForHealing(ObjectID.INVALID_ID)

    if (!this.isAllowedToRespondToAiCommands(parms)) return

    if (this.m_flightStatus === CHINOOK_TAKING_OFF || this.m_flightStatus === CHINOOK_LANDING || this.m_flightStatus === CHINOOK_DOING_COMBAT_DROP) {
      // have to wait for takeoff or landing (or rappel) to complete, just store the sucker.
      this.m_pendingCommand.store(parms)
      this.m_hasPendingCommand = true
      return
    }

    let passItThru = true
    switch (parms.m_cmd) {
      case AICommandType.AICMD_IDLE:
      case AICommandType.AICMD_BUSY:
      case AICommandType.AICMD_FOLLOW_EXITPRODUCTION_PATH:
        // don't need (or want) to take off for these...
        // just pass it thru.
        break

      case AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE:
      case AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT: {
        const THRESH = 3
        const THRESH_SQR = THRESH * THRESH
        if (calcDistSqr(this.getObject()!.getPosition()!, parms.m_pos) > THRESH_SQR && this.m_flightStatus === CHINOOK_LANDED) {
          // gotta take off first!
          this.m_pendingCommand.store(parms)
          this.m_hasPendingCommand = true

          this.setMyState(TAKING_OFF, null, null, CMD_FROM_AI)
          passItThru = false
        } else {
          // do this INSTEAD of the standard stuff
          this.setMyState(parms.m_cmd === AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE ? MOVE_TO_AND_EVAC : RTS.GENERALS ? MOVE_TO_AND_EVAC_AND_EXIT : MOVE_TO_AND_EVAC_AND_EXIT_INIT, null, parms.m_pos, CMD_FROM_AI)
          passItThru = false
        }
        break
      }

      case AICommandType.AICMD_EXIT:
      case AICommandType.AICMD_EVACUATE:
        if (this.m_flightStatus !== CHINOOK_LANDED) {
          // gotta land first!
          this.m_pendingCommand.store(parms)
          this.m_hasPendingCommand = true

          this.setMyState(LANDING, null, null, CMD_FROM_AI)
          passItThru = false
        }
        break

      default:
        if (this.m_flightStatus !== CHINOOK_FLYING) {
          // gotta take off first!
          this.m_pendingCommand.store(parms)
          this.m_hasPendingCommand = true

          this.setMyState(TAKING_OFF, null, null, CMD_FROM_AI)
          passItThru = false
        }
        break
    }

    if (passItThru) {
      this.m_hasPendingCommand = false
      super.aiDoCommand(parms)
    }
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
    // extend base class
    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_hasPendingCommand'))
    if (this.m_hasPendingCommand) this.m_pendingCommand.doXfer(xfer)
    xfer.xferUser_Ref(refTo(this, 'm_flightStatus'), XferType.Enum)
    xfer.xferObjectID(refTo(this, 'm_airfieldForHealing'))

    if (version.value >= 2) xfer.xferCoord3D(this.m_originalPos)
  }

  /** Enter idle state. */
  override privateIdle(cmdSource: CommandSourceType): void {
    if (RTS.GENERALS) return super.privateIdle(cmdSource)
    // Just an extra step, here, before extending idle to parent classes.
    // Living in you own privateIdle-ho.
    const contain = this.getObject()!.getContain()
    if (contain !== null) {
      const rider = contain.friend_getRider()
      if (rider) {
        const riderAI = rider.getAIUpdateInterface()
        if (riderAI) riderAI.aiIdle(cmdSource)
      }
    }

    super.privateIdle(cmdSource)
  }

  /** Attack given object */
  override privateAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (RTS.GENERALS) return super.privateAttackObject(victim, maxShotsToFire, cmdSource)
    if (!this.getObject()!.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) return

    const contain = this.getObject()!.getContain()
    if (contain !== null) {
      // As an extension of the normal attack, I may want to tell my passengers to attack
      // too, but only if this is a direct command.  (As opposed to a passive aquire)
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (!contain.isPassengerAllowedToFire(passenger!.getID())) continue

          if (!passenger!.isKindOf(KindOfType.KINDOF_INFANTRY)) continue

          // If I am an overlord with a gattling upgrade, I do not tell it to fire if it is disabled
          if (passenger!.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
            if (isDisabledPortable(passenger!)) continue
          }

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiAttackObject(victim, maxShotsToFire, cmdSource)
        }

        this.private___TellPortableStructureToAttackWithMe(victim, maxShotsToFire, cmdSource)
      }
    }

    super.privateAttackObject(victim, maxShotsToFire, cmdSource)
  }

  private___TellPortableStructureToAttackWithMe(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const contain = this.getObject()!.getContain()
    if (contain !== null) {
      const riderAI = getPortableStructureAI(contain.friend_getRider())
      if (riderAI) riderAI.aiAttackObject(victim, maxShotsToFire, cmdSource)
    }
  }

  /** Attack given object */
  override privateForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (RTS.GENERALS) return super.privateForceAttackObject(victim, maxShotsToFire, cmdSource)
    if (!this.getObject()!.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) return

    const contain = this.getObject()!.getContain()
    if (contain !== null) {
      // As an extension of the normal attack, I may want to tell my passengers to attack
      // too, but only if this is a direct command.  (As opposed to a passive aquire)
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (!contain.isPassengerAllowedToFire(passenger!.getID())) continue

          if (!passenger!.isKindOf(KindOfType.KINDOF_INFANTRY)) continue

          // If I am an overlord with a gattling upgrade, I do not tell it to fire if it is disabled
          if (passenger!.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
            if (isDisabledPortable(passenger!)) continue
          }

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiForceAttackObject(victim, maxShotsToFire, cmdSource)
        }

        const riderAI = getPortableStructureAI(contain.friend_getRider())
        if (riderAI) riderAI.aiForceAttackObject(victim, maxShotsToFire, cmdSource)
      }
    }

    super.privateForceAttackObject(victim, maxShotsToFire, cmdSource)
  }

  /** Attack given position */
  override privateAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    if (RTS.GENERALS) return super.privateAttackPosition(pos, maxShotsToFire, cmdSource)
    if (!this.getObject()!.isKindOf(KindOfType.KINDOF_CAN_ATTACK)) return

    const contain = this.getObject()!.getContain()
    if (contain !== null) {
      // As an extension of the normal attack, I may want to tell my passengers to attack
      // too, but only if this is a direct command.  (As opposed to a passive aquire)
      if (cmdSource === CMD_FROM_PLAYER || cmdSource === CMD_FROM_SCRIPT) {
        for (const passenger of contain.getContainedItemsList()!) {
          if (!contain.isPassengerAllowedToFire(passenger!.getID())) continue

          if (!passenger!.isKindOf(KindOfType.KINDOF_INFANTRY)) continue

          // If I am an overlord with a gattling upgrade, I do not tell it ti fire if it is disabled
          if (passenger!.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
            if (isDisabledPortable(passenger!)) continue
          }

          const passengerAI = passenger!.getAIUpdateInterface()
          if (passengerAI) passengerAI.aiAttackPosition(pos, maxShotsToFire, cmdSource)
        }

        const riderAI = getPortableStructureAI(contain.friend_getRider())
        if (riderAI) riderAI.aiAttackPosition(pos, maxShotsToFire, cmdSource)
      }
    }

    super.privateAttackPosition(pos, maxShotsToFire, cmdSource)
  }

  override getUpgradedSupplyBoost(): number {
    const player = this.getObject()!.getControllingPlayer()
    if (ChinookAIUpdateFile.supplyLinesTemplate === undefined) ChinookAIUpdateFile.supplyLinesTemplate = G.TheUpgradeCenter!.findUpgrade('Upgrade_AmericaSupplyLines')
    const { supplyLinesTemplate } = ChinookAIUpdateFile

    if (player && supplyLinesTemplate && player.hasUpgradeComplete(supplyLinesTemplate)) return this.getChinookAIUpdateModuleData().m_upgradedSupplyBoost
    return 0
  }
}

// The C++ writes the next two out at each of the three attacks.

function isDisabledPortable(obj: Object): boolean {
  return (
    obj.isDisabledByType(DisabledType.DISABLED_HACKED) ||
    obj.isDisabledByType(DisabledType.DISABLED_EMP) ||
    obj.isDisabledByType(DisabledType.DISABLED_SUBDUED) ||
    obj.isDisabledByType(DisabledType.DISABLED_PARALYZED)
  )
}

/** The gattling upgrade or the guys in the bunker_not_a_bunker */
function getPortableStructureAI(rider: Object | null): AIUpdateInterface | null {
  return rider && rider.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) && !isDisabledPortable(rider) ? rider.getAIUpdateInterface() : null
}
