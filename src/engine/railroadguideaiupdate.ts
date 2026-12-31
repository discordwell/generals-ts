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

// Translated to TypeScript and changed: RailroadGuideAIUpdate.cpp and RailroadGuideAIUpdate.h.

import {
  AudioEventRTS, CommandSourceType, Coord3D, Cos, DamageInfo, DamageType, DeathType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValueReal, INI, KindOfType, Matrix3D, ModelConditionFlagType,
  type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PartitionFilter, PhysicsBehavior, PhysicsBehaviorModuleData,
  RailroadBehavior_ConductorState, RailroadBehavior_StationTask, type Ref, Relationship, Sin, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime, WWMath, type Waypoint, WaypointID, type Xfer,
  XferType, MuLaw, NormalizeToRange, ref, refTo, stdAngleDiff, sum2, sum3, RTS,
} from './all.ts'

const fround = Math.fround

const NORMAL_VEL_Z = 0.25
const NORMAL_MASS = 50

const FRAMES_UNPULLED_LONG_ENOUGH_TO_UNHITCH = 2

const { APPLY_BRAKES, WAIT_AT_STATION, ACCELERATE, COAST } = RailroadBehavior_ConductorState

const nk = new StaticNameKey('RailroadBehavior')
const key_DemoTrapUpdate = new StaticNameKey('DemoTrapUpdate')

// The structs that the functions below keep on the stack in the C++. onCollide() with another object comes from the PartitionManager alone, directly or
// through a passenger (PhysicsBehavior.onCollide), and nothing that updatePositionTrackDistance() and FindPosByPathDistance() call moves another train,
// so none of them is entered again while it still needs its own.
const onCollide_dlt = new Coord3D()
const onCollide_newPos = new Coord3D()
const onCollide_delta = new Coord3D()
const onCollide_heft = new Coord3D()
const onCollide_cross = new Coord3D()
const up = new Coord3D(0, 0, 1)
const carPosition = new Coord3D()
const turnPos = new Coord3D()
const trackPosDelta = new Coord3D()
const groundNormal = new Coord3D()
const mtx = new Matrix3D()
const tmp = new Matrix3D()
const thisPointPos = new Coord3D()
const pointDelta = new Coord3D()

const RailroadBehaviorModuleData_dataFieldParse: readonly FieldParse<RailroadBehaviorModuleData>[] = [
  ['PathPrefixName', INI.parseAsciiString, null, 'm_pathPrefixName'],
  ['CrashFXTemplateName', INI.parseAsciiString, null, 'm_CrashFXTemplateName'],
  ['IsLocomotive', INI.parseBool, null, 'm_isLocomotive'],
  ['CarriageTemplateName', INI.parseAsciiStringVectorAppend, null, 'm_carriageTemplateNameData'],
  ['BigMetalBounceSound', INI.parseAudioEventRTS, null, 'm_bigMetalImpactDefaultSound'],
  ['SmallMetalBounceSound', INI.parseAudioEventRTS, null, 'm_smallMetalImpactDefaultSound'],
  ['MeatyBounceSound', INI.parseAudioEventRTS, null, 'm_meatyImpactDefaultSound'],
  ['RunningGarrisonSpeedMax', INI.parseReal, null, 'm_runningGarrisonSpeedMax'],
  ['KillSpeedMin', INI.parseReal, null, 'm_killSpeedMin'],
  ['SpeedMax', INI.parseReal, null, 'm_speedMax'],
  ['Acceleration', INI.parseReal, null, 'm_acceleration'],
  ['Braking', INI.parseReal, null, 'm_braking'],
  ['WaitAtStationTime', INI.parseDurationUnsignedInt, null, 'm_waitAtStationTime'],
  ['RunningSound', INI.parseAudioEventRTS, null, 'm_runningSound'],
  ['ClicketyClackSound', INI.parseAudioEventRTS, null, 'm_clicketyClackSound'],
  ['WhistleSound', INI.parseAudioEventRTS, null, 'm_whistleSound'],
  ['Friction', INI.parseReal, null, 'm_friction'],
  [null, null, null, 0],
]

export class RailroadBehaviorModuleData extends PhysicsBehaviorModuleData {
  m_carriageTemplateNameData: string[] = []
  /** prefix to use for waypoint start and end points we'll look for */
  m_pathPrefixName = ''
  m_CrashFXTemplateName = ''

  m_isLocomotive = false
  m_runningGarrisonSpeedMax = 1
  m_killSpeedMin = 1
  m_speedMax = 4
  m_acceleration = fround(1.01)
  m_braking = fround(0.99)
  m_friction = fround(0.97)
  m_waitAtStationTime = 150
  m_runningSound = new AudioEventRTS()
  m_clicketyClackSound = new AudioEventRTS()
  m_bigMetalImpactDefaultSound = new AudioEventRTS()
  m_smallMetalImpactDefaultSound = new AudioEventRTS()
  m_meatyImpactDefaultSound = new AudioEventRTS()
  m_whistleSound = new AudioEventRTS()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    PhysicsBehaviorModuleData.buildFieldParse(p)
    p.add(RailroadBehaviorModuleData_dataFieldParse)
  }
}

export class TrackPoint {
  m_position: Coord3D = new Coord3D()
  m_distanceFromPrev!: number
  m_distanceFromFirst!: number
  m_handle!: number
  m_isFirstPoint!: boolean
  m_isLastPoint!: boolean
  m_isTunnelOrBridge!: boolean
  m_isStation!: boolean
  m_isDisembark!: boolean
  m_isPingPong!: boolean

  constructor() {
    this.clear()
  }

  clear(): void {
    this.m_position.set_Real_Real_Real(0, 0, 0)
    this.m_distanceFromPrev = 0
    this.m_distanceFromFirst = 0
    this.m_handle = 0xfacade
    this.m_isFirstPoint = false
    this.m_isLastPoint = false
    this.m_isTunnelOrBridge = false
    this.m_isStation = false
    this.m_isDisembark = false
    this.m_isPingPong = false
  }

  /** The copy that `push_back` makes. */
  clone(): TrackPoint {
    const copy = new TrackPoint()
    copy.m_position.set(this.m_position)
    copy.m_distanceFromPrev = this.m_distanceFromPrev
    copy.m_distanceFromFirst = this.m_distanceFromFirst
    copy.m_handle = this.m_handle
    copy.m_isFirstPoint = this.m_isFirstPoint
    copy.m_isLastPoint = this.m_isLastPoint
    copy.m_isTunnelOrBridge = this.m_isTunnelOrBridge
    copy.m_isStation = this.m_isStation
    copy.m_isDisembark = this.m_isDisembark
    copy.m_isPingPong = this.m_isPingPong
    return copy
  }

  getHandle(): number { return this.m_handle }
}

export class TrainTrack {
  m_isLooping!: boolean
  m_isValid!: boolean
  m_length!: number
  m_pointList!: TrackPoint[]
  m_refCount!: number

  constructor() {
    this.clear()
    this.incReference()
  }

  clear(): void {
    this.m_pointList = []
    this.m_isLooping = false
    this.m_isValid = false
    this.m_refCount = 0
    this.m_length = 0
  }

  incReference(): void { this.m_refCount = (this.m_refCount + 1) >>> 0 }
  releaseReference(): boolean { return (this.m_refCount = (this.m_refCount - 1) >>> 0) === 0 }

  // To protect the track from ever going out of sync between cars on the same train...
  // I restrict write access to the first referencer, before a second one is added (the locomotive)
  getWritablePointList(): TrackPoint[] | null { return this.m_refCount === 1 ? this.m_pointList : null }
  getPointList(): readonly TrackPoint[] { return this.m_pointList }
}

export class RailroadBehavior_PullInfo {
  /** 1 = forward, -1 = backward */
  m_direction: number = 0
  speed: number = 0
  trackDistance: number = 0
  towHitchPosition: Coord3D = new Coord3D()
  m_mostRecentSpecialPointHandle: number = 0
  previousWaypoint: number = 0
  currentWaypoint: number = 0

  set(that: RailroadBehavior_PullInfo): this {
    this.m_direction = that.m_direction
    this.speed = that.speed
    this.trackDistance = that.trackDistance
    this.towHitchPosition.set(that.towHitchPosition)
    this.m_mostRecentSpecialPointHandle = that.m_mostRecentSpecialPointHandle
    this.previousWaypoint = that.previousWaypoint
    this.currentWaypoint = that.currentWaypoint
    return this
  }

  xferPullInfo(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)
    xfer.xferReal(refTo(this, 'm_direction'))
    xfer.xferReal(refTo(this, 'speed'))
    xfer.xferReal(refTo(this, 'trackDistance'))
    xfer.xferCoord3D(this.towHitchPosition)
    xfer.xferInt(refTo(this, 'm_mostRecentSpecialPointHandle'))
    xfer.xferUnsignedInt(refTo(this, 'previousWaypoint'))
    xfer.xferUnsignedInt(refTo(this, 'currentWaypoint'))
  }
}

/** The railroad track following carriage and locomotive. */
export class RailroadBehavior extends PhysicsBehavior {
  /** Nobody uses it. */
  m_carriageTemplateNameIterator: number = 0
  m_nextStationTask: RailroadBehavior_StationTask
  /** the ID of the object I am directly pulling */
  m_trailerID: ObjectID
  conductorPullInfo: RailroadBehavior_PullInfo = new RailroadBehavior_PullInfo()
  m_pullInfo: RailroadBehavior_PullInfo = new RailroadBehavior_PullInfo()

  m_whistleSound: AudioEventRTS = new AudioEventRTS()
  m_clicketyClackSound: AudioEventRTS = new AudioEventRTS()
  m_runningSound: AudioEventRTS = new AudioEventRTS()
  /** Nobody uses it. */
  m_runningSoundHandle: number = 0

  m_track: TrainTrack | null

  m_currentPointHandle: number
  m_waitAtStationTimer: number

  /** true once we have made all the cars in the train */
  m_carriagesCreated: boolean
  /** has somebody ever hitched me? Remains true, even after puller dies. */
  m_hasEverBeenHitched: boolean
  /** have I TRIED to load track data, yet? I only try once! */
  m_trackDataLoaded: boolean
  /** I have not entered the real track yet, so leave me alone */
  m_waitingInWings: boolean
  /** I have reached the end of a non looping track */
  m_endOfLine: boolean
  m_isLocomotive: boolean
  /** Am the carriage in front, i.e. do I provide the movement and scheduling AI for m_trailerID, and therefore for his and his and his... */
  m_isLeadCarraige: boolean
  /** updates since I was pulled last */
  m_wantsToBeLeadCarraige: number
  /** If I wait at a station, I should also evacuate everybody when I get there */
  m_disembark: boolean
  /** Am I in a tunnel, so I will not snap to ground height, until the next waypoint */
  m_inTunnel: boolean
  /** This will prevent a loco from departing a station */
  m_held: boolean

  m_conductorState: RailroadBehavior_ConductorState

  m_anchorWaypointID: WaypointID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const modData = this.getRailroadBehaviorModuleData()

    this.m_nextStationTask = RailroadBehavior_StationTask.DO_NOTHING
    this.m_trailerID = ObjectID.INVALID_ID

    this.conductorPullInfo.speed = 0
    this.conductorPullInfo.m_direction = 1
    this.conductorPullInfo.m_mostRecentSpecialPointHandle = 0xfacade
    this.conductorPullInfo.towHitchPosition.set_Real_Real_Real(0, 0, 0)
    this.conductorPullInfo.trackDistance = 0
    this.conductorPullInfo.currentWaypoint = 0xfacade
    this.conductorPullInfo.previousWaypoint = 0xfacade

    this.m_pullInfo.speed = 0
    this.m_pullInfo.m_direction = 1
    this.m_pullInfo.m_mostRecentSpecialPointHandle = 0xfacade
    this.m_pullInfo.towHitchPosition.set_Real_Real_Real(0, 0, 0)
    this.m_pullInfo.trackDistance = 0
    this.m_pullInfo.currentWaypoint = 0xfacade
    this.m_pullInfo.previousWaypoint = 0xfacade

    this.m_runningSound.set(modData.m_runningSound)
    this.m_clicketyClackSound.set(modData.m_clicketyClackSound)
    this.m_whistleSound.set(modData.m_whistleSound)
    this.m_runningSound.setObjectID(this.getObject()!.getID())
    this.m_whistleSound.setObjectID(this.getObject()!.getID())
    this.m_clicketyClackSound.setObjectID(this.getObject()!.getID())

    this.m_track = null

    this.m_currentPointHandle = 0xfacade
    this.m_waitAtStationTimer = 0

    this.m_anchorWaypointID = WaypointID.INVALID_WAYPOINT_ID

    this.m_carriagesCreated = false
    this.m_hasEverBeenHitched = false
    this.m_trackDataLoaded = false
    this.m_waitingInWings = true
    this.m_endOfLine = false
    this.m_isLocomotive = modData.m_isLocomotive
    this.m_isLeadCarraige = this.m_isLocomotive // for now, I am the lead, only if I am the locomotive
    this.m_wantsToBeLeadCarraige = 0
    this.m_disembark = false
    this.m_inTunnel = false
    this.m_held = false

    this.m_conductorState = this.m_isLocomotive ? ACCELERATE : COAST
  }

  override destroy(): void {
    G.TheAudio!.removeAudioEvent(this.m_runningSound.getPlayingHandle()) // no more chugchug when I'm dead

    if (this.m_track !== null) {
      this.m_track.releaseReference()
      this.m_track = null
    }

    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RailroadBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getRailroadBehaviorModuleData(): RailroadBehaviorModuleData { return this.getModuleData() as RailroadBehaviorModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RailroadBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, RailroadBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return PhysicsBehavior.getInterfaceMask() }

  hasEverBeenHitched(): boolean { return this.m_hasEverBeenHitched }

  /**
   * Whether this object hangs on me, by way of others. Not in the C++, for a crash: the last carriage of a saved game looks for one more behind it, finds its own locomotive while the train
   * still stands close together, and the train then pulls itself without end.
   */
  pulls(obj: Object): boolean {
    for (let id = this.m_trailerID; id !== ObjectID.INVALID_ID; ) {
      const trailer = G.TheGameLogic!.findObjectByID(id)
      if (trailer === obj) return true
      const rb = trailer?.findUpdateModule(nk.key()) as RailroadBehavior | null | undefined
      if (!rb) return false
      id = rb.m_trailerID
    }
    return false
  }

  setHeld(held: boolean): void { this.m_held = held }

  /** I return that I am a railroad only if I am at one of the ends, otherwise I refuse to cooperate */
  override isRailroad(): boolean {
    if (!this.m_track) return false // I haven't even started yet!

    if (this.m_waitingInWings) return false
    if (this.m_endOfLine) return false
    if (this.m_isLeadCarraige) return true
    if (this.m_trailerID === ObjectID.INVALID_ID) return true

    return false
  }

  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    const obj = this.getObject()
    if (!obj) return
    if (!other) return
    if (!loc) return
    if (!normal) return

    if (this.m_waitingInWings) return
    if (this.m_endOfLine) return

    for (const m of other.getBehaviorModules()) {
      const collide = m.getCollide()
      if (!collide) continue

      if (collide.isRailroad()) {
        if (this.m_isLocomotive) { // yikes! I just rear ended a stranded train! Oh well...
          other.kill()
        } else if (this.m_isLeadCarraige) { // yikes! I just coasted into some other carriage
          other.kill()
          obj.kill() // and I am dead, too
        }

        return // its a train, folks
      }
    }

    if (other.isKindOf(KindOfType.KINDOF_STRUCTURE)) { // we ignore buildings, except for hostile, nasty ones that can blow us up
      // If it is a civilian building like a tunnel or a train station, let it be
      // but if it is a faction building, kill it!
      if (other.isKindOf(KindOfType.KINDOF_FS_POWER) ||
          other.isKindOf(KindOfType.KINDOF_FS_FACTORY) ||
          other.isKindOf(KindOfType.KINDOF_FS_BASE_DEFENSE) ||
          other.isKindOf(KindOfType.KINDOF_FS_TECHNOLOGY) ||
          other.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) {
        this.playImpactSound(other, other.getPosition()!)
        other.kill()
        return
      }

      const dtu = other.findUpdateModule(key_DemoTrapUpdate.key())
      if (dtu) {
        if (!other.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) obj.kill() // it can only detonate on me if it is ready

        this.playImpactSound(other, other.getPosition()!)
        other.kill()
        return
      }
    }

    const theirPhys = other.getPhysics()
    if (!theirPhys) return

    // maybe we don't want to trample this unit?
    const modData = this.getRailroadBehaviorModuleData()
    if (this.m_conductorState === WAIT_AT_STATION && this.m_pullInfo.speed < modData.m_runningGarrisonSpeedMax) { // they can grab on safely
      const ai = other.getAI()
      if (ai && ai.getEnterTarget() === obj) return // other intends to garrison me.
    }

    if (other.getContainedBy() === this.getObject()) return // I dont mash my own sweet passengers

    const victimIsInfantry = other.isKindOf(KindOfType.KINDOF_INFANTRY)

    const myDir = obj.getUnitDirectionVector2D()!
    const myLoc = obj.getPosition()!
    const theirLoc = other.getPosition()!

    // if we made it this far, it is something we dont want to share space with

    const dlt = onCollide_dlt
    dlt.x = fround(theirLoc.x - myLoc.x)
    dlt.y = fround(theirLoc.y - myLoc.y)
    dlt.z = fround(theirLoc.z - myLoc.z)

    // Alert all the players of recent disaster
    if (!this.m_whistleSound.isCurrentlyPlaying()) this.m_whistleSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_whistleSound))

    const dist = WWMath.Sqrtf(sum3(dlt.x, dlt.x, dlt.y, dlt.y, dlt.z, dlt.z))
    const usRadius = obj.getGeometryInfo().getMajorRadius()
    const themRadius = other.getGeometryInfo().getMajorRadius()
    let overlap = fround(fround(fround(usRadius + themRadius) - dist) + 1) // the plus 1 makes them go just outside of me.
    dlt.normalize()
    if (!victimIsInfantry || RTS.GENERALS) {
      if (!victimIsInfantry) overlap = fround(overlap / 4)

      dlt.scale(overlap)
      const newPos = onCollide_newPos
      newPos.x = fround(theirLoc.x + dlt.x)
      newPos.y = fround(theirLoc.y + dlt.y)
      newPos.z = fround(theirLoc.z + dlt.z)
      other.setPosition(newPos)
    }

    const boarding = this.m_conductorState === WAIT_AT_STATION || (this.m_conductorState === COAST && this.m_pullInfo.speed < modData.m_runningGarrisonSpeedMax)
    if (RTS.GENERALS) {
      other.getAI()?.aiIdle(CommandSourceType.CMD_FROM_AI) // this eliminates yadda by telling them to stop driving into me
      const contain = obj.getContain()
      if (boarding && (contain ? contain.isValidContainerFor(other, false) : victimIsInfantry)) return // let them out, and those trying to board pass through
    } else if (boarding || !this.m_isLocomotive) {
      return // let those trying to board pass through unhindered
    }

    // figure out the relative slope between them and me. theirLoc is where they are now, after the push above.
    const delta = onCollide_delta.set(theirLoc)
    delta.sub(myLoc)
    delta.normalize()
    const dot = sum3(delta.x, myDir.x, delta.y, myDir.y, delta.z, myDir.z)

    if (other.isEffectivelyDead()) { // we just run over debris, instead of shoving it around
      delta.scale(Math.min(fround(0.3), fround(this.m_pullInfo.speed * fround(0.66))))
    } else {
      delta.scale(Math.min(fround(1.4), fround(this.m_pullInfo.speed * fround(0.66)))) // the faster I go, the harder I slam!

      // Absolute death to be hit by a train, no survival
      if (this.m_pullInfo.speed >= modData.m_killSpeedMin) {
        other.kill()
        theirPhys.setPitchRate(GameLogicRandomValueReal(fround(-0.03), fround(0.03)))
        theirPhys.setRollRate(GameLogicRandomValueReal(fround(-0.03), fround(0.03)))
      } else {
        this.playImpactSound(other, loc) // Play a bounce sound

        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_CRUSH
        damageInfo.in.m_deathType = DeathType.DEATH_CRUSHED
        damageInfo.in.m_sourceID = this.getObject()!.getID()
        damageInfo.in.m_amount = fround(this.m_pullInfo.speed * 10) // hurt!
        other.attemptDamage(damageInfo)
      }
    }

    const heft = onCollide_heft.set(theirLoc)
    const lifted = fround(G.TheTerrainLogic!.getGroundHeight(heft.x, heft.y) + 2)
    heft.z = heft.z > lifted ? heft.z : lifted // lift them off the ground
    other.setPosition(heft)

    delta.z = GameLogicRandomValueReal(fround(0.05), fround(this.m_pullInfo.speed / 10)) // for some fake heft
    delta.scale(dot)

    // This is a special check so that it wont hurl infantry clear across the map!
    if (!(victimIsInfantry && theirPhys.getVelocityMagnitude() > 5)) theirPhys.addVelocityTo(delta)

    theirPhys.setAllowToFall(true)
    theirPhys.setAllowBouncing(true)
    theirPhys.setAllowAirborneFriction(true)

    const cross = onCollide_cross
    Coord3D.crossProduct(myDir, up, cross)

    delta.normalize()
    const deviationCOG = sum3(cross.x, delta.x, cross.y, delta.y, cross.z, delta.z)

    if (dot > 0) theirPhys.setYawRate(fround(fround(deviationCOG * fround(-0.06)) * this.m_pullInfo.speed))
  }

  playImpactSound(victim: Object, impactPosition: Coord3D): void {
    const impact = new AudioEventRTS()
    const theirPhys = victim.getPhysics()

    let hasBounceSound = false

    if (theirPhys) {
      const bsound = theirPhys.getBounceSound()
      if (bsound) {
        impact.set(bsound) // copy theirs
        hasBounceSound = true
      }
    }

    if (!hasBounceSound) {
      const modData = this.getRailroadBehaviorModuleData()
      if (victim.isKindOf(KindOfType.KINDOF_INFANTRY)) {
        impact.set(modData.m_meatyImpactDefaultSound)
      } else if (victim.isKindOf(KindOfType.KINDOF_HUGE_VEHICLE) || victim.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        impact.set(modData.m_bigMetalImpactDefaultSound)
      } else if (victim.isKindOf(KindOfType.KINDOF_VEHICLE)) {
        impact.set(modData.m_smallMetalImpactDefaultSound)
      }
    }

    if (impact.getEventName() === '') return

    let vel = NORMAL_VEL_Z // the max
    let mass = NORMAL_MASS // the max

    impact.setPosition(impactPosition)
    if (theirPhys) {
      vel = fround(vel + Math.abs(theirPhys.getVelocity()!.length()))
      mass = fround(mass + Math.abs(theirPhys.getMass()))

      vel = fround(vel / 2)
      mass = fround(mass / 2) // average of him and me
      impact.setPosition(victim.getPosition())
    }

    vel = Math.min(NORMAL_VEL_Z, Math.max(0, vel))
    mass = Math.min(NORMAL_MASS, Math.max(0, mass))

    let volAdjust = NormalizeToRange(MuLaw(vel, NORMAL_VEL_Z, 500), -1, 1, 0.25, 1)
    volAdjust = fround(volAdjust * NormalizeToRange(MuLaw(mass, NORMAL_MASS, 500), -1, 1, 0.25, 1))
    impact.setVolume(volAdjust)

    // This sound really should only be played at the position where the collision occurs.
    // Therefore, set the player index of the sound to be the player index of the victim object.
    impact.setPlayerIndex(victim.getControllingPlayer()!.getPlayerIndex())

    G.TheAudio!.addAudioEvent(impact)
  }

  loadTrackData(): void {
    if (this.m_track !== null) return // lets do this only once!

    // First we scan the map for the nearest waypoint
    const obj = this.getObject()!
    const myPos = obj.getPosition()!
    const delta = new Coord3D()
    let closestDistance = fround(99999.9)

    // m_anchorWaypointID could have been recorded in xfer, which means I loaded my track data in a prior life,
    // so lets just re-init the track based on that point, automagically
    let anchorWaypoint: Waypoint | null = null
    if (this.m_anchorWaypointID === WaypointID.INVALID_WAYPOINT_ID) {
      let anyWaypoint = G.TheTerrainLogic!.getFirstWaypoint()

      while (anyWaypoint) {
        // measure the distance from me to the waypoint
        const location = anyWaypoint.getLocation()!
        delta.x = fround(myPos.x - location.x)
        delta.y = fround(myPos.y - location.y)
        delta.z = fround(myPos.z - location.z)
        if (closestDistance > delta.length()) {
          closestDistance = delta.length()
          anchorWaypoint = anyWaypoint
          this.m_anchorWaypointID = anchorWaypoint.getID() // save for XFER, later
        }

        anyWaypoint = anyWaypoint.getNext()
      }
    } else {
      anchorWaypoint = G.TheTerrainLogic!.getWaypointByID(this.m_anchorWaypointID)
    }

    if (!anchorWaypoint) return

    this.m_track = new TrainTrack() // this constructor inc's the refcount to 1

    // From now until the next carriage is added, this track is writable using getWritablePointList();
    // This method will return null when refcount is 2 or more
    // each carriage must increment the reference when this pointer is passed to it

    const fromToDelta = new Coord3D()
    this.m_track.m_length = 0
    let scanner: Waypoint | null = anchorWaypoint
    let distFromTo = 0

    // Let's start building our own track data from the waypoint data we find
    const track = this.m_track.getWritablePointList()!
    const trackPoint = new TrackPoint() // local workspace

    trackPoint.m_distanceFromPrev = 0
    trackPoint.m_distanceFromFirst = 0
    trackPoint.m_isFirstPoint = true
    trackPoint.m_isLastPoint = false
    trackPoint.m_isTunnelOrBridge = scanner.getName().endsWith('Tunnel')
    trackPoint.m_isStation = scanner.getName().endsWith('Station')
    trackPoint.m_isDisembark = scanner.getName().endsWith('Disembark')
    trackPoint.m_isPingPong = false
    trackPoint.m_position.set(scanner.getLocation()!)
    trackPoint.m_handle = scanner.getID()
    track.push(trackPoint.clone())

    while (scanner) {
      trackPoint.clear()

      if (scanner.getNumLinks()) {
        const anotherWaypoint: Waypoint | null = scanner.getLink(0)

        // if scanner's link is valid, we'll add it to the track. now
        if (anotherWaypoint !== null) {
          // measure the track while we are at it
          const fromPos: Coord3D = scanner.getLocation()!
          const toPos: Coord3D = anotherWaypoint.getLocation()!
          fromToDelta.x = fround(fromPos.x - toPos.x)
          fromToDelta.y = fround(fromPos.y - toPos.y)
          fromToDelta.z = fround(fromPos.z - toPos.z)
          distFromTo = fromToDelta.length()
          this.m_track.m_length = fround(this.m_track.m_length + distFromTo)

          trackPoint.m_distanceFromPrev = distFromTo
          trackPoint.m_distanceFromFirst = this.m_track.m_length
          trackPoint.m_isFirstPoint = false
          trackPoint.m_isLastPoint = anotherWaypoint.getLink(0) === null
          trackPoint.m_isTunnelOrBridge = anotherWaypoint.getName().endsWith('Tunnel')
          trackPoint.m_isStation = anotherWaypoint.getName().endsWith('Station')
          // The C++ takes these two and the handle from the waypoint before.
          trackPoint.m_isPingPong = scanner.getName().endsWith('PingPong')
          trackPoint.m_isDisembark = scanner.getName().endsWith('Disembark')
          trackPoint.m_position.set(anotherWaypoint.getLocation()!)
          trackPoint.m_handle = scanner.getID()
          track.push(trackPoint.clone())
        }

        scanner = anotherWaypoint
      } else break // since we have reached a non-linked waypoint

      if (scanner === anchorWaypoint) {
        this.m_track.m_isLooping = true
        break // it must be a looping track. Cool.
      }
    }
  }

  makeAWallOutOfThisTrain(on: boolean): void {
    if (RTS.GENERALS) return
    if (on) G.TheAI!.pathfinder()!.createAWallFromMyFootprint(this.getObject()) // Temporarily treat this object as an obstacle.
    else G.TheAI!.pathfinder()!.removeWallFromMyFootprint(this.getObject()) // Undo createAWallFromMyFootprint.

    if (this.m_trailerID !== ObjectID.INVALID_ID) {
      const trailer = G.TheGameLogic!.findObjectByID(this.m_trailerID)
      if (trailer) {
        const RGUpdate = trailer.findUpdateModule(nk.key()) as RailroadBehavior | null
        if (RGUpdate) RGUpdate.makeAWallOutOfThisTrain(on) // recursive down the train
      }
    }
  }

  override update(): UpdateSleepTime {
    // load the waypoint data if not loaded
    if (this.m_trackDataLoaded === false && this.m_isLocomotive) {
      this.loadTrackData()

      if (this.m_track) this.createCarriages()

      this.m_trackDataLoaded = true
    }

    if (!this.m_track) return UpdateSleepTime.UPDATE_SLEEP_NONE

    const modData = this.getRailroadBehaviorModuleData()

    const conductor = this.conductorPullInfo
    if (this.m_isLocomotive) {
      if (this.m_conductorState === APPLY_BRAKES) {
        conductor.speed = fround(conductor.speed * modData.m_braking)
        if (Math.abs(conductor.speed) < fround(RTS.GENERALS ? 0.01 : 0.1)) {
          conductor.speed = 0

          this.m_waitAtStationTimer = modData.m_waitAtStationTime | 0
          this.m_conductorState = WAIT_AT_STATION

          this.makeAWallOutOfThisTrain(true)

          if (this.m_disembark) {
            this.disembark()
            this.m_disembark = false
          }
        }
      } else if (this.m_conductorState === WAIT_AT_STATION) {
        this.m_waitAtStationTimer = (this.m_waitAtStationTimer - 1) | 0
        if (this.m_waitAtStationTimer <= 0 && !this.m_held) {
          this.m_conductorState = ACCELERATE
          conductor.speed = fround(fround(0.05) * conductor.m_direction)

          this.m_runningSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_runningSound))

          this.makeAWallOutOfThisTrain(false)
        } else if (this.m_waitAtStationTimer >>> 0 === Math.trunc(modData.m_waitAtStationTime / 4)) {
          this.m_whistleSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_whistleSound))
        }
      } else if (this.m_conductorState === ACCELERATE) {
        conductor.speed = fround(conductor.speed + fround(fround(0.02) * conductor.m_direction)) // push start multiplier
        conductor.speed = fround(conductor.speed * modData.m_acceleration)
        if (conductor.speed > modData.m_speedMax) conductor.speed = modData.m_speedMax
        else if (conductor.speed < -modData.m_speedMax) conductor.speed = -modData.m_speedMax

        if (!this.m_runningSound.isCurrentlyPlaying()) this.m_runningSound.setPlayingHandle(G.TheAudio!.addAudioEvent(this.m_runningSound))
      }
    }

    if (this.m_wantsToBeLeadCarraige > FRAMES_UNPULLED_LONG_ENOUGH_TO_UNHITCH) { // if this flag survived until now, I have lost my puller
      this.m_isLeadCarraige = true
    }

    if (this.m_isLeadCarraige) {
      if (this.m_conductorState === COAST) {
        conductor.speed = fround(conductor.speed * modData.m_friction)
        G.TheAudio!.removeAudioEvent(this.m_runningSound.getPlayingHandle())
      }

      conductor.trackDistance = fround(conductor.trackDistance + conductor.speed)
      // only normalize track position for a looping track, otherwise, let train exit by exceeding tracklength
      while (conductor.trackDistance > this.m_track.m_length && this.m_track.m_isLooping) conductor.trackDistance = fround(conductor.trackDistance - this.m_track.m_length)
      while (conductor.trackDistance < 0 && this.m_track.m_isLooping) conductor.trackDistance = fround(conductor.trackDistance + this.m_track.m_length)

      this.FindPosByPathDistance(conductor.towHitchPosition, conductor.trackDistance, this.m_track.m_length)

      // let the conductor pull "me" while resetting my info, then...
      this.updatePositionTrackDistance(conductor, this.m_pullInfo)

      // get pointer to my trailer
      const trailer = G.TheGameLogic!.findObjectByID(this.m_trailerID)

      if (trailer) {
        // call his pull trailer with my info;
        const RGUpdate = trailer.findUpdateModule(nk.key()) as RailroadBehavior | null
        if (RGUpdate) RGUpdate.getPulled(this.m_pullInfo)
      } else {
        this.m_trailerID = ObjectID.INVALID_ID // so I will forget about my trailer and designate myself as the caboose

        if (this.m_endOfLine) G.TheGameLogic!.destroyObject(this.getObject())
      }
    } else if (this.m_wantsToBeLeadCarraige <= FRAMES_UNPULLED_LONG_ENOUGH_TO_UNHITCH) { // if I am not the lead carriage
      this.m_wantsToBeLeadCarraige++ // like every young carriage, I aspire to be the lead carriage some day
      // unless getPulled() set this false, I will be on the next update! Joy!
    }

    const draw = this.getObject()!.getDrawable()
    if (draw) {
      if (!this.m_track.m_isLooping) draw.setDrawableHidden(this.m_waitingInWings || this.m_endOfLine)

      // turn off smoke effects if we are in a tunnel
      const drawPos = draw.getPosition()!
      if (drawPos.z < fround(G.TheTerrainLogic!.getGroundHeight(drawPos.x, drawPos.y) - 3)) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_OVER_WATER)
      else draw.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_OVER_WATER)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  disembark(): void {
    const contain = this.getObject()!.getContain()
    if (contain) contain.orderAllPassengersToExit(CommandSourceType.CMD_FROM_AI, false)

    const trailer = G.TheGameLogic!.findObjectByID(this.m_trailerID)
    if (trailer) {
      const RGUpdate = trailer.findUpdateModule(nk.key()) as RailroadBehavior | null
      if (RGUpdate) RGUpdate.disembark()
    }
  }

  createCarriages(): void {
    if (!this.m_isLocomotive) return

    const md = this.getRailroadBehaviorModuleData()
    const self = this.getObject()!

    // First we'll see if the map artist put some cars down on the track for us to find
    const maxRadius = fround(self.getGeometryInfo().getMajorRadius() * 2)
    const myHitchLoc = self.getPosition()!.clone()
    const hitchOffset = self.getUnitDirectionVector2D()!.clone()
    hitchOffset.scale(-maxRadius) // negative, since I want the back, not the front
    myHitchLoc.add(hitchOffset)

    const filters = [new PartitionFilterIsValidCarriage(self, md)]

    let xferCarriage: Object | null = null
    let closeCarriage: Object | null
    let firstCarriage: Object | null

    if (this.m_trailerID !== ObjectID.INVALID_ID) xferCarriage = G.TheGameLogic!.findObjectByID(this.m_trailerID)

    if (xferCarriage !== null) closeCarriage = xferCarriage
    else closeCarriage = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(myHitchLoc, maxRadius, DistanceCalculationType.FROM_CENTER_2D, filters)

    const list = md.m_carriageTemplateNameData
    const iter = ref(0)
    if (iter.value !== list.length) {
      const temp = G.TheThingFactory!.findTemplate(list[iter.value]!)

      if (temp) {
        if (closeCarriage) firstCarriage = closeCarriage
        else firstCarriage = G.TheThingFactory!.newObject(temp, self.getTeam()) // or else let's use the default template list provided in the INI

        if (firstCarriage) {
          firstCarriage.setProducer(self)
          this.m_trailerID = firstCarriage.getID()

          const rb = firstCarriage.findUpdateModule(nk.key()) as RailroadBehavior | null
          if (rb) {
            if (closeCarriage) rb.hitchNewCarriagebyProximity(self.getID(), this.m_track!)
            else {
              ++iter.value
              rb.hitchNewCarriagebyTemplate(self.getID(), list, iter, this.m_track!)
            }
          }
        }
      }
    }

    this.m_carriagesCreated = true
  }

  /** `iter` is the place in `list`. */
  hitchNewCarriagebyTemplate(locoID: ObjectID, list: readonly string[], iter: Ref<number>, track: TrainTrack): void {
    if (this.m_isLocomotive) return

    const locomotive = G.TheGameLogic!.findObjectByID(locoID)
    if (!locomotive) return

    this.m_track = track // ALWAYS INCREFERENCE WHENEVER YOU INHERIT THIS POINTER
    this.m_track.incReference()

    this.m_hasEverBeenHitched = true // so no other trains try to hitch me onto them

    // Okay that's me, now for the next guy
    if (iter.value !== list.length) {
      const temp = G.TheThingFactory!.findTemplate(list[iter.value]!)

      if (temp) {
        const newCarriage = G.TheThingFactory!.newObject(temp, locomotive.getTeam())!
        newCarriage.setProducer(locomotive)
        this.m_trailerID = newCarriage.getID()

        const rb = newCarriage.findUpdateModule(nk.key()) as RailroadBehavior | null
        if (rb) {
          ++iter.value
          rb.hitchNewCarriagebyTemplate(locoID, list, iter, this.m_track)
        }
      }
    }
  }

  hitchNewCarriagebyProximity(locoID: ObjectID, track: TrainTrack): void {
    if (this.m_isLocomotive) return

    const locomotive = G.TheGameLogic!.findObjectByID(locoID)
    if (!locomotive) return

    this.m_track = track // ALWAYS INCREFERENCE WHENEVER YOU INHERIT THIS POINTER
    this.m_track.incReference()

    this.m_hasEverBeenHitched = true // so no other trains try to hitch me onto them

    // Okay that's me, now for the next guy
    // First we'll see if the map artist put some cars down on the track for us to find
    const md = this.getRailroadBehaviorModuleData()
    const self = this.getObject()!
    const maxRadius = fround(self.getGeometryInfo().getMajorRadius() * 2)
    const myHitchLoc = self.getPosition()!.clone()
    const hitchOffset = self.getUnitDirectionVector2D()!.clone()
    hitchOffset.scale(-maxRadius) // negative, since I want the back, not the front
    myHitchLoc.add(hitchOffset)

    const filters = [new PartitionFilterIsValidCarriage(self, md)]

    let xferCarriage: Object | null = null
    let closeCarriage: Object | null

    if (this.m_trailerID !== ObjectID.INVALID_ID) xferCarriage = G.TheGameLogic!.findObjectByID(this.m_trailerID)

    if (xferCarriage !== null) closeCarriage = xferCarriage
    else closeCarriage = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(myHitchLoc, maxRadius, DistanceCalculationType.FROM_CENTER_2D, filters)

    if (closeCarriage) {
      closeCarriage.setProducer(self)
      this.m_trailerID = closeCarriage.getID()

      const rb = closeCarriage.findUpdateModule(nk.key()) as RailroadBehavior | null
      if (rb) rb.hitchNewCarriagebyProximity(self.getID(), this.m_track)
    }
  }

  /** Enforce my status as a pullee, not a puller, and update my position, speed etc. */
  getPulled(info: RailroadBehavior_PullInfo): void {
    this.m_wantsToBeLeadCarraige = 0

    if (!this.m_track) return

    // copy my puller to my conductor, so that if I ever get detached
    // (meaning that if this function stops getting called), I will take over as the lead carriage!
    this.conductorPullInfo.set(info)

    info.previousWaypoint = info.currentWaypoint

    this.updatePositionTrackDistance(info, this.m_pullInfo)

    // get pointer to my trailer
    const trailer = G.TheGameLogic!.findObjectByID(this.m_trailerID)

    if (trailer) {
      const RGUpdate = trailer.findUpdateModule(nk.key()) as RailroadBehavior | null
      if (RGUpdate) RGUpdate.getPulled(this.m_pullInfo) // this is MY info, not the one passed to me
    } else {
      this.m_trailerID = ObjectID.INVALID_ID // so I will forget about my trailer and designate myself as the caboose
      if (this.m_endOfLine) G.TheGameLogic!.destroyObject(this.getObject())
    }
  }

  updatePositionTrackDistance(pullerInfo: RailroadBehavior_PullInfo, myInfo: RailroadBehavior_PullInfo): void {
    if (!this.m_track) return

    const obj = this.getObject()

    if (!obj) return

    // If this has been called, I am getting pulled by something, my conductor, or another car

    const hitchRadius = obj.getGeometryInfo().getMajorRadius()
    myInfo.trackDistance = fround(pullerInfo.trackDistance - fround(hitchRadius * 2))
    myInfo.speed = pullerInfo.speed
    myInfo.m_direction = pullerInfo.m_direction

    this.FindPosByPathDistance(myInfo.towHitchPosition, myInfo.trackDistance, this.m_track.m_length)

    this.FindPosByPathDistance(carPosition, myInfo.trackDistance, this.m_track.m_length, true)

    turnPos.set(obj.getPosition()!)

    if (!this.m_inTunnel) turnPos.z = G.TheTerrainLogic!.getGroundHeight(turnPos.x, turnPos.y)

    const dir = obj.getUnitDirectionVector2D()!
    turnPos.x = fround(turnPos.x + fround(dir.x * -hitchRadius))
    turnPos.y = fround(turnPos.y + fround(dir.y * -hitchRadius))
    trackPosDelta.x = fround(carPosition.x - turnPos.x)
    trackPosDelta.y = fround(carPosition.y - turnPos.y)
    trackPosDelta.z = 0
    const dx = fround(pullerInfo.towHitchPosition.x - turnPos.x)
    const dy = fround(pullerInfo.towHitchPosition.y - turnPos.y)
    const desiredAngle = WWMath.Atan2(dy, dx)

    const relAngle = stdAngleDiff(desiredAngle, obj.getTransformMatrix()!.Get_Z_Rotation())

    tmp.Make_Identity()
    tmp.Translate(turnPos.x, turnPos.y, 0)
    tmp.Translate(trackPosDelta.x, trackPosDelta.y, 0)
    tmp.In_Place_Pre_Rotate_Z(relAngle)

    tmp.Translate(-turnPos.x, -turnPos.y, 0)

    mtx.mul(tmp, obj.getTransformMatrix()!)

    // enforce ground elevation
    const enforceElevation = G.TheTerrainLogic!.getGroundHeight(turnPos.x, turnPos.y, groundNormal)

    obj.setTransformMatrix(mtx)

    if (!this.m_inTunnel) obj.setPositionZ(enforceElevation)

    obj.handlePartitionCellMaintenance()
  }

  destroyTheWholeTrainNow(): void {
    G.TheGameLogic!.destroyObject(this.getObject())

    const trailer = G.TheGameLogic!.findObjectByID(this.m_trailerID)
    if (trailer) {
      const RGUpdate = trailer.findUpdateModule(nk.key()) as RailroadBehavior | null
      if (RGUpdate) RGUpdate.destroyTheWholeTrainNow()
    }
  }

  FindPosByPathDistance(pos: Coord3D, dist: number, length: number, setState = false): void {
    if (!this.m_track) return

    this.m_waitingInWings = false

    let actualDistance = dist // wrap to normalize

    if (this.m_track.m_isLooping) {
      while (actualDistance < 0) actualDistance = fround(actualDistance + length)
      while (actualDistance > length) actualDistance = fround(actualDistance - length)
    } else {
      if (dist < 0) {
        this.m_waitingInWings = true
      } else if (dist >= length) {
        this.m_endOfLine = true
      }

      const least = length < dist ? length : dist
      actualDistance = least > 0 ? least : 0 // clamp to normalize
    }

    pos.set_Real_Real_Real(0, 0, 0)

    const pointList = this.m_track.getPointList()

    let pointIter = 0

    while (pointIter !== pointList.length) {
      const thisPoint = pointList[pointIter]!
      ++pointIter

      if (thisPoint.m_distanceFromFirst < actualDistance) { // I am after this point, and
        // The C++ reads behind the end of the list here, the reference does not. The last point never comes this far: it is as far away as the track is long.
        const nextPoint = pointIter !== pointList.length ? pointList[pointIter]! : null

        thisPointPos.set(thisPoint.m_position)

        if (nextPoint && nextPoint.m_distanceFromFirst > actualDistance) {
          // I am between this point and the next
          const handleFound = thisPoint.getHandle()
          const edge = this.m_currentPointHandle !== handleFound
          if (setState) {
            this.m_inTunnel = thisPoint.m_isTunnelOrBridge

            if (this.m_isLocomotive) { // since only locomotives care about such things
              // the locomotive sniffs the track to smell for the next station and tunnel
              if (edge) {
                this.m_currentPointHandle = handleFound
                if (thisPoint.m_isStation) {
                  this.m_conductorState = APPLY_BRAKES
                  this.m_disembark = false
                  G.TheAudio!.removeAudioEvent(this.m_runningSound.getPlayingHandle())
                } else if (thisPoint.m_isDisembark) {
                  this.m_conductorState = APPLY_BRAKES
                  this.m_disembark = true
                  G.TheAudio!.removeAudioEvent(this.m_runningSound.getPlayingHandle())
                } else if (thisPoint.m_isPingPong && this.conductorPullInfo.m_mostRecentSpecialPointHandle !== handleFound) {
                  this.conductorPullInfo.m_mostRecentSpecialPointHandle = handleFound
                  this.m_conductorState = APPLY_BRAKES
                  this.m_disembark = false
                  G.TheAudio!.removeAudioEvent(this.m_runningSound.getPlayingHandle())
                  this.conductorPullInfo.m_direction = -this.conductorPullInfo.m_direction
                }
              }
            }

            if (edge && !this.m_inTunnel) { // play my clickety clack sound, `cause I just rode over a join IN the tracks
              G.TheAudio!.addAudioEvent(this.m_clicketyClackSound)
              this.m_clicketyClackSound.setPosition(this.getObject()!.getPosition())
              this.m_clicketyClackSound.setVolume(fround(this.conductorPullInfo.speed / 10)) // assumed max speed
            }
          }

          const difference = fround(actualDistance - thisPoint.m_distanceFromFirst)

          pointDelta.set(nextPoint.m_position)

          pointDelta.sub(thisPointPos)
          pointDelta.normalize()
          pointDelta.scale(difference)
          thisPointPos.add(pointDelta)

          pos.set(thisPointPos)
          return
        } else pos.set(thisPointPos)
      }
    }
  }

  /** The C++ goes past PhysicsBehavior to UpdateModule. */
  override crc(xfer: Xfer | null): void {
    UpdateModule.prototype.crc.call(this, xfer)
  }

  /**
   * Version 2: Added... like, everything. 3: m_held script driven flag for hanging out.
   * m_track and m_trackDataLoaded are indeed NOT xferred, since these are inited afresh within the update module.
   */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = RTS.GENERALS ? 2 : 3
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    if (version.value >= 2) {
      super.xfer(xfer)

      xfer!.xferUser_Ref(refTo(this, 'm_nextStationTask'), XferType.Enum)
      xfer!.xferObjectID(refTo(this, 'm_trailerID'))
      xfer!.xferInt(refTo(this, 'm_currentPointHandle'))
      xfer!.xferInt(refTo(this, 'm_waitAtStationTimer'))
      xfer!.xferBool(refTo(this, 'm_carriagesCreated'))
      xfer!.xferBool(refTo(this, 'm_hasEverBeenHitched'))
      xfer!.xferBool(refTo(this, 'm_waitingInWings'))
      xfer!.xferBool(refTo(this, 'm_endOfLine'))
      xfer!.xferBool(refTo(this, 'm_isLocomotive'))
      xfer!.xferBool(refTo(this, 'm_isLeadCarraige'))
      xfer!.xferInt(refTo(this, 'm_wantsToBeLeadCarraige'))
      xfer!.xferBool(refTo(this, 'm_disembark'))
      xfer!.xferBool(refTo(this, 'm_inTunnel'))
      xfer!.xferUser_Ref(refTo(this, 'm_conductorState'), XferType.Enum)
      xfer!.xferUser_Ref(refTo(this, 'm_anchorWaypointID'), XferType.Enum)

      this.m_pullInfo.xferPullInfo(xfer!)
      this.conductorPullInfo.xferPullInfo(xfer!)
    }

    if (version.value >= 3) xfer!.xferBool(refTo(this, 'm_held'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    this.m_trackDataLoaded = false

    const modData = this.getRailroadBehaviorModuleData()
    this.m_runningSound.set(modData.m_runningSound)
    this.m_clicketyClackSound.set(modData.m_clicketyClackSound)
    this.m_whistleSound.set(modData.m_whistleSound)

    this.m_runningSound.setObjectID(this.getObject()!.getID())
    this.m_whistleSound.setObjectID(this.getObject()!.getID())
    this.m_clicketyClackSound.setObjectID(this.getObject()!.getID())
  }
}

class PartitionFilterIsValidCarriage extends PartitionFilter {
  m_obj: Object | null
  m_data: RailroadBehaviorModuleData | null

  constructor(obj: Object | null, data: RailroadBehaviorModuleData | null) {
    super()
    this.m_obj = obj
    this.m_data = data
  }

  override allow(objOther: Object | null): boolean {
    // must exist!
    if (this.m_obj === null || objOther === null) return false

    // must not be me!
    if (this.m_obj === objOther) return false

    // must have railroady goodness
    const rb = objOther.findUpdateModule(nk.key()) as RailroadBehavior | null
    if (!rb) return false

    if (rb.hasEverBeenHitched()) return false // two of us can't pull you

    if (rb.pulls(this.m_obj)) return false

    // must be our ally (well, maybe)
    if (this.m_obj.getRelationship(objOther) !== Relationship.ALLIES) return false

    // guess it's carriage-worthy!
    return true
  }
}

/** Nobody calls it. */
export function alignToTerrain(angle: number, pos: Coord3D, normal: Coord3D, mtx: Matrix3D): void {
  const x = new Coord3D()
  const y = new Coord3D()
  const z = normal.clone()

  x.x = Cos(angle)
  x.y = Sin(angle)
  x.z = 0
  if (z.z !== 0) {
    x.z = fround(-sum2(x.x, z.x, x.y, z.y) / z.z)
    x.normalize()
  }

  // now computing the y vector is trivial.
  Coord3D.crossProduct(z, x, y)
  y.normalize()

  mtx.Set(
    x.x, y.x, z.x, pos.x,
    x.y, y.y, z.y, pos.y,
    x.z, y.z, z.z, pos.z,
  )
}
