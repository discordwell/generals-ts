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

// Translated to TypeScript and changed: FlightDeckBehavior.h and FlightDeckBehavior.cpp.

import {
  AICommandParms, AICommandType, AIUpdateInterface, AIUpdateModuleData, type Bool, CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, DieModuleInterface,
  DistanceCalculationType, ExitDoorType, ExitInterface, FOREVER, type FieldParse, G, GuardMode, INI, type Int, JetAIUpdate, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, MAX_RUNWAYS,
  Matrix3D, ModelConditionFlagType, Module, ModuleData, ModuleInterfaceType, MultiIniFieldParse, NO_MAX_SHOTS_LIMIT, NUM_MODELCONDITION_DOOR_STATES, NUM_RUNWAY_BONES, NameKeyType,
  Object, ObjectID, ObjectStatusTypes, ParkingPlaceBehaviorInterface, ParkingPlaceBehaviorInterface_PPInfo, ParticleSystemTemplate, RUNWAY_END_BONE, RUNWAY_START_BONE, type Real,
  type Ref, RunwayReservationType, SECONDS_PER_LOGICFRAME_REAL, Sin, StaticNameKey, Team, Thing, ThingTemplate, type UnsignedInt, UpdateModule, UpdateSleepTime, Xfer, XferMode, mixin,
  ref, refTo,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID
const { CMD_FROM_AI, CMD_FROM_PLAYER } = CommandSourceType
const { OBJECT_STATUS_DECK_HEIGHT_OFFSET, OBJECT_STATUS_NO_ATTACK, OBJECT_STATUS_REASSIGN_PARKING, OBJECT_STATUS_SOLD, OBJECT_STATUS_UNDER_CONSTRUCTION } = ObjectStatusTypes
const { MODELCONDITION_DOOR_2_CLOSING, MODELCONDITION_DOOR_2_OPENING } = ModelConditionFlagType
const {
  AICMD_ATTACKMOVE_TO_POSITION, AICMD_ATTACK_OBJECT, AICMD_ATTACK_POSITION, AICMD_ENTER, AICMD_FORCE_ATTACK_OBJECT, AICMD_GUARD_POSITION, AICMD_IDLE, AICMD_NO_COMMAND,
} = AICommandType

const DECK_HEIGHT_OFFSET = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_DECK_HEIGHT_OFFSET)
const NO_ATTACK = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_NO_ATTACK)
const REASSIGN_PARKING = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_REASSIGN_PARKING)

const scratchVector = new Coord3D()

export class RunwayDefinition {
  m_spacesBoneNames: string[] = []
  m_taxiBoneNames: string[] = []
  m_creationBoneNames: string[] = []
  readonly m_takeoffBoneNames: string[] = Array.from({ length: NUM_RUNWAY_BONES }, () => '')
  readonly m_landingBoneNames: string[] = Array.from({ length: NUM_RUNWAY_BONES }, () => '')
  m_catapultParticleSystem: ParticleSystemTemplate | null = null
}

export class FlightDeckBehaviorModuleData extends AIUpdateModuleData {
  readonly m_runwayInfo: RunwayDefinition[] = Array.from({ length: MAX_RUNWAYS }, () => new RunwayDefinition())
  m_thingTemplateName: string = ''
  m_healAmount: Real = 0
  m_approachHeight: Real = 0
  m_landingDeckHeightOffset: Real = 0
  m_numRows: Int = 0
  m_numCols: Int = 0
  m_cleanupFrames: UnsignedInt = 0
  m_humanFollowFrames: UnsignedInt = 0
  m_replacementFrames: UnsignedInt = 0
  m_dockAnimationFrames: UnsignedInt = 0
  m_launchWaveFrames: UnsignedInt = 0
  m_launchRampFrames: UnsignedInt = 0
  m_lowerRampFrames: UnsignedInt = 0
  m_catapultFireFrames: UnsignedInt = 0

  static parseRunwayStrip(ini: INI, _instance: unknown, store: Ref<string[]>, _userData: unknown): void {
    const runwayNames = store.value

    let token = ini.getNextTokenOrNull()
    if (token !== null) {
      runwayNames[RUNWAY_START_BONE] = token
      token = ini.getNextTokenOrNull()
      if (token !== null) runwayNames[RUNWAY_END_BONE] = token
    }
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)

    const parseRunwayStrip = FlightDeckBehaviorModuleData.parseRunwayStrip
    const dataFieldParse: readonly FieldParse<FlightDeckBehaviorModuleData>[] = [
      ['NumRunways', INI.parseInt, null, 'm_numCols'],
      ['NumSpacesPerRunway', INI.parseInt, null, 'm_numRows'],
      ['Runway1Spaces', INI.parseAsciiStringVector, null, 'm_runwayInfo.0.m_spacesBoneNames'],
      ['Runway1Takeoff', parseRunwayStrip, null, 'm_runwayInfo.0.m_takeoffBoneNames'],
      ['Runway1Landing', parseRunwayStrip, null, 'm_runwayInfo.0.m_landingBoneNames'],
      ['Runway1Taxi', INI.parseAsciiStringVector, null, 'm_runwayInfo.0.m_taxiBoneNames'],
      ['Runway1Creation', INI.parseAsciiStringVector, null, 'm_runwayInfo.0.m_creationBoneNames'],
      ['Runway1CatapultSystem', INI.parseParticleSystemTemplate, null, 'm_runwayInfo.0.m_catapultParticleSystem'],
      ['Runway2Spaces', INI.parseAsciiStringVector, null, 'm_runwayInfo.1.m_spacesBoneNames'],
      ['Runway2Takeoff', parseRunwayStrip, null, 'm_runwayInfo.1.m_takeoffBoneNames'],
      ['Runway2Landing', parseRunwayStrip, null, 'm_runwayInfo.1.m_landingBoneNames'],
      ['Runway2Taxi', INI.parseAsciiStringVector, null, 'm_runwayInfo.1.m_taxiBoneNames'],
      ['Runway2Creation', INI.parseAsciiStringVector, null, 'm_runwayInfo.1.m_creationBoneNames'],
      ['Runway2CatapultSystem', INI.parseParticleSystemTemplate, null, 'm_runwayInfo.1.m_catapultParticleSystem'],
      ['ApproachHeight', INI.parseReal, null, 'm_approachHeight'],
      ['LandingDeckHeightOffset', INI.parseReal, null, 'm_landingDeckHeightOffset'],
      ['HealAmountPerSecond', INI.parseReal, null, 'm_healAmount'],
      ['ParkingCleanupPeriod', INI.parseDurationUnsignedInt, null, 'm_cleanupFrames'],
      ['HumanFollowPeriod', INI.parseDurationUnsignedInt, null, 'm_humanFollowFrames'],
      ['PayloadTemplate', INI.parseAsciiString, null, 'm_thingTemplateName'],
      ['ReplacementDelay', INI.parseDurationUnsignedInt, null, 'm_replacementFrames'],
      ['DockAnimationDelay', INI.parseDurationUnsignedInt, null, 'm_dockAnimationFrames'],
      ['LaunchWaveDelay', INI.parseDurationUnsignedInt, null, 'm_launchWaveFrames'],
      ['LaunchRampDelay', INI.parseDurationUnsignedInt, null, 'm_launchRampFrames'],
      ['LowerRampDelay', INI.parseDurationUnsignedInt, null, 'm_lowerRampFrames'],
      ['CatapultFireDelay', INI.parseDurationUnsignedInt, null, 'm_catapultFireFrames'],
      [null, null, null, 0],
    ]
    p.add(dataFieldParse)
  }
}

// don't really need to autoheal every frame....
const HEAL_RATE_FRAMES: Int = LOGICFRAMES_PER_SECOND / 5

const moduleNameKey = new StaticNameKey('FlightDeckBehavior')
const jetKey = new StaticNameKey('JetAIUpdate')

/** Handles aircraft movement and parking behavior for aircraft carriers. */
export interface FlightDeckBehavior extends ExitInterface {}
export class FlightDeckBehavior extends AIUpdateInterface implements ParkingPlaceBehaviorInterface, DieModuleInterface, ExitInterface {
  m_thingTemplate: ThingTemplate | null = null
  readonly m_spaces: FlightDeckBehavior_FlightDeckInfo[] = []
  readonly m_runways: FlightDeckBehavior_RunwayInfo[] = []
  /** note, this list can vary in size, and be larger than the parking space count */
  readonly m_healing: FlightDeckBehavior_HealingInfo[] = []
  m_nextHealFrame: UnsignedInt = FOREVER
  m_nextCleanupFrame: UnsignedInt = 0
  m_startedProductionFrame: UnsignedInt = FOREVER
  m_nextAllowedProductionFrame: UnsignedInt = 0
  readonly m_nextLaunchWaveFrame: UnsignedInt[] = Array.from({ length: MAX_RUNWAYS }, () => 0)
  /** The frame the ramp has completed raising. */
  readonly m_rampUpFrame: UnsignedInt[] = Array.from({ length: MAX_RUNWAYS }, () => 0)
  /** The frame the catapult effect created. */
  readonly m_catapultSystemFrame: UnsignedInt[] = Array.from({ length: MAX_RUNWAYS }, () => 0)
  /** The frame the ramp begins to lower. */
  readonly m_lowerRampFrame: UnsignedInt[] = Array.from({ length: MAX_RUNWAYS }, () => 0)
  m_designatedTarget: ObjectID = INVALID_ID
  m_designatedCommand: AICommandType = AICMD_NO_COMMAND
  readonly m_designatedPosition = new Coord3D()
  m_gotInfo: Bool = false
  readonly m_rampUp: Bool[] = Array.from({ length: MAX_RUNWAYS }, () => false)

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void { super.destroy() }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FlightDeckBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getFlightDeckBehaviorModuleData(): FlightDeckBehaviorModuleData { return this.getModuleData() as FlightDeckBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FlightDeckBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, FlightDeckBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  // BehaviorModule
  override getParkingPlaceBehaviorInterface(): ParkingPlaceBehaviorInterface | null { return this }
  override getUpdateExitInterface(): ExitInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  // ExitInterface
  /** Contain style exiters are getting the ability to space out exits, so ask this before reserveDoor as a kind of no-commitment check. */
  isExitBusy(): Bool { return false }
  exitObjectByBudding(_newObj: Object | null, _budHost: Object | null): void {}
  getExitPosition(_rallyPoint: Coord3D): Bool { return false }
  getNaturalRallyPoint(_rallyPoint: Coord3D, _offset: Bool = true): Bool { return false }
  setRallyPoint(_pos: Coord3D | null): void {}
  getRallyPoint(): Coord3D | null { return null }

  // ParkingPlaceBehaviorInterface
  getRunwayCount(): Int { return this.m_runways.length }
  getApproachHeight(): Real { return this.getFlightDeckBehaviorModuleData().m_approachHeight }
  getLandingDeckHeightOffset(): Real { return this.getFlightDeckBehaviorModuleData().m_landingDeckHeightOffset }

  buildInfo(createUnits: Bool = true): void {
    if (this.m_gotInfo) return

    const data = this.getFlightDeckBehaviorModuleData()
    const object = this.getObject()!

    this.m_thingTemplate = G.TheThingFactory!.findTemplate(data.m_thingTemplateName)

    if (object.testStatus(OBJECT_STATUS_UNDER_CONSTRUCTION) || object.testStatus(OBJECT_STATUS_SOLD)) return

    // Initialize the spaces that planes will eventually be assigned to for parking purposes
    const flightDeckInfo = new FlightDeckBehavior_FlightDeckInfo()

    // We want to sort the spaces so that we have runway 1 space 1, runway 2 space 1, R1S2, R2S2, R1S3...
    for (let row = 0; row < data.m_numRows; row++) {
      for (let col = 0; col < data.m_numCols; col++) {
        const mtx = new Matrix3D()

        // Convert the module data bone names into coordinates that we can use
        // With fewer names than NumSpacesPerRunway the C++ reads behind the end of the list.
        object.getSingleLogicalBonePosition(data.m_runwayInfo[col]!.m_spacesBoneNames[row]!, flightDeckInfo.m_prep, mtx)
        flightDeckInfo.m_orientation = mtx.Get_Z_Rotation()

        // Init basic runway stuff
        flightDeckInfo.m_runway = col
        flightDeckInfo.m_objectInSpace = INVALID_ID

        // Create the payload
        if (this.m_thingTemplate && createUnits) {
          const jet = G.TheThingFactory!.newObject(this.m_thingTemplate, object.getControllingPlayer()!.getDefaultTeam())
          if (jet) {
            jet.setProducer(object)
            jet.setStatus(DECK_HEIGHT_OFFSET)

            // Init positioning.
            jet.setPosition(flightDeckInfo.m_prep)
            jet.setOrientation(flightDeckInfo.m_orientation)

            // Assign jet to space
            flightDeckInfo.m_objectInSpace = jet.getID()
          }
        }

        this.m_spaces.push(flightDeckInfo.clone())
      }
    }

    // Now initialize the runway take-off and landing information.
    const info = new FlightDeckBehavior_RunwayInfo()
    for (let col = 0; col < data.m_numCols; ++col) {
      const runwayInfo = data.m_runwayInfo[col]!

      object.getSingleLogicalBonePosition(runwayInfo.m_takeoffBoneNames[RUNWAY_START_BONE]!, info.m_start, null)
      object.getSingleLogicalBonePosition(runwayInfo.m_takeoffBoneNames[RUNWAY_END_BONE]!, info.m_end, null)
      object.getSingleLogicalBonePosition(runwayInfo.m_landingBoneNames[RUNWAY_START_BONE]!, info.m_landingStart, null)
      object.getSingleLogicalBonePosition(runwayInfo.m_landingBoneNames[RUNWAY_END_BONE]!, info.m_landingEnd, null)

      info.m_inUseByForTakeoff = INVALID_ID
      info.m_inUseByForLanding = INVALID_ID

      // Get the taxi bones and store them as well (possible to have none!)
      info.m_taxi.length = 0
      for (const name of runwayInfo.m_taxiBoneNames) {
        const taxiPos = new Coord3D()
        const mtx = new Matrix3D()

        // Get the position of the taxi bone.
        object.getSingleLogicalBonePosition(name, taxiPos, mtx)

        // Add it to the taxi vector
        info.m_taxi.push(taxiPos)
      }

      // Get the creation bones and store them as well
      info.m_creation.length = 0
      let firstTime = true
      for (const name of runwayInfo.m_creationBoneNames) {
        const pos = new Coord3D()
        const mtx = new Matrix3D()

        // Get the position of the creation bone.
        object.getSingleLogicalBonePosition(name, pos, mtx)

        if (firstTime) {
          firstTime = false
          info.m_startOrient = mtx.Get_Z_Rotation()
          info.m_startTransform.set(mtx)
        }

        // Add it to the taxi vector
        info.m_creation.push(pos)
      }

      this.m_runways.push(info.clone())
    }

    this.m_gotInfo = true
  }

  purgeDead(): void {
    this.buildInfo()

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (obj === null || obj.isEffectivelyDead()) it.m_objectInSpace = INVALID_ID
      }
    }

    for (const it of this.m_runways) {
      if (it.m_inUseByForTakeoff !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_inUseByForTakeoff)
        if (obj === null || obj.isEffectivelyDead()) it.m_inUseByForTakeoff = INVALID_ID
      }
      if (it.m_inUseByForLanding !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(it.m_inUseByForLanding)
        if (obj === null || obj.isEffectivelyDead()) it.m_inUseByForLanding = INVALID_ID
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

  findPPI(id: ObjectID): FlightDeckBehavior_FlightDeckInfo | null {
    if (!this.m_gotInfo || id === INVALID_ID) return null

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) return it
    }

    return null
  }

  findEmptyPPI(): FlightDeckBehavior_FlightDeckInfo | null {
    if (!this.m_gotInfo) return null

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === INVALID_ID) return it
    }

    return null
  }

  /** note: called from client, so MUST NOT modify self in any way, or desyncs will occur */
  shouldReserveDoorWhenQueued(_thing: ThingTemplate | null): Bool { return true }

  /** note: called from client, so MUST NOT modify self in any way, or desyncs will occur */
  hasAvailableSpaceFor(_thing: ThingTemplate | null): Bool {
    // degenerate case, shouldn't happen, but just in case...
    if (!this.m_gotInfo) return false

    for (const it of this.m_spaces) {
      let id = it.m_objectInSpace

      // since this is const, and we can't purge the dead safely, just peek and see if we have a dead thing.
      if (id !== INVALID_ID) {
        const obj = G.TheGameLogic!.findObjectByID(id)
        if (obj === null || obj.isEffectivelyDead()) id = INVALID_ID
      }

      if (id === INVALID_ID) return true
    }

    return false
  }

  reserveSpace(id: ObjectID, parkingOffset: Real, info: ParkingPlaceBehaviorInterface_PPInfo | null): Bool {
    this.buildInfo()
    this.purgeDead()

    const d = this.getFlightDeckBehaviorModuleData()

    let ppi = this.findPPI(id)
    if (ppi === null) {
      ppi = this.findEmptyPPI()
      if (ppi === null) return false // nothing available
    }

    ppi.m_objectInSpace = id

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

    return true
  }

  /** The C++ looks for an aircraft with several spaces here and reports it in a debug build only. Nobody calls it. */
  validateAssignments(): void {}

  calcPPInfo(id: ObjectID, info: ParkingPlaceBehaviorInterface_PPInfo | null): void {
    const ppi = this.findPPI(id)
    if (!ppi) {
      // Utter failure.
      return
    }
    const rr = this.m_runways[ppi.m_runway]!

    if (info) {
      const d = this.getFlightDeckBehaviorModuleData()
      const APPROACH_DIST: Real = 0.75
      info.parkingSpace.set(ppi.m_prep)
      info.runwayPrep.set(ppi.m_prep)
      info.parkingOrientation = ppi.m_orientation
      info.runwayStart.set(rr.m_start)
      info.runwayEnd.set(rr.m_end)
      info.runwayExit.set(rr.m_end)
      info.runwayExit.x = fround(info.runwayExit.x + fround(fround(rr.m_end.x - rr.m_start.x) * APPROACH_DIST))
      info.runwayExit.y = fround(info.runwayExit.y + fround(fround(rr.m_end.y - rr.m_start.y) * APPROACH_DIST))
      info.runwayExit.z = fround(fround(rr.m_end.z + d.m_approachHeight) + d.m_landingDeckHeightOffset)

      info.runwayLandingStart.set(rr.m_landingStart)
      info.runwayLandingEnd.set(rr.m_landingEnd)
      info.runwayApproach.set(rr.m_landingStart)
      info.runwayApproach.x = fround(info.runwayApproach.x + fround(fround(rr.m_landingStart.x - rr.m_landingEnd.x) * APPROACH_DIST))
      info.runwayApproach.y = fround(info.runwayApproach.y + fround(fround(rr.m_landingStart.y - rr.m_landingEnd.y) * APPROACH_DIST))
      info.runwayApproach.z = fround(fround(rr.m_landingStart.z + d.m_approachHeight) + d.m_landingDeckHeightOffset)

      // Cache the runway's takeoff distance used by JetAIUpdate for calculating lift.
      const vector = scratchVector.set(info.runwayStart)
      vector.sub(info.runwayEnd)
      info.runwayTakeoffDist = vector.length()

      for (const it of this.m_runways) {
        if (it.m_inUseByForTakeoff === id) info.runwayStart.set(info.runwayPrep)
      }
    }
  }

  releaseSpace(id: ObjectID): void {
    this.buildInfo()
    this.purgeDead()

    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) it.m_objectInSpace = INVALID_ID
    }

    const obj = G.TheGameLogic!.findObjectByID(id)
    if (obj) obj.clearStatus(DECK_HEIGHT_OFFSET)
  }

  getRunwayReservation(runway: Int, type: RunwayReservationType): ObjectID {
    this.buildInfo()
    this.purgeDead()
    switch (type) {
      case RunwayReservationType.RESERVATION_TAKEOFF:
        return this.m_runways[runway]!.m_inUseByForTakeoff
      case RunwayReservationType.RESERVATION_LANDING:
        return this.m_runways[runway]!.m_inUseByForLanding
      default:
        return INVALID_ID
    }
  }

  /** Aircraft carrier controls this functionality with an iron fist. */
  transferRunwayReservationToNextInLineForTakeoff(_id: ObjectID): void {}

  reserveRunway(id: ObjectID, forLanding: Bool): Bool {
    this.buildInfo()
    this.purgeDead()

    let runway = -1

    if (!forLanding) {
      // Only look at the front spaces for takeoff. You can't take off from the back!
      const data = this.getFlightDeckBehaviorModuleData()
      for (let i = 0; i < data.m_numCols; i++) {
        if (this.m_spaces[i]!.m_objectInSpace === id) {
          runway = this.m_spaces[i]!.m_runway
          break
        }
      }
    } else {
      // Look at all spaces for landing.
      for (const it of this.m_spaces) {
        if (it.m_objectInSpace === id) {
          runway = it.m_runway
          break
        }
      }
    }
    if (runway === -1) return false

    const info = this.m_runways[runway]!
    if ((info.m_inUseByForTakeoff === id && !forLanding) || (info.m_inUseByForLanding === id && forLanding)) {
      return true
    } else if ((info.m_inUseByForTakeoff === INVALID_ID && !forLanding) || (info.m_inUseByForLanding === INVALID_ID && forLanding)) {
      if (forLanding) info.m_inUseByForLanding = id
      else info.m_inUseByForTakeoff = id

      return true
    }

    return false
  }

  releaseRunway(id: ObjectID): void {
    this.buildInfo()
    this.purgeDead()

    for (const it of this.m_runways) {
      if (it.m_inUseByForTakeoff === id) it.m_inUseByForTakeoff = INVALID_ID
      if (it.m_inUseByForLanding === id) it.m_inUseByForLanding = INVALID_ID
    }
  }

  getTaxiLocations(id: ObjectID): Coord3D[] | null {
    // Find the runway the object is assigned to.
    let runway = -1
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) {
        runway = it.m_runway
        break
      }
    }

    if (runway === -1) return null

    // Now get the runway we're assigned to and return it's taxi vector
    return this.m_runways[runway]!.m_taxi
  }

  getCreationLocations(id: ObjectID): Coord3D[] | null {
    // Find the runway the object is assigned to.
    let runway = -1
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace === id) {
        runway = it.m_runway
        break
      }
    }

    if (runway === -1) return null

    // Now get the runway we're assigned to and return it's creation vector
    return this.m_runways[runway]!.m_creation
  }

  isAbleToGiveUpParkingSpace(jet: Object | null): Bool {
    // If we're airborne or non-existant, someone else can have my spot if they need it.
    if (!jet || jet.isAirborneTarget()) return true

    const ai = jet.getAI() as JetAIUpdate | null
    if (ai) {
      // If I'm not idle, I'm certainly not parked. But I could be on route to park in my space!
      if (!ai.isIdle() && !ai.isTaxiingToParking()) {
        // We're definitely not airborne, so if our pending command is to land at the carrier, nuke the pending
        // command.
        const command = ai.friend_getPendingCommandType()
        if (command === AICMD_ENTER || this.m_designatedCommand === AICMD_IDLE) {
          ai.friend_purgePendingCommand()
          return false
        }

        // But make sure we're not waiting to takeoff!
        for (const it of this.m_runways) {
          if (it.m_inUseByForTakeoff === jet.getID()) return false
        }
        return true
      }
    }
    return false
  }

  isInPositionToTakeoff(jet: Object): Bool {
    const ai = jet.getAI()
    const data = this.getFlightDeckBehaviorModuleData()
    if (ai) {
      for (let i = 0; i < data.m_numCols; i++) {
        if (this.m_spaces[i]!.m_objectInSpace === jet.getID()) {
          // This code fixes a problem where there is a one frame lag between the
          // time a jet gets assigned to the front spot, and the time it's AI is able to
          // order it to taxi into the position. When this happens, the ramp triggers its
          // animation, and the jet drives through it. So to counter that, simply check
          // the distance between the jet and the space.
          const distanceSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(
            jet, this.m_spaces[i]!.m_prep, DistanceCalculationType.FROM_CENTER_2D)
          if (distanceSqr < 10) return true
          return false
        }
      }
    }
    return false
  }

  isAbleToMoveForward(jet: Object): Bool {
    const jetAI = jet.getAI() as JetAIUpdate | null
    if (jetAI && !jet.isAirborneTarget()) {
      // We're not airborne.
      if (jetAI.isIdle()) {
        // We're idle (not moving)
        return true
      }

      // We might be rearming... if so, allow it.
      if (jetAI.isReloading()) return true
    }
    return false
  }

  calcBestParkingAssignment(id: ObjectID, pos: Coord3D | null, oldIndex: Ref<Int> | null = null, newIndex: Ref<Int> | null = null): Bool {
    // Find the runway the object is assigned to.
    let runway = -1
    let myIndex = 0
    let myIt: FlightDeckBehavior_FlightDeckInfo | null = null
    for (; myIndex < this.m_spaces.length; myIndex++) {
      const it = this.m_spaces[myIndex]!
      if (it.m_objectInSpace === id) {
        myIt = it
        runway = it.m_runway

        if (pos) pos.set(it.m_prep)
        break
      }
    }

    if (oldIndex) oldIndex.value = myIndex

    // Now iterate the runway again in search of an empty spot in front of it. If we reach the same
    // plane again, then we're done because there is no better spot!

    // Search for the front-most available space that doesn't have any planes blocking it. So start from
    // the back and keep looking at empty spaces until we find one with a plane blocking.

    let checkForPlaneInWay = false
    let bestIt: FlightDeckBehavior_FlightDeckInfo | null = null
    let bestJet: Object | null = null
    let bestIndex = 0
    for (let index = 0; index < this.m_spaces.length; index++) {
      const thatIt = this.m_spaces[index]!
      const nonIdleJet = G.TheGameLogic!.findObjectByID(thatIt.m_objectInSpace)
      if (myIt === thatIt) {
        // Done, don't look at my spot, nor spots behind me.
        if (bestIt) {
          myIt.m_objectInSpace = bestJet ? bestJet.getID() : INVALID_ID
          bestIt.m_objectInSpace = id

          if (newIndex) newIndex.value = bestIndex

          // Promoted forward.
          return true
        }
        // Did not get promoted forward.
        return false
      }
      if (thatIt.m_runway === runway) {
        if (!nonIdleJet || this.isAbleToGiveUpParkingSpace(nonIdleJet)) {
          if (!checkForPlaneInWay) {
            // We can take this spot! But first find the flight deck info entry for it.Now handle assignment swap.
            bestIt = thatIt
            bestJet = nonIdleJet
            bestIndex = index
            checkForPlaneInWay = true
            if (pos) pos.set(thatIt.m_prep)
          }
        } else if (checkForPlaneInWay) {
          // Ugh, there's a plane parked between us and the best spot!
          checkForPlaneInWay = false
          if (pos) {
            pos.set(myIt!.m_prep) // reset the original position.
            bestIt = null
          }
        }
      }
    }
    // Did not get promoted forward
    return false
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
      const info = new FlightDeckBehavior_HealingInfo()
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

    const data = this.getFlightDeckBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()
    if (now >= this.m_nextHealFrame) {
      this.m_nextHealFrame = (now + HEAL_RATE_FRAMES) >>> 0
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
            healInfo.in.m_amount = fround(fround(HEAL_RATE_FRAMES * data.m_healAmount) * SECONDS_PER_LOGICFRAME_REAL)
            const body = objToHeal.getBodyModule()!
            body.attemptHealing(healInfo)
            ++i
          }
        }
      }
    }

    // Periodically, we want to look at all the aircraft assignments and keep them near the front
    // of the carrier at all times. We do this with the following steps:
    //   1) Detect non-idle plane assigned to frontmost spaces (implying spot is empty)
    //   2) Promote next idle plane behind it to move up and take it's spot. The original plane will
    //      get assigned to it's old spot (thus bubblesorted eventually to the rear).
    if (now >= this.m_nextCleanupFrame) {
      this.m_nextCleanupFrame = (now + data.m_cleanupFrames) >>> 0

      const complete = Array.from({ length: MAX_RUNWAYS }, () => false)
      for (let spaceID = 0; spaceID < this.m_spaces.length; spaceID++) {
        const it = this.m_spaces[spaceID]!
        const nonIdleJet = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (!nonIdleJet || this.isAbleToGiveUpParkingSpace(nonIdleJet)) {
          // Either we don't have a jet, or the jet is busy (meaning it's not parked there). When a jet
          // isn't in his spot, we will look for jets behind him to move up to take up his spot.
          let runwayCount = data.m_numCols
          for (let tempID = spaceID; tempID < this.m_spaces.length; tempID++) {
            const tempIt = this.m_spaces[tempID]!
            if (runwayCount > 0) {
              // Because the spaces are sorted Runway 1 Space 1, R2S1, R1S2, R2S2 etc, we simply iterate
              // every other space. If there were 3 or 4 runways, then we would jump the number of runways
              // before each check so we don't get aircraft from a different runway getting moved up!
              runwayCount--
              continue
            }

            if (complete[it.m_runway]) continue

            // Now we have the correct runway. Check if that spot has an idle plane in it!
            const parkedJet = G.TheGameLogic!.findObjectByID(tempIt.m_objectInSpace)
            if (parkedJet && this.isAbleToMoveForward(parkedJet)) {
              // We have found the best candidate to replace our empty space. Now handle assignment swap.
              it.m_objectInSpace = parkedJet.getID()
              tempIt.m_objectInSpace = nonIdleJet ? nonIdleJet.getID() : INVALID_ID

              // Give the parkedJet a move order to taxi over to the new spot.
              // However, we need to set a status bit to tell the AI the difference between taxiing from
              // a hangar and reassigning a parking space.
              parkedJet.setStatus(REASSIGN_PARKING)

              // Doesn't matter what we push in now, the JetOrHeliTaxiState::onEnter() will nuke it
              // and calculate the taxi point to move through.
              const exitPath = [it.m_prep.clone()]
              parkedJet.getAI()!.aiFollowExitProductionPath(exitPath, this.getObject(), CMD_FROM_AI)

              // Determine if the first plane in each row has completed a move. We want to lag the
              // additional planes instead of moving them all simultaneously. So this is the exit
              // condition if one plane per runway has been bumped.
              complete[it.m_runway] = true
              this.m_nextCleanupFrame = (now + data.m_humanFollowFrames) >>> 0
            }
            // Break through and advance to the next spot!
            break
          }
        }
      }
    }

    // Handle automatic production of lost aircraft.

    // Reset timer if we just finished building an aircraft.
    if (this.m_nextAllowedProductionFrame <= now) this.m_startedProductionFrame = FOREVER

    for (const it of this.m_spaces) {
      // Unassigned space?... so we can build a replacement.
      if (it.m_objectInSpace === INVALID_ID) {
        // But are we already building one?
        const pu = this.getObject()!.getProductionUpdateInterface()
        if (pu === null) break
        if (!pu.getProductionCount() && now >= this.m_nextAllowedProductionFrame && this.m_thingTemplate !== null) {
          // Queue the build
          pu.queueCreateUnit(this.m_thingTemplate, pu.requestUniqueUnitID())

          this.m_startedProductionFrame = now
          this.m_nextAllowedProductionFrame = (now + data.m_replacementFrames + data.m_dockAnimationFrames) >>> 0
        }

        break
      }
    }

    // If the carrier has at least one aircraft, then allow it to attack.
    let hasAircraft = false
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        hasAircraft = true
        break
      }
    }
    this.getObject()!.setStatus(NO_ATTACK, !hasAircraft)
    const draw = this.getObject()!.getDrawable()

    // Check for timer expiry -- are we allowed to launch the next wave yet?
    for (let i = 0; i < data.m_numCols; i++) {
      const jet = G.TheGameLogic!.findObjectByID(this.m_spaces[i]!.m_objectInSpace)
      if (jet && !this.isAbleToGiveUpParkingSpace(jet) && this.isInPositionToTakeoff(jet) && this.hasTakeoffOrders()) {
        if (this.m_nextLaunchWaveFrame[i]! <= now) {
          // Handle making the ramp going up and holding the launch until it's completely up.
          if (!this.m_rampUp[i]) {
            this.m_rampUp[i] = true
            this.m_rampUpFrame[i] = (now + data.m_launchRampFrames) >>> 0
            this.m_lowerRampFrame[i] = FOREVER
            // ****MAX_RUNWAYS***** if defined beyond 3, then this code will need to be rewritten or more modelcondition flags will
            //                      need to be added.
            const opening = (MODELCONDITION_DOOR_2_OPENING + i * NUM_MODELCONDITION_DOOR_STATES) as ModelConditionFlagType
            const closing = (MODELCONDITION_DOOR_2_CLOSING + i * NUM_MODELCONDITION_DOOR_STATES) as ModelConditionFlagType
            draw!.clearAndSetModelConditionState(closing, opening)
          }

          // Handle launching the wave of fighters.
          if (this.m_rampUp[i] && this.m_rampUpFrame[i]! <= now) {
            const jetAI = jet.getAI()
            if (jetAI) {
              this.propagateOrderToSpecificPlane(jet)
              this.m_nextLaunchWaveFrame[i] = (now + data.m_launchWaveFrames) >>> 0
              this.m_catapultSystemFrame[i] = (now + data.m_catapultFireFrames) >>> 0
              this.m_lowerRampFrame[i] = (now + data.m_lowerRampFrames) >>> 0
            }
          }
        }
      }

      // Handle firing of the catapult steam effect upon launching planes.
      if (this.m_catapultSystemFrame[i]! <= now && data.m_runwayInfo[i]!.m_catapultParticleSystem) {
        const ps = G.TheParticleSystemManager!.createParticleSystem(data.m_runwayInfo[i]!.m_catapultParticleSystem)
        this.m_catapultSystemFrame[i] = FOREVER
        if (ps) {
          ps.setLocalTransform(this.m_runways[i]!.m_startTransform)
          ps.setPosition(this.m_runways[i]!.m_start)
        }
      }

      // Handle lowering the ramp after the fighter has been launched.
      if (this.m_rampUp[i] && this.m_lowerRampFrame[i]! <= now) {
        this.m_rampUp[i] = false
        // ****MAX_RUNWAYS***** if defined beyond 3, then this code will need to be rewritten or more modelcondition flags will
        //                      need to be added.
        const opening = (MODELCONDITION_DOOR_2_OPENING + i * NUM_MODELCONDITION_DOOR_STATES) as ModelConditionFlagType
        const closing = (MODELCONDITION_DOOR_2_CLOSING + i * NUM_MODELCONDITION_DOOR_STATES) as ModelConditionFlagType
        draw!.clearAndSetModelConditionState(opening, closing)
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Uses the same door for all production. */
  reserveDoorForExit(_objType: ThingTemplate | null, _specificObject: Object | null): ExitDoorType { return ExitDoorType.DOOR_1 }

  /** Here is the thing I want you to exit */
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void {
    let ppi: FlightDeckBehavior_FlightDeckInfo | null = null
    if (exitDoor !== ExitDoorType.DOOR_NONE_NEEDED) {
      for (const it of this.m_spaces) {
        if (it.m_objectInSpace === INVALID_ID) {
          ppi = it
          break
        }
      }
    }

    // Electronic Arts' code asks this only with a door, and without one reads through NULL below. This is the reference's repair.
    if (!ppi) return

    ppi.m_objectInSpace = newObj!.getID()

    /// @todo srj -- this is evil. fix.
    const ju = newObj!.findUpdateModule(jetKey.key()) as JetAIUpdate | null
    const parkingOffset = ju ? ju.friend_getParkingOffset() : 0

    const ppinfo = new ParkingPlaceBehaviorInterface_PPInfo()

    if (!this.reserveSpace(newObj!.getID(), parkingOffset, ppinfo)) {
      ppinfo.parkingSpace.set(this.getObject()!.getPosition()!)
      ppinfo.parkingOrientation = this.getObject()!.getOrientation()
    }

    const pCreationLocations = this.getCreationLocations(newObj!.getID())
    if (!pCreationLocations) return

    newObj!.setPosition(pCreationLocations[0]!)
    newObj!.setOrientation(this.m_runways[ppi.m_runway]!.m_startOrient)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(newObj)

    const ai = newObj!.getAIUpdateInterface()
    if (ai) {
      // Doesn't matter what we push in now, the JetOrHeliTaxiState::onEnter() will nuke it
      // and calculate the taxi points to move through.
      const exitPath = [ppi.m_prep.clone()]
      ai.aiFollowExitProductionPath(exitPath, this.getObject(), CMD_FROM_AI)
    }
  }

  /** Aircraft carrier doesn't use the door reservation system. */
  unreserveDoorForExit(_exitDoor: ExitDoorType): void {}

  override aiDoCommand(parms: AICommandParms | null): void {
    // Inspect the command and reset everything when necessary.
    if (parms!.m_cmdSource !== CMD_FROM_AI) {
      // Now the only time we care about anything is if we were ordered to attack something or attack move.
      switch (parms!.m_cmd) {
        case AICMD_GUARD_POSITION:
          this.m_designatedTarget = INVALID_ID
          this.m_designatedPosition.set(parms!.m_pos)
          this.m_designatedCommand = parms!.m_cmd
          this.propagateOrdersToPlanes()
          break
        case AICMD_ATTACK_POSITION:
          this.m_designatedTarget = INVALID_ID
          this.m_designatedPosition.set(parms!.m_pos)
          this.m_designatedCommand = parms!.m_cmd
          this.propagateOrdersToPlanes()
          break
        case AICMD_FORCE_ATTACK_OBJECT:
        case AICMD_ATTACK_OBJECT:
          this.m_designatedTarget = parms!.m_obj ? parms!.m_obj.getID() : INVALID_ID
          this.m_designatedPosition.zero()
          this.m_designatedCommand = parms!.m_cmd
          this.propagateOrdersToPlanes()
          break
        case AICMD_ATTACKMOVE_TO_POSITION:
          this.m_designatedTarget = INVALID_ID
          this.m_designatedPosition.set(parms!.m_pos)
          this.m_designatedCommand = parms!.m_cmd
          this.propagateOrdersToPlanes()
          break
        case AICMD_IDLE:
          this.m_designatedTarget = INVALID_ID
          this.m_designatedPosition.zero()
          this.m_designatedCommand = parms!.m_cmd
          this.propagateOrdersToPlanes()
          break
        default:
          this.m_designatedCommand = AICMD_NO_COMMAND
          break
      }
    }

    // Do NOT extend the base class AI. The carrier is a dumb stump that only propagates orders
    // to it's aircraft.
  }

  propagateOrdersToPlanes(): void {
    // We just ordered the carrier to stop, so order all the planes that are out to return!
    for (const it of this.m_spaces) {
      if (it.m_objectInSpace !== INVALID_ID) {
        const jet = G.TheGameLogic!.findObjectByID(it.m_objectInSpace)
        if (jet && this.isAbleToGiveUpParkingSpace(jet)) this.propagateOrderToSpecificPlane(jet)
      }
    }
  }

  hasTakeoffOrders(): Bool {
    const target = G.TheGameLogic!.findObjectByID(this.m_designatedTarget)
    switch (this.m_designatedCommand) {
      case AICMD_GUARD_POSITION:
        return true

      case AICMD_ATTACK_POSITION:
        return true

      case AICMD_ATTACKMOVE_TO_POSITION:
        return true

      case AICMD_FORCE_ATTACK_OBJECT:
      case AICMD_ATTACK_OBJECT:
        if (target) return true
        this.m_designatedCommand = AICMD_NO_COMMAND
        this.m_designatedTarget = INVALID_ID
        return false

      case AICMD_IDLE:
        return false

      default:
        return false
    }
  }

  propagateOrderToSpecificPlane(jet: Object | null): void {
    if (jet) {
      const ai = jet.getAI()
      if (ai) {
        const target = G.TheGameLogic!.findObjectByID(this.m_designatedTarget)
        switch (this.m_designatedCommand) {
          case AICMD_GUARD_POSITION:
            ai.aiGuardPosition(this.m_designatedPosition, GuardMode.GUARDMODE_NORMAL, CMD_FROM_AI)
            break
          case AICMD_ATTACK_POSITION:
            ai.aiAttackPosition(this.m_designatedPosition, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
            break
          case AICMD_FORCE_ATTACK_OBJECT:
          case AICMD_ATTACK_OBJECT:
            ai.aiForceAttackObject(target, NO_MAX_SHOTS_LIMIT, CMD_FROM_PLAYER)
            break
          case AICMD_ATTACKMOVE_TO_POSITION:
            ai.aiAttackMoveToPosition(this.m_designatedPosition, NO_MAX_SHOTS_LIMIT, CMD_FROM_AI)
            break
          case AICMD_IDLE:
            ai.aiEnter(this.getObject(), CMD_FROM_AI)
            break
        }
      }
    }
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
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // first, build our info, so it won't be overwritten later.
      this.buildInfo(false) // False, because the planes are going to save themselves.  We don't re-create them
    }

    // spaces info count and data
    const spacesCount = ref(this.m_spaces.length & 0xff)
    xfer!.xferUnsignedByte(spacesCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // save all elements
      for (const it of this.m_spaces) {
        // object in this space
        xfer!.xferObjectID(refTo(it, 'm_objectInSpace')) // This is the one thing not regenerated by buildInfo
      }
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      const objectID = ref<ObjectID>(INVALID_ID)

      // read all elements
      for (let i = 0; i < spacesCount.value; ++i) {
        // read object id
        xfer!.xferObjectID(objectID)

        // store in vector if the vector does indeed still have room for this entry
        if (i < this.m_spaces.length) this.m_spaces[i]!.m_objectInSpace = objectID.value
      }
    }

    // runways count and info
    const runwaysCount = ref(this.m_runways.length & 0xff)
    xfer!.xferUnsignedByte(runwaysCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // save all elements
      for (const it of this.m_runways) {
        // save object ID
        xfer!.xferObjectID(refTo(it, 'm_inUseByForTakeoff'))
        xfer!.xferObjectID(refTo(it, 'm_inUseByForLanding'))
      }
    } else if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      // read all elements
      for (let i = 0; i < runwaysCount.value; ++i) {
        const inUseByForTakeoff = ref<ObjectID>(INVALID_ID)
        const inUseByForLanding = ref<ObjectID>(INVALID_ID)

        // read object ID
        xfer!.xferObjectID(inUseByForTakeoff)
        xfer!.xferObjectID(inUseByForLanding)

        // store in vector if the vector does indeed still have room for this entry
        if (i < this.m_runways.length) {
          this.m_runways[i]!.m_inUseByForTakeoff = inUseByForTakeoff.value
          this.m_runways[i]!.m_inUseByForLanding = inUseByForLanding.value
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
        const info = new FlightDeckBehavior_HealingInfo()

        // read object ID
        xfer!.xferObjectID(refTo(info, 'm_gettingHealedID'))
        xfer!.xferUnsignedInt(refTo(info, 'm_healStartFrame'))
        this.m_healing.push(info)
      }
    }

    xfer!.xferUnsignedInt(refTo(this, 'm_nextHealFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_nextCleanupFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_startedProductionFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_nextAllowedProductionFrame'))
    xfer!.xferObjectID(refTo(this, 'm_designatedTarget'))
    // Electronic Arts' code sets no value here, so that saving loses the order. This is the reference's repair.
    const commandType = ref<Int>(this.m_designatedCommand)
    xfer!.xferInt(commandType)
    this.m_designatedCommand = commandType.value as AICommandType
    xfer!.xferCoord3D(this.m_designatedPosition)

    const maxRunways = ref<UnsignedInt>(MAX_RUNWAYS)
    xfer!.xferUnsignedInt(maxRunways) // If we're loading, we'll overwrite it. If we're saving, we save it!

    for (let i = 0; i < MAX_RUNWAYS; i++) {
      if (maxRunways.value <= MAX_RUNWAYS) {
        // Save and load everything.
        xfer!.xferUnsignedInt(refTo(this.m_nextLaunchWaveFrame, i))
        xfer!.xferUnsignedInt(refTo(this.m_rampUpFrame, i))
        xfer!.xferUnsignedInt(refTo(this.m_catapultSystemFrame, i))
        xfer!.xferUnsignedInt(refTo(this.m_lowerRampFrame, i))
        // Electronic Arts' code has m_rampUp[ MAX_RUNWAYS ], a byte behind the array. This is the reference's repair.
        xfer!.xferBool(refTo(this.m_rampUp, i))
      } else {
        // We must be loading... so load filler but don't assign it.
        const dummyInt = ref<UnsignedInt>(0)
        const dummyBool = ref<Bool>(false)
        xfer!.xferUnsignedInt(dummyInt)
        xfer!.xferUnsignedInt(dummyInt)
        xfer!.xferUnsignedInt(dummyInt)
        xfer!.xferUnsignedInt(dummyInt)
        xfer!.xferBool(dummyBool)
      }
    }
  }

  /** Load post process */
  override loadPostProcess(): void {
    const data = this.getFlightDeckBehaviorModuleData()
    this.m_thingTemplate = G.TheThingFactory!.findTemplate(data.m_thingTemplateName)

    // extend base class
    super.loadPostProcess()

    // no, this is bad.. it is NOT SAFE to call setWakeFrame from the xfer system. crap. (srj)
    // make sure we are awake... old save games let us sleep
  }
}
mixin(FlightDeckBehavior, ExitInterface)

export class FlightDeckBehavior_FlightDeckInfo {
  readonly m_prep = new Coord3D()
  m_orientation: Real = 0
  m_runway: Int = 0
  m_objectInSpace: ObjectID = INVALID_ID

  clone(): FlightDeckBehavior_FlightDeckInfo {
    const that = new FlightDeckBehavior_FlightDeckInfo()
    that.m_prep.set(this.m_prep)
    that.m_orientation = this.m_orientation
    that.m_runway = this.m_runway
    that.m_objectInSpace = this.m_objectInSpace
    return that
  }
}

export class FlightDeckBehavior_RunwayInfo {
  readonly m_start = new Coord3D()
  readonly m_startTransform = new Matrix3D()
  readonly m_end = new Coord3D()
  readonly m_landingStart = new Coord3D()
  readonly m_landingEnd = new Coord3D()
  m_taxi: Coord3D[] = []
  m_creation: Coord3D[] = []
  m_startOrient: Real = 0
  m_inUseByForTakeoff: ObjectID = INVALID_ID
  m_inUseByForLanding: ObjectID = INVALID_ID

  clone(): FlightDeckBehavior_RunwayInfo {
    const that = new FlightDeckBehavior_RunwayInfo()
    that.m_start.set(this.m_start)
    that.m_startTransform.set(this.m_startTransform)
    that.m_end.set(this.m_end)
    that.m_landingStart.set(this.m_landingStart)
    that.m_landingEnd.set(this.m_landingEnd)
    that.m_taxi = this.m_taxi.map(pos => pos.clone())
    that.m_creation = this.m_creation.map(pos => pos.clone())
    that.m_startOrient = this.m_startOrient
    that.m_inUseByForTakeoff = this.m_inUseByForTakeoff
    that.m_inUseByForLanding = this.m_inUseByForLanding
    return that
  }
}

export class FlightDeckBehavior_HealingInfo {
  m_gettingHealedID: ObjectID = INVALID_ID
  m_healStartFrame: UnsignedInt = 0
}
