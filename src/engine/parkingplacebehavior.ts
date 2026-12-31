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

// Translated to TypeScript and changed: ParkingPlaceBehavior.h and ParkingPlaceBehavior.cpp.

import {
  type Bool, CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, type DieModuleInterface, ExitDoorType, ExitInterface, FOREVER, type FieldParse, G, INI, type Int, type JetAIUpdate,
  KindOfType, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, Matrix3D, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  ObjectStatusTypes, type ParkingPlaceBehaviorInterface, ParkingPlaceBehaviorInterface_PPInfo, type Real, type Ref, type RunwayReservationType, SECONDS_PER_LOGICFRAME_REAL, Sin, StaticNameKey, type Team,
  type Thing, type ThingTemplate, type UnsignedInt, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, XferMode, mixin, ref, refTo, RTS,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID
const { DOOR_NONE_AVAILABLE, DOOR_NONE_NEEDED } = ExitDoorType
const { KINDOF_PRODUCED_AT_HELIPAD } = KindOfType
const { CMD_FROM_AI } = CommandSourceType

const DECK_HEIGHT_OFFSET = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)

/** don't really need to autoheal every frame.... */
const HEAL_RATE_FRAMES: Int = LOGICFRAMES_PER_SECOND / 5

const moduleNameKey = new StaticNameKey('ParkingPlaceBehavior')
const jetKey = new StaticNameKey('JetAIUpdate')

const scratchVector = new Coord3D()

const dataFieldParse: readonly FieldParse<ParkingPlaceBehaviorModuleData>[] = [
  ['NumRows', INI.parseInt, null, 'm_numRows'],
  ['NumCols', INI.parseInt, null, 'm_numCols'],
  ['ApproachHeight', INI.parseReal, null, 'm_approachHeight'],
  ['LandingDeckHeightOffset', INI.parseReal, null, 'm_landingDeckHeightOffset'],
  ['HasRunways', INI.parseBool, null, 'm_hasRunways'],
  ['ParkInHangars', INI.parseBool, null, 'm_parkInHangars'],
  ['HealAmountPerSecond', INI.parseReal, null, 'm_healAmount'],
  [null, null, null, 0],
]

export class ParkingPlaceBehaviorModuleData extends UpdateModuleData {
  m_healAmount: Real = 0
  m_numRows: Int = 0
  m_numCols: Int = 0
  m_approachHeight: Real = 0
  m_landingDeckHeightOffset: Real = 0
  /** if true, each col has a runway in front of it */
  m_hasRunways: Bool = false
  /** if true, park at the hangar production spot, not the "real" parking place */
  m_parkInHangars: Bool = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export interface ParkingPlaceBehavior extends ExitInterface {}
export class ParkingPlaceBehavior extends UpdateModule implements DieModuleInterface, ParkingPlaceBehaviorInterface, ExitInterface {
  readonly m_spaces: ParkingPlaceBehavior_ParkingPlaceInfo[] = []
  readonly m_runways: ParkingPlaceBehavior_RunwayInfo[] = []
  /** note, this list can vary in size, and be larger than the parking space count */
  readonly m_healing: ParkingPlaceBehavior_HealingInfo[] = []
  m_nextHealFrame: UnsignedInt = FOREVER
  m_gotInfo: Bool = false
  readonly m_heliRallyPoint = new Coord3D()
  /** Only move to the rally point if this is true */
  m_heliRallyPointExists: Bool = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ParkingPlaceBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getParkingPlaceBehaviorModuleData(): ParkingPlaceBehaviorModuleData { return this.getModuleData() as ParkingPlaceBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ParkingPlaceBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, ParkingPlaceBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  // BehaviorModule
  override getDie(): DieModuleInterface | null { return this }
  override getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return this }
  override getUpdateExitInterface(): ExitInterface | null { return this }

  // ExitInterface
  isExitBusy(): Bool { return false }
  exitObjectByBudding(_newObj: Object | null, _budHost: Object | null): void {}

  // ParkingPlaceBehaviorInterface
  getRunwayCount(): Int { return this.m_runways.length }
  getApproachHeight(): Real { return this.getParkingPlaceBehaviorModuleData().m_approachHeight }
  getLandingDeckHeightOffset(): Real { return this.getParkingPlaceBehaviorModuleData().m_landingDeckHeightOffset }
  calcBestParkingAssignment(_id: ObjectID, _pos: Coord3D | null, _oldIndex: Ref<Int> | null = null, _newIndex: Ref<Int> | null = null): Bool { return false }
  getTaxiLocations(_id: ObjectID): Coord3D[] | null { return null }
  getCreationLocations(_id: ObjectID): Coord3D[] | null { return null }

  buildInfo(): void {
    if (this.m_gotInfo) return

    const object = this.getObject()!
    if (object.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || object.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return

    const d = this.getParkingPlaceBehaviorModuleData()
    const pu = object.getProductionUpdateInterface()

    let door = 0
    {
      const info = new ParkingPlaceBehavior_ParkingPlaceInfo()
      for (let row = 0; row < d.m_numRows; ++row) {
        for (let col = 0; col < d.m_numCols; ++col) {
          const mtx = new Matrix3D()

          object.getSingleLogicalBonePosition(`Runway${col + 1}Park${row + 1}Han`, info.m_hangarStart, mtx)
          info.m_hangarStartOrient = mtx.Get_Z_Rotation()

          object.getSingleLogicalBonePosition(`Runway${col + 1}Parking${row + 1}`, info.m_location, mtx)
          info.m_orientation = mtx.Get_Z_Rotation()

          object.getSingleLogicalBonePosition(`Runway${col + 1}Prep${row + 1}`, info.m_prep, null)

          info.m_runway = col
          info.m_door = door++ as ExitDoorType
          info.m_objectInSpace = INVALID_ID
          info.m_reservedForExit = false
          if (pu) pu.setHoldDoorOpen(info.m_door, false)

          this.m_spaces.push(info.clone())
        }
      }
    }

    if (d.m_hasRunways) {
      const info = new ParkingPlaceBehavior_RunwayInfo()
      for (let col = 0; col < d.m_numCols; ++col) {
        object.getSingleLogicalBonePosition(`RunwayStart${col + 1}`, info.m_start, null)
        object.getSingleLogicalBonePosition(`RunwayEnd${col + 1}`, info.m_end, null)

        info.m_inUseBy = INVALID_ID
        info.m_nextInLineForTakeoff = INVALID_ID
        info.m_wasInLine = false
        this.m_runways.push(info.clone())
      }
    }

    this.m_gotInfo = true
  }

  purgeDead(): void {
    this.buildInfo()

    const pu = this.getObject()!.getProductionUpdateInterface()
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (obj === null || obj.isEffectivelyDead()) {
          it.m_objectInSpace = INVALID_ID
          it.m_reservedForExit = false
          if (pu) pu.setHoldDoorOpen(it.m_door, false)
        }
      }
    }

    for (const it of this.m_runways) {
      if (it.m_inUseBy !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_inUseBy)
        if (obj === null || obj.isEffectivelyDead()) {
          it.m_inUseBy = INVALID_ID
          it.m_wasInLine = false
        }
      }
      if (it.m_nextInLineForTakeoff !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_nextInLineForTakeoff)
        if (obj === null || obj.isEffectivelyDead()) it.m_nextInLineForTakeoff = INVALID_ID
      }
    }

    let anythingPurged = false
    for (let i = 0; i < this.m_healing.length; /*++i*/) {
      const it = this.m_healing[i]!
      if (it.m_gettingHealedID !== INVALID_ID) {
        const objToHeal = G.TheGameLogic!.findObjectByID(it.m_gettingHealedID)
        if (objToHeal === null || objToHeal.isEffectivelyDead()) {
          this.m_healing.splice(i, 1)
          anythingPurged = true
        } else {
          ++i
        }
      }
    }
    if (anythingPurged) this.resetWakeFrame()
  }

  /** note: called from client, so MUST NOT modify self in any way, or desyncs will occur */
  hasReservedSpace(id: ObjectID): Bool {
    if (!this.m_gotInfo) return false

    // shouldn't call this way, but Weapon mistakenly does sometimes, so check for it
    if (id === INVALID_ID) return false

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) return true
    }
    return false
  }

  getSpaceIndex(id: ObjectID): Int {
    if (id === INVALID_ID) return -1

    for (let index = 0; index < this.m_spaces.length; index++) {
      if (this.m_spaces[index]!.m_objectInSpace === id) return index
    }
    return -1
  }

  findPPI(id: ObjectID): ParkingPlaceBehavior_ParkingPlaceInfo | null {
    if (!this.m_gotInfo || id === INVALID_ID) return null

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) return it
    }

    return null
  }

  findEmptyPPI(): ParkingPlaceBehavior_ParkingPlaceInfo | null {
    if (!this.m_gotInfo) return null

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === INVALID_ID && it.m_reservedForExit === false) return it
    }

    return null
  }

  /** note: called from client, so MUST NOT modify self in any way, or desyncs will occur */
  shouldReserveDoorWhenQueued(thing: ThingTemplate | null): Bool {
    if (thing!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) return false

    return true
  }

  /** note: called from client, so MUST NOT modify self in any way, or desyncs will occur */
  hasAvailableSpaceFor(thing: ThingTemplate | null): Bool {
    // degenerate case, shouldn't happen, but just in case...
    if (!this.m_gotInfo) return false

    if (thing!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) return true

    for (const it of this.m_spaces) {
      let id = it.m_objectInSpace

      // since this is const, and we can't purge the dead safely, just peek and see if we have a dead thing.
      if (id !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(id)
        if (obj === null || obj.isEffectivelyDead()) id = INVALID_ID
      }

      if (id === INVALID_ID && it.m_reservedForExit === false) return true
    }

    return false
  }

  reserveSpace(id: ObjectID, parkingOffset: Real, info: ParkingPlaceBehaviorInterface_PPInfo | null): Bool {
    this.buildInfo()
    this.purgeDead()

    const d = this.getParkingPlaceBehaviorModuleData()

    let ppi = this.findPPI(id)
    if (ppi === null) {
      ppi = this.findEmptyPPI()
      if (ppi === null) return false // nothing available
    }

    ppi.m_objectInSpace = id
    ppi.m_reservedForExit = false

    if (d.m_landingDeckHeightOffset) {
      const obj = G.TheGameLogic!.findObjectByID(id)
      if (obj) obj.setStatus(DECK_HEIGHT_OFFSET)
    }

    if (info) {
      this.calcPPInfo(id, info)
      if (parkingOffset !== 0) {
        info.parkingSpace.x = fround(info.parkingSpace.x + fround(parkingOffset * Cos(ppi.m_orientation)))
        info.parkingSpace.y = fround(info.parkingSpace.y + fround(parkingOffset * Sin(ppi.m_orientation)))
      }
    }

    const pu = this.getObject()!.getProductionUpdateInterface()
    if (pu) pu.setHoldDoorOpen(ppi.m_door, true)

    return true
  }

  calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void {
    const ppi = this.findPPI(id)
    if (!ppi) {
      // Utter failure.
      return
    }
    // Without runways the C++ reads through a null pointer here, as soon as there is an info to fill.
    const rr = this.m_runways[ppi.m_runway]!

    if (info) {
      const d = this.getParkingPlaceBehaviorModuleData()
      info.parkingSpace.set(d.m_parkInHangars ? ppi.m_hangarStart : ppi.m_location)
      info.runwayPrep.set(ppi.m_prep)
      info.parkingOrientation = d.m_parkInHangars ? ppi.m_hangarStartOrient : ppi.m_orientation
      info.runwayStart.set(rr.m_start)
      info.runwayEnd.set(rr.m_end)
      info.runwayApproach.set(rr.m_end)
      const APPROACH_DIST: Real = 0.75
      info.runwayApproach.x = fround(info.runwayApproach.x + fround(fround(rr.m_end.x - rr.m_start.x) * APPROACH_DIST))
      info.runwayApproach.y = fround(info.runwayApproach.y + fround(fround(rr.m_end.y - rr.m_start.y) * APPROACH_DIST))
      info.runwayApproach.z = fround(fround(rr.m_end.z + d.m_approachHeight) + d.m_landingDeckHeightOffset)
      info.runwayExit.set(info.runwayApproach)
      info.hangarInternal.set(ppi.m_hangarStart)
      info.hangarInternalOrient = ppi.m_hangarStartOrient

      // Cache the runway's takeoff distance used by JetAIUpdate for calculating lift.
      const vector = scratchVector.set(info.runwayStart)
      vector.sub(info.runwayEnd)
      info.runwayTakeoffDist = vector.length()

      for (const it of this.m_runways) {
        if (it.m_inUseBy === id && it.m_wasInLine) info.runwayStart.set(info.runwayPrep)
      }
    }
  }

  releaseSpace(id: ObjectID): void {
    this.buildInfo()
    this.purgeDead()

    const pu = this.getObject()!.getProductionUpdateInterface()
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) {
        it.m_objectInSpace = INVALID_ID
        it.m_reservedForExit = false
        if (pu) pu.setHoldDoorOpen(it.m_door, false)
      }
    }

    const obj = G.TheGameLogic!.findObjectByID(id)
    if (obj) obj.clearStatus(DECK_HEIGHT_OFFSET)
  }

  /** Note: We don't care about type because these runways share the runway for taking off and landing. */
  getRunwayReservation(runway: Int, _type: RunwayReservationType): ObjectID {
    this.buildInfo()
    this.purgeDead()
    return this.m_runways[runway]!.m_inUseBy
  }

  transferRunwayReservationToNextInLineForTakeoff(id: ObjectID): void {
    this.buildInfo()
    this.purgeDead()
    for (const it of this.m_runways) {
      if (it.m_inUseBy === id && it.m_nextInLineForTakeoff !== INVALID_ID) {
        it.m_inUseBy = it.m_nextInLineForTakeoff
        it.m_wasInLine = true
        it.m_nextInLineForTakeoff = INVALID_ID
      }
    }
  }

  reserveRunway(id: ObjectID, forLanding: Bool): Bool {
    this.buildInfo()
    this.purgeDead()

    let runway = -1
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) {
        runway = it.m_runway
        break
      }
    }

    // only planes with reserved spaces can reserve runways
    if (runway === -1) return false

    const info = this.m_runways[runway]!
    if (info.m_inUseBy === id) {
      return true
    } else if (info.m_inUseBy === INVALID_ID) {
      info.m_inUseBy = id

      if (info.m_nextInLineForTakeoff === id) {
        info.m_nextInLineForTakeoff = INVALID_ID
        info.m_wasInLine = true
      } else {
        info.m_wasInLine = false
      }

      return true
    } else if (!forLanding && info.m_nextInLineForTakeoff === INVALID_ID) {
      info.m_nextInLineForTakeoff = id
      return false // yes, that's right
    }

    return false
  }

  releaseRunway(id: ObjectID): void {
    this.buildInfo()
    this.purgeDead()

    for (const it of this.m_runways) {
      if (it.m_inUseBy === id) {
        it.m_inUseBy = INVALID_ID
        it.m_wasInLine = false
      }
      if (it.m_nextInLineForTakeoff === id) it.m_nextInLineForTakeoff = INVALID_ID
    }
  }

  resetWakeFrame(): void {
    if (this.m_healing.length === 0) this.m_nextHealFrame = FOREVER
    else this.m_nextHealFrame = (G.TheGameLogic!.getFrame() + HEAL_RATE_FRAMES) >>> 0
  }

  setHealee(healee: Object | null, add: Bool): void {
    if (add) {
      for (const it of this.m_healing) {
        if (it.m_gettingHealedID === healee!.getID()) return
      }
      const info = new ParkingPlaceBehavior_HealingInfo()
      info.m_gettingHealedID = healee!.getID()
      info.m_healStartFrame = G.TheGameLogic!.getFrame()
      this.m_healing.push(info)
      this.resetWakeFrame()
    } else {
      for (let i = 0; i < this.m_healing.length; /*++i*/) {
        if (this.m_healing[i]!.m_gettingHealedID === healee!.getID()) {
          this.m_healing.splice(i, 1)
          this.resetWakeFrame()
        } else {
          ++i
        }
      }
    }
  }

  defectAllParkedUnits(newTeam: Team | null, detectionTime: UnsignedInt): void {
    this.buildInfo()
    this.purgeDead()

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (obj === null || obj.isEffectivelyDead()) continue

        // srj sez: evil. fix better someday.
        const ju = obj.findUpdateModule(jetKey.key()) as JetAIUpdate | null
        const takeoffOrLanding = ju ? ju.friend_isTakeoffOrLandingInProgress() : false

        if (obj.isAboveTerrain() && !takeoffOrLanding) {
          // if the new team is a different controlling player, this guys loses his space.
          if (newTeam!.getControllingPlayer() !== obj.getControllingPlayer()) {
            this.releaseSpace(obj.getID())
            if (obj.getProducerID() === this.getObject()!.getID()) obj.setProducer(null)
          }
        } else {
          obj.defect(newTeam, detectionTime)
        }
      }
    }

    this.purgeDead()
  }

  killAllParkedUnits(): void {
    this.buildInfo()
    this.purgeDead()

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (obj === null || obj.isEffectivelyDead()) continue

        // srj sez: evil. fix better someday.
        const ju = obj.findUpdateModule(jetKey.key()) as JetAIUpdate | null
        const takeoffOrLanding = ju ? ju.friend_isTakeoffOrLandingInProgress() : false

        if (obj.isAboveTerrain() && !takeoffOrLanding) continue

        obj.kill()
      }
    }

    this.purgeDead()
  }

  onDie(_damageInfo: DamageInfo | null): void { this.killAllParkedUnits() }

  override update(): UpdateSleepTime {
    // alas, we need to keep the buildInfo and dead-purged stuff pretty much up to date, for
    // the client to be able to peek at. at this late date, the most expedient way is to ensure
    // our update is run every frame, and do this manually. the extra cost should be trivial, since
    // there are generally at most only a few airfields at any given time.
    this.buildInfo()
    this.purgeDead()

    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextHealFrame) {
      this.m_nextHealFrame = (now + HEAL_RATE_FRAMES) >>> 0
      const d = this.getParkingPlaceBehaviorModuleData()
      for (let i = 0; i < this.m_healing.length; /*++i*/) {
        const it = this.m_healing[i]!
        if (it.m_gettingHealedID !== INVALID_ID) {
          const objToHeal = G.TheGameLogic!.findObjectByID(it.m_gettingHealedID)
          if (objToHeal === null || objToHeal.isEffectivelyDead()) {
            this.m_healing.splice(i, 1)
          } else {
            const healInfo = new DamageInfo()
            healInfo.in.m_damageType = DamageType.DAMAGE_HEALING
            healInfo.in.m_deathType = DeathType.DEATH_NONE
            healInfo.in.m_sourceID = this.getObject()!.getID()
            healInfo.in.m_amount = fround(fround(HEAL_RATE_FRAMES * d.m_healAmount) * SECONDS_PER_LOGICFRAME_REAL)

            const body = objToHeal.getBodyModule()!
            body.attemptHealing(healInfo)
            ++i
          }
        }
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  reserveDoorForExit(objType: ThingTemplate | null, _specificObject: Object | null): ExitDoorType {
    this.buildInfo()
    this.purgeDead()

    if (objType!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) return DOOR_NONE_NEEDED

    // note that this never allocates a per-unit parking space, even if specificObject is null.
    // this is by design and is assumed by exitObjectViaDoor.
    const ppi = this.findEmptyPPI()
    if (ppi) {
      ppi.m_objectInSpace = INVALID_ID
      ppi.m_reservedForExit = true
      return ppi.m_door
    }

    return DOOR_NONE_AVAILABLE
  }

  /** Here is the thing I want you to exit */
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void {
    if (exitDoor !== DOOR_NONE_NEEDED) {
      let ppi: ParkingPlaceBehavior_ParkingPlaceInfo | null = null
      for (const it of this.m_spaces) {
        if (it.m_objectInSpace === INVALID_ID && it.m_reservedForExit === true && it.m_door === exitDoor) {
          ppi = it
          break
        }
      }

      if (!ppi) return

      ppi.m_objectInSpace = newObj!.getID()
      ppi.m_reservedForExit = false
    }

    /// @todo srj -- this is evil. fix.
    const ju = newObj!.findUpdateModule(jetKey.key()) as JetAIUpdate | null
    const parkingOffset = ju ? ju.friend_getParkingOffset() : 0
    const producedAtHelipad = newObj!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)

    // Without a free space hangarInternal and hangarInternalOrient stay as they are here, and the C++ sets them nowhere: docs/order.md.
    const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()
    if (producedAtHelipad) {
      const mtx = new Matrix3D()
      this.getObject()!.getSingleLogicalBonePosition('HeliPark01', ppinfo.hangarInternal, mtx)

      ppinfo.hangarInternalOrient = mtx.Get_Z_Rotation()
      ppinfo.parkingSpace.set(ppinfo.hangarInternal)
      ppinfo.parkingOrientation = ppinfo.hangarInternalOrient
    } else {
      if (!this.reserveSpace(newObj!.getID(), parkingOffset, ppinfo)) {
        ppinfo.parkingSpace.set(this.getObject()!.getPosition()!)
        ppinfo.parkingOrientation = this.getObject()!.getOrientation()
      }
    }

    newObj!.setPosition(ppinfo.hangarInternal)
    newObj!.setOrientation(ppinfo.hangarInternalOrient)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(newObj)

    const ai = newObj!.getAIUpdateInterface()
    if (ai) {
      let movedToRallyPoint = false
      if (producedAtHelipad) {
        const rallyPoint = this.getRallyPoint()
        if (rallyPoint) {
          ai.aiMoveToPosition(rallyPoint, CMD_FROM_AI)
          movedToRallyPoint = true
        }
      }
      if (!movedToRallyPoint) {
        if (RTS.GENERALS || !newObj!.isKindOf(KINDOF_PRODUCED_AT_HELIPAD)) {
          const exitPath = [ppinfo.parkingSpace.clone()]
          ai.aiFollowExitProductionPath(exitPath, this.getObject(), CMD_FROM_AI)
        } else {
          // Lorenzen sez: aiMoveToPosition has an added benefit.
          // It invokes the pathfinder to find a vacant destination.
          ai.aiMoveToPosition(ppinfo.parkingSpace, CMD_FROM_AI)
        }
      }
    }
  }

  unreserveDoorForExit(exitDoor: ExitDoorType): void {
    if (exitDoor !== DOOR_NONE_NEEDED) {
      for (const it of this.m_spaces) {
        if (it.m_door === exitDoor) {
          it.m_objectInSpace = INVALID_ID
          it.m_reservedForExit = false
          return
        }
      }
    }
  }

  /** define a "rally point" for units to move towards */
  setRallyPoint(pos: Coord3D | null): void {
    this.m_heliRallyPointExists = true
    this.m_heliRallyPoint.set(pos!)
  }

  getRallyPoint(): Coord3D | null {
    if (this.m_heliRallyPointExists) return this.m_heliRallyPoint
    return null
  }

  /** We only use this for the helipad -- therefore the exit position is the helipad creation point. */
  getExitPosition(exitPosition: Coord3D): Bool {
    const mtx = new Matrix3D()
    return this.getObject()!.getSingleLogicalBonePosition('HeliPark01', exitPosition, mtx)
  }

  getNaturalRallyPoint(rallyPoint: Coord3D, _offset: Bool = true): Bool {
    const mtx = new Matrix3D()
    return this.getObject()!.getSingleLogicalBonePosition('HeliPark01', rallyPoint, mtx)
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
    const currentVersion = 3
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // first, build our info, so it won't be overwritten later.
      this.buildInfo()
    }

    // spaces info count and data
    const spacesCount = ref(this.m_spaces.length & 0xff)
    xfer!.xferUnsignedByte(spacesCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // save all elements
      for (const it of this.m_spaces) {
        // object in this space
        xfer!.xferObjectID(refTo(it, 'm_objectInSpace'))

        // reserved for exit
        xfer!.xferBool(refTo(it, 'm_reservedForExit'))
      }
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const objectID = ref<ObjectID>(INVALID_ID)
      const reservedForExit = ref<Bool>(false)

      // read all elements
      for (let i = 0; i < spacesCount.value; ++i) {
        // read object id
        xfer!.xferObjectID(objectID)

        // read reserved flag
        xfer!.xferBool(reservedForExit)

        // store in vector if the vector does indeed still have room for this entry
        if (i < this.m_spaces.length) {
          this.m_spaces[i]!.m_objectInSpace = objectID.value
          this.m_spaces[i]!.m_reservedForExit = reservedForExit.value
        }
      }
    }

    // runways count and info
    const runwaysCount = ref(this.m_runways.length & 0xff)
    xfer!.xferUnsignedByte(runwaysCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // save all elements
      for (const it of this.m_runways) {
        // save object ID
        xfer!.xferObjectID(refTo(it, 'm_inUseBy'))
        xfer!.xferObjectID(refTo(it, 'm_nextInLineForTakeoff'))
        xfer!.xferBool(refTo(it, 'm_wasInLine'))
      }
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // read all elements
      for (let i = 0; i < runwaysCount.value; ++i) {
        const inUseBy = ref<ObjectID>(INVALID_ID)
        const nextInLineForTakeoff = ref<ObjectID>(INVALID_ID)
        const wasInLine = ref<Bool>(false)

        // read object ID
        xfer!.xferObjectID(inUseBy)
        xfer!.xferObjectID(nextInLineForTakeoff)
        xfer!.xferBool(wasInLine)

        // store in vector if the vector does indeed still have room for this entry
        if (i < this.m_runways.length) {
          this.m_runways[i]!.m_inUseBy = inUseBy.value
          this.m_runways[i]!.m_nextInLineForTakeoff = nextInLineForTakeoff.value
          this.m_runways[i]!.m_wasInLine = wasInLine.value
        }
      }
    }

    // healees
    const healCount = ref(this.m_healing.length & 0xff)
    xfer!.xferUnsignedByte(healCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // save all elements
      for (const it of this.m_healing) {
        // save object ID
        xfer!.xferObjectID(refTo(it, 'm_gettingHealedID'))
        xfer!.xferUnsignedInt(refTo(it, 'm_healStartFrame'))
      }
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // read all elements
      this.m_healing.length = 0
      for (let i = 0; i < healCount.value; ++i) {
        const info = new ParkingPlaceBehavior_HealingInfo()

        // read object ID
        xfer!.xferObjectID(refTo(info, 'm_gettingHealedID'))
        xfer!.xferUnsignedInt(refTo(info, 'm_healStartFrame'))
        this.m_healing.push(info)
      }
    }

    if (version.value >= 2) {
      xfer!.xferCoord3D(this.m_heliRallyPoint)
      xfer!.xferBool(refTo(this, 'm_heliRallyPointExists'))
    }

    if (version.value >= 3) {
      xfer!.xferUnsignedInt(refTo(this, 'm_nextHealFrame'))
    } else {
      // old file .. just wake it up right away, and it will fall into the correct pattern
      if (xfer!.getXferMode() === XferMode.XFER_LOAD) this.m_nextHealFrame = 0
    }
  }

  /** Load post process */
  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()

    // no, this is bad.. it is NOT SAFE to call setWakeFrame from the xfer system. crap. (srj)
    // make sure we are awake... old save games let us sleep
  }
}
mixin(ParkingPlaceBehavior, ExitInterface)

export class ParkingPlaceBehavior_ParkingPlaceInfo {
  readonly m_hangarStart = new Coord3D()
  m_hangarStartOrient: Real = 0
  readonly m_location = new Coord3D()
  readonly m_prep = new Coord3D()
  m_orientation: Real = 0
  m_runway: Int = 0
  m_door: ExitDoorType = DOOR_NONE_AVAILABLE
  m_objectInSpace: ObjectID = INVALID_ID
  m_reservedForExit: Bool = false

  clone(): ParkingPlaceBehavior_ParkingPlaceInfo {
    const that = new ParkingPlaceBehavior_ParkingPlaceInfo()
    that.m_hangarStart.set(this.m_hangarStart)
    that.m_hangarStartOrient = this.m_hangarStartOrient
    that.m_location.set(this.m_location)
    that.m_prep.set(this.m_prep)
    that.m_orientation = this.m_orientation
    that.m_runway = this.m_runway
    that.m_door = this.m_door
    that.m_objectInSpace = this.m_objectInSpace
    that.m_reservedForExit = this.m_reservedForExit
    return that
  }
}

export class ParkingPlaceBehavior_RunwayInfo {
  readonly m_start = new Coord3D()
  readonly m_end = new Coord3D()
  m_inUseBy: ObjectID = INVALID_ID
  m_nextInLineForTakeoff: ObjectID = INVALID_ID
  m_wasInLine: Bool = false

  clone(): ParkingPlaceBehavior_RunwayInfo {
    const that = new ParkingPlaceBehavior_RunwayInfo()
    that.m_start.set(this.m_start)
    that.m_end.set(this.m_end)
    that.m_inUseBy = this.m_inUseBy
    that.m_nextInLineForTakeoff = this.m_nextInLineForTakeoff
    that.m_wasInLine = this.m_wasInLine
    return that
  }
}

export class ParkingPlaceBehavior_HealingInfo {
  m_gettingHealedID: ObjectID = INVALID_ID
  m_healStartFrame: UnsignedInt = 0
}
