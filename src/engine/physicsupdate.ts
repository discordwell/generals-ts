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

// Translated to TypeScript and changed: PhysicsUpdate.cpp and PhysicsUpdate.h. Left out: angleBetweenVectors and calcDistSqr, which nobody calls.

import {
  type AudioEventRTS, CollideModuleInterface, Coord3D, CrushEnum, CrushSquishTestType, DamageInfo, DamageType, DeathType, DISABLEDMASK_ALL, DisabledMaskType, DisabledType, type DynamicAudioEventRTS, type FieldParse,
  HUGE_DAMAGE_AMOUNT, INI, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSetType, LocomotorSurfaceType, Matrix3D, ModelConditionFlagType, Module, ModuleData, ModuleInterfaceType, MultiIniFieldParse, NameKeyType,
  Object, ObjectID, ObjectStatusTypes, PathfindLayerEnum, PhysicsBehavior_PhysicsFlagsType, PhysicsTurningType, PI, ProjectileUpdateInterface, type Ref, SECONDS_PER_LOGICFRAME_REAL, Sin, SleepyUpdatePhase, Sqrt,
  StaticNameKey, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, WWMath, WeaponTemplate, Xfer, XferType, GameLogicRandomValue, isNetworkGame, ref, refTo, sqr, sum2, sum3, RTS, Pro, FXList, wantsToGetIn,
} from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround

const DEFAULT_MASS = 1

const DEFAULT_SHOCK_YAW = fround(0.05)
const DEFAULT_SHOCK_PITCH = fround(0.025)
const DEFAULT_SHOCK_ROLL = fround(0.025)

const DEFAULT_FORWARD_FRICTION = fround(0.15)
const DEFAULT_LATERAL_FRICTION = fround(0.15)
const DEFAULT_Z_FRICTION = fround(0.8)
const DEFAULT_AERO_FRICTION = 0

// Air friction used to be completely separate and unclamped, so this constant must be split.
// The fact it defaults to 0 shows it.
const MIN_AERO_FRICTION = 0
const MIN_NON_AERO_FRICTION = fround(0.01)
const MAX_FRICTION = fround(0.99)

const STUN_RELIEF_EPSILON = 0.5

const MOTIVE_FRAMES = Math.trunc(LOGICFRAMES_PER_SECOND / 3)

/** don't bother trying to remember how far we've fallen; instead, back-calc it from our speed & gravity... v = sqrt(2*g*h) */
function heightToSpeed(height: number): number {
  return Sqrt(Math.abs(fround(fround(2 * G.TheWritableGlobalData!.m_gravity) * height)))
}

export class PhysicsBehaviorModuleData extends UpdateModuleData {
  declare m_mass: number
  declare m_shockResistance: number
  declare m_shockMaxYaw: number
  declare m_shockMaxPitch: number
  declare m_shockMaxRoll: number
  declare m_forwardFriction: number
  declare m_lateralFriction: number
  declare m_ZFriction: number
  /** The percent of the wind resistance effect you suffer from */
  declare m_aerodynamicFriction: number
  /** Distance the center of mass is from the center of geometry, to control pitch rate */
  declare m_centerOfMassOffset: number
  /** when airborne==false and vel==0, kill it. */
  declare m_killWhenRestingOnGround: boolean
  declare m_allowBouncing: boolean
  declare m_allowCollideForce: boolean
  declare m_minFallSpeedForDamage: number
  declare m_fallHeightDamageFactor: number
  declare m_pitchRollYawFactor: number
  declare m_vehicleCrashesIntoBuildingWeaponTemplate: WeaponTemplate | null
  declare m_vehicleCrashesIntoNonBuildingWeaponTemplate: WeaponTemplate | null

  constructor() {
    super()
    this.m_mass = DEFAULT_MASS
    this.m_shockResistance = 0
    this.m_shockMaxYaw = DEFAULT_SHOCK_YAW
    this.m_shockMaxPitch = DEFAULT_SHOCK_PITCH
    this.m_shockMaxRoll = DEFAULT_SHOCK_ROLL

    this.m_forwardFriction = DEFAULT_FORWARD_FRICTION
    this.m_lateralFriction = DEFAULT_LATERAL_FRICTION
    this.m_ZFriction = DEFAULT_Z_FRICTION
    this.m_aerodynamicFriction = DEFAULT_AERO_FRICTION
    this.m_centerOfMassOffset = 0
    this.m_allowBouncing = false
    this.m_allowCollideForce = true
    this.m_killWhenRestingOnGround = false
    this.m_minFallSpeedForDamage = heightToSpeed(40)
    this.m_fallHeightDamageFactor = 1
    // thru some bizarre editing mishap, we have been double-apply pitch/roll/yaw rates to objects for, well, a long time, it looks like.
    // I am just multiplying all the results by a factor so that the effect is the same (but with less execution time). (srj)
    this.m_pitchRollYawFactor = 2
    this.m_vehicleCrashesIntoBuildingWeaponTemplate = G.TheWeaponStore!.findWeaponTemplate('VehicleCrashesIntoBuildingWeapon')
    this.m_vehicleCrashesIntoNonBuildingWeaponTemplate = G.TheWeaponStore!.findWeaponTemplate('VehicleCrashesIntoNonBuildingWeapon')
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function parseHeightToSpeed(ini: INI, _instance: unknown, store: Ref<number>, _userData: unknown): void {
  const height = INI.scanReal(ini.getNextToken())
  store.value = heightToSpeed(height)
}

function parseFrictionPerSec(ini: INI, _instance: unknown, store: Ref<number>, _userData: unknown): void {
  const fricPerSec = INI.scanReal(ini.getNextToken())
  const fricPerFrame = fround(fricPerSec * SECONDS_PER_LOGICFRAME_REAL)
  store.value = fricPerFrame
}

const dataFieldParse: readonly FieldParse<PhysicsBehaviorModuleData>[] = [
  ['Mass', INI.parsePositiveNonZeroReal, null, 'm_mass'],

  ['ShockResistance', INI.parsePositiveNonZeroReal, null, 'm_shockResistance'],
  ['ShockMaxYaw', INI.parsePositiveNonZeroReal, null, 'm_shockMaxYaw'],
  ['ShockMaxPitch', INI.parsePositiveNonZeroReal, null, 'm_shockMaxPitch'],
  ['ShockMaxRoll', INI.parsePositiveNonZeroReal, null, 'm_shockMaxRoll'],

  ['ForwardFriction', parseFrictionPerSec, null, 'm_forwardFriction'],
  ['LateralFriction', parseFrictionPerSec, null, 'm_lateralFriction'],
  ['ZFriction', parseFrictionPerSec, null, 'm_ZFriction'],
  ['AerodynamicFriction', parseFrictionPerSec, null, 'm_aerodynamicFriction'],

  ['CenterOfMassOffset', INI.parseReal, null, 'm_centerOfMassOffset'],
  ['AllowBouncing', INI.parseBool, null, 'm_allowBouncing'],
  ['AllowCollideForce', INI.parseBool, null, 'm_allowCollideForce'],
  ['KillWhenRestingOnGround', INI.parseBool, null, 'm_killWhenRestingOnGround'],

  ['MinFallHeightForDamage', parseHeightToSpeed, null, 'm_minFallSpeedForDamage'],
  ['FallHeightDamageFactor', INI.parseReal, null, 'm_fallHeightDamageFactor'],
  ['PitchRollYawFactor', INI.parseReal, null, 'm_pitchRollYawFactor'],

  ['VehicleCrashesIntoBuildingWeaponTemplate', INI.parseWeaponTemplate, null, 'm_vehicleCrashesIntoBuildingWeaponTemplate'],
  ['VehicleCrashesIntoNonBuildingWeaponTemplate', INI.parseWeaponTemplate, null, 'm_vehicleCrashesIntoNonBuildingWeaponTemplate'],

  [null, null, null, 0],
]

const INVALID_VEL_MAG = -1

const {
  STICK_TO_GROUND, ALLOW_BOUNCE, APPLY_FRICTION2D_WHEN_AIRBORNE, UPDATE_EVER_RUN, WAS_AIRBORNE_LAST_FRAME, ALLOW_COLLIDE_FORCE, ALLOW_TO_FALL, HAS_PITCHROLLYAW, IMMUNE_TO_FALLING_DAMAGE,
  IS_IN_FREEFALL, IS_IN_UPDATE, IS_STUNNED,
} = PhysicsBehavior_PhysicsFlagsType

function getPui(obj: Object): ProjectileUpdateInterface | null {
  if (!obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) return null

  for (const u of obj.getBehaviorModules()) {
    const objPui = u.getProjectileUpdateInterface()
    if (objPui !== null) return objPui
  }
  return null
}

function isVerySmall3D(v: Coord3D): boolean {
  const THRESH = fround(0.01)
  return Math.abs(v.x) < THRESH && Math.abs(v.y) < THRESH && Math.abs(v.z) < THRESH
}

function isZero3D(v: Coord3D): boolean {
  return v.x === 0 && v.y === 0 && v.z === 0
}

/** Equality with a wiggle fudge. */
function perpsLogicallyEqual(perpOne: number, perpTwo: number): boolean {
  const PERP_RANGE = fround(0.15)
  return Math.abs(fround(perpOne - perpTwo)) <= PERP_RANGE
}

// The structs that the functions below keep on the stack in the C++. update() is called by GameLogic alone and onCollide() with another object by the PartitionManager alone,
// so none of the functions is entered again while it still needs its own.
const applyForce_modForce = new Coord3D()
const applyShock_resistedForce = new Coord3D()
const applyFrictionalForces_accel = new Coord3D()
const update_bounceForce = new Coord3D()
const update_prevPos = new Coord3D()
const update_mtx = new Matrix3D()
const update_afterBounceMatrix = new Matrix3D()
const setAngles_xfrm = new Matrix3D()
const onCollide_usCenter = new Coord3D()
const onCollide_themCenter = new Coord3D()
const onCollide_delta = new Coord3D()
const onCollide_tmp = new Coord3D()
const onCollide_force = new Coord3D()
const overlap_crushPointOffset = new Coord3D()
const overlap_comparisonCoord = new Coord3D()
const overlap_frontVector = new Coord3D()
const overlap_backVector = new Coord3D()
const overlap_centerVector = new Coord3D()
const overlap_dirVector = new Coord3D()
const overlap_perpVector = new Coord3D()
/** For the vectors that the functions of Matrix3D return. */
const returned = new Vector3()

const PhysicsBehavior_nk = new StaticNameKey('PhysicsBehavior')

/** Simple rigid body physics update module */
export class PhysicsBehavior extends UpdateModule implements CollideModuleInterface {
  /** rate of rotation around up vector */
  m_yawRate: number = 0
  /** rate of rotation around forward vector */
  m_rollRate: number = 0
  /** rate or rotation around side vector */
  m_pitchRate: number = 0
  /** The sound for when this thing bounces, or null */
  m_bounceSound: DynamicAudioEventRTS | null = null
  /** current acceleration */
  m_accel: Coord3D = new Coord3D()
  /** last frame's acceleration */
  m_prevAccel: Coord3D = new Coord3D()
  /** current velocity */
  m_vel: Coord3D = new Coord3D()
  /** The C++ does not set it in the constructor. */
  m_turning: PhysicsTurningType = PhysicsTurningType.TURN_NONE
  m_ignoreCollisionsWith: ObjectID = 0
  m_flags: number = 0
  m_mass: number = 0
  /** object(s) being overlapped, if any */
  m_currentOverlap: ObjectID = 0
  /** last frame's object(s) being overlapped */
  m_previousOverlap: ObjectID = 0
  /** ID of the last object I collided with, can be quite old. */
  m_lastCollidee: ObjectID = 0
  /** frames at which "recent" applyMotiveForce is no longer considered */
  m_motiveForceExpires: number = 0
  /** modifier to ground stiffness */
  m_extraBounciness: number = 0
  /** modifier to friction(s) */
  m_extraFriction: number = 0
  m_pui: ProjectileUpdateInterface | null = null
  /** magnitude of cur vel (recalced when m_vel changes) */
  m_velMag: number = 0
  /** original state of allow bounce. A fault of the C++: nobody ever sets it, so the first ground contact without a rebound takes bouncing away, whatever AllowBouncing says, until somebody allows it again. */
  m_originalAllowBounce: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_accel.zero()
    this.m_prevAccel.set(this.m_accel)
    this.m_vel.zero()
    this.m_velMag = 0
    this.m_yawRate = 0
    this.m_rollRate = 0
    this.m_pitchRate = 0
    this.m_mass = this.getPhysicsBehaviorModuleData().m_mass
    this.m_motiveForceExpires = 0

    this.m_flags = 0
    this.m_extraBounciness = 0
    this.m_extraFriction = 0

    this.m_currentOverlap = ObjectID.INVALID_ID
    this.m_previousOverlap = ObjectID.INVALID_ID
    this.m_lastCollidee = ObjectID.INVALID_ID

    this.m_ignoreCollisionsWith = ObjectID.INVALID_ID

    this.setAllowBouncing(this.getPhysicsBehaviorModuleData().m_allowBouncing)
    this.setAllowCollideForce(this.getPhysicsBehaviorModuleData().m_allowCollideForce)

    this.m_pui = null
    this.m_bounceSound = null

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void {
    if (this.m_bounceSound) {
      this.m_bounceSound.destroy()
      this.m_bounceSound = null
    }
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new PhysicsBehavior(thing, moduleData)
  }

  override getModuleNameKey(): NameKeyType {
    return PhysicsBehavior_nk.key()
  }

  getPhysicsBehaviorModuleData(): PhysicsBehaviorModuleData {
    return this.getModuleData() as PhysicsBehaviorModuleData
  }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PhysicsBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, PhysicsBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number {
    return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_COLLIDE
  }

  override onObjectCreated(): void {
    this.m_pui = getPui(this.getObject()!)
  }

  // BehaviorModule
  override getCollide(): CollideModuleInterface | null { return this }

  // CollideModuleInterface
  wouldLikeToCollideWith(_other: Object | null): boolean { return false }
  isCarBombCrateCollide(): boolean { return false }
  isHijackedVehicleCrateCollide(): boolean { return false }
  isRailroad(): boolean { return false }
  isSalvageCrateCollide(): boolean { return false }
  isSabotageBuildingCrateCollide(): boolean { return false }

  /** Disabled conditions to process -- all */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_ALL }

  /** This is a force clear for when objects are going out of bounds, so the locomotor can push them back into legal space. */
  clearAcceleration(): void { this.m_accel.zero() }

  setMass(mass: number): void { this.m_mass = mass }
  getCenterOfMassOffset(): number { return this.getPhysicsBehaviorModuleData().m_centerOfMassOffset }

  /** get last frame's acceleration */
  getAcceleration(): Coord3D { return this.m_prevAccel }
  /** get current velocity */
  getVelocity(): Coord3D { return this.m_vel }

  /** return object(s) being overlapped */
  getCurrentOverlap(): ObjectID { return this.m_currentOverlap }
  /** return object(s) that were overlapped last frame */
  getPreviousOverlap(): ObjectID { return this.m_previousOverlap }
  /** return object that was last collided with... can be quite old */
  getLastCollidee(): ObjectID { return this.m_lastCollidee }

  /** 0 = not turning, -1 = turn negative, 1 = turn positive. */
  getTurning(): PhysicsTurningType { return this.m_turning }
  setTurning(turning: PhysicsTurningType): void { this.m_turning = turning }

  // stickToGround and allowToFall seem contradictory... here's the deal.
  // if stickToGround is true, you stick to the ground, otherwise your z isn't messed with.
  // HOWEVER, if allowToFall is true, stickToGround is ignored, and z is never messed with.
  // Also, allowToFall is reset to "false" when you hit the ground, so you can set it with (relatively) little fear.
  setAllowToFall(allow: boolean): void { this.setFlag(ALLOW_TO_FALL, allow) }
  setStickToGround(allow: boolean): void { this.setFlag(STICK_TO_GROUND, allow) }
  setAllowBouncing(allow: boolean): void { this.setFlag(ALLOW_BOUNCE, allow) }
  setAllowCollideForce(allow: boolean): void { this.setFlag(ALLOW_COLLIDE_FORCE, allow) }
  setAllowAirborneFriction(allow: boolean): void { this.setFlag(APPLY_FRICTION2D_WHEN_AIRBORNE, allow) }
  setStunned(allow: boolean): void { this.setFlag(IS_STUNNED, allow) }

  getAllowToFall(): boolean { return this.getFlag(ALLOW_TO_FALL) }

  setIsInFreeFall(allow: boolean): void { this.setFlag(IS_IN_FREEFALL, allow) }

  getIsStunned(): boolean { return this.getFlag(IS_STUNNED) }

  setExtraBounciness(b: number): void { this.m_extraBounciness = b }
  setExtraFriction(b: number): void { this.m_extraFriction = b }

  getBounceSound(): AudioEventRTS | null { return this.m_bounceSound ? this.m_bounceSound.m_event : G.TheAudio!.getValidSilentAudioEvent() }

  getAllowCollideForce(): boolean { return this.getFlag(ALLOW_COLLIDE_FORCE) }

  /**
   * Physics runs in its own phase, after AI, but before all others. It's actually quite important that AI (the thing that drives Locomotors) and Physics
   * run in the same order, relative to each other, for a given object. (srj)
   */
  override getUpdatePhase(): SleepyUpdatePhase { return SleepyUpdatePhase.PHASE_PHYSICS }

  setFlag(f: PhysicsBehavior_PhysicsFlagsType, set: boolean): void { if (set) this.m_flags |= f; else this.m_flags &= ~f }
  getFlag(f: PhysicsBehavior_PhysicsFlagsType): boolean { return (this.m_flags & f) !== 0 }

  setIgnoreCollisionsWith(obj: Object | null): void {
    this.m_ignoreCollisionsWith = obj ? obj.getID() : ObjectID.INVALID_ID
  }

  isIgnoringCollisionsWith(id: ObjectID): boolean {
    return id !== ObjectID.INVALID_ID && id === this.m_ignoreCollisionsWith
  }

  getAerodynamicFriction(): number {
    let f = fround(this.getPhysicsBehaviorModuleData().m_aerodynamicFriction + this.m_extraFriction)
    if (f < MIN_AERO_FRICTION) f = MIN_AERO_FRICTION
    if (f > MAX_FRICTION) f = MAX_FRICTION
    return f
  }

  getForwardFriction(): number {
    let f = fround(this.getPhysicsBehaviorModuleData().m_forwardFriction + this.m_extraFriction)
    if (f < MIN_NON_AERO_FRICTION) f = MIN_NON_AERO_FRICTION
    if (f > MAX_FRICTION) f = MAX_FRICTION
    return f
  }

  getLateralFriction(): number {
    let f = fround(this.getPhysicsBehaviorModuleData().m_lateralFriction + this.m_extraFriction)
    if (f < MIN_NON_AERO_FRICTION) f = MIN_NON_AERO_FRICTION
    if (f > MAX_FRICTION) f = MAX_FRICTION
    return f
  }

  /** Apply a force at the object's CG */
  applyForce(force: Coord3D | null): void {
    if (Number.isNaN(force!.x) || Number.isNaN(force!.y) || Number.isNaN(force!.z)) return

    // F = ma  -->  a = F/m  (divide force by mass)
    const mass = this.getMass()
    const modForce = applyForce_modForce.set(force!)
    if (this.isMotive()) {
      const dir = this.getObject()!.getUnitDirectionVector2D()!
      // Only accept the lateral acceleration.
      const lateralDot = fround(fround(force!.x * -dir.y) + fround(force!.y * dir.x))
      modForce.x = fround(lateralDot * -dir.y)
      modForce.y = fround(lateralDot * dir.x)
    }

    const massInv = fround(1 / mass)
    this.m_accel.x = fround(this.m_accel.x + fround(modForce.x * massInv))
    this.m_accel.y = fround(this.m_accel.y + fround(modForce.y * massInv))
    this.m_accel.z = fround(this.m_accel.z + fround(modForce.z * massInv))

    if (this.getFlag(IS_IN_UPDATE)) {
      // we're applying a force from inside our own update (probably for a bounce or friction).
      // just do nothing, since update will calculate the correct sleep behavior at the end.
    } else {
      // when a force is applied by an external module, we must wake up, even if the force is zero.
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
  }

  /** Apply a shockwave force at the object's CG */
  applyShock(force: Coord3D | null): void {
    const resistedForce = applyShock_resistedForce.set(force!)
    resistedForce.scale(fround(1 - Math.min(1, Math.max(0, this.getPhysicsBehaviorModuleData().m_shockResistance))))

    // Apply the processed shock force to the object
    this.applyForce(resistedForce)
  }

  /** Apply a random rotation at the object's CG */
  applyRandomRotation(): void {
    // Ignore any pitch, roll & yaw rotation if behavior is stick to ground
    if (this.getFlag(STICK_TO_GROUND)) return

    // Set bounce to true for a while until the unit is complete bouncing
    this.setAllowBouncing(true)

    let randomModifier: number

    // A fault of the C++: it hands -1.0f and 1.0f to the function for whole numbers, so each of the three is -1, 0 or 1.
    randomModifier = GameLogicRandomValue(-1, 1)
    this.m_yawRate = fround(this.m_yawRate + fround(this.getPhysicsBehaviorModuleData().m_shockMaxYaw * randomModifier))

    randomModifier = GameLogicRandomValue(-1, 1)
    this.m_pitchRate = fround(this.m_pitchRate + fround(this.getPhysicsBehaviorModuleData().m_shockMaxPitch * randomModifier))

    randomModifier = GameLogicRandomValue(-1, 1)
    this.m_rollRate = fround(this.m_rollRate + fround(this.getPhysicsBehaviorModuleData().m_shockMaxRoll * randomModifier))

    if (this.getFlag(IS_IN_UPDATE)) {
      // we're applying a force from inside our own update (probably for a bounce or friction).
      // just do nothing, since update will calculate the correct sleep behavior at the end.
    } else {
      // when a force is applied by an external module, we must wake up, even if the force is zero.
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
  }

  isMotive(): boolean {
    return this.m_motiveForceExpires > G.TheGameLogic!.getFrame()
  }

  /**
   * identical to applyForce, except that no forward friction will be applied to the physics
   * this frame. (lateral and z-friction will still be applied.)
   */
  applyMotiveForce(force: Coord3D | null): void {
    this.m_motiveForceExpires = 0 // make it accept this force unquestioningly :)
    this.applyForce(force)
    this.m_motiveForceExpires = (G.TheGameLogic!.getFrame() + MOTIVE_FRAMES) >>> 0
  }

  /**
   * Reset all values (vel, accel, etc) to starting values. You should ALMOST NEVER use this; it's intended for cases where you need to nuke everything,
   * like when an existing object goes off the map and you want to bring it back on with all-new values, and want to start with a clean slate.
   */
  resetDynamicPhysics(): void {
    this.m_accel.zero()
    this.m_prevAccel.zero()
    this.m_vel.zero()
    this.m_velMag = 0
    this.m_turning = PhysicsTurningType.TURN_NONE
    this.m_yawRate = 0
    this.m_rollRate = 0
    this.m_pitchRate = 0
    this.setFlag(HAS_PITCHROLLYAW, false)
    this.setWakeFrame(this.getObject(), this.calcSleepTime())
  }

  applyGravitationalForces(): void {
    this.m_accel.z = fround(this.m_accel.z + G.TheWritableGlobalData!.m_gravity)
  }

  applyFrictionalForces(): void {
    //Are we a plane that is taxiing on a deck with a height offset?
    const deckTaxiing = this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)
      && this.getObject()!.getAI() !== null
      && this.getObject()!.getAI()!.getCurLocomotorSetType() === LocomotorSetType.LOCOMOTORSET_TAXIING

    if (this.getFlag(APPLY_FRICTION2D_WHEN_AIRBORNE) || !this.getObject()!.isSignificantlyAboveTerrain() || deckTaxiing) {
      this.applyYPRDamping(fround(1 - DEFAULT_LATERAL_FRICTION))

      if (this.m_vel.x !== 0 || this.m_vel.y !== 0) {
        const dir = this.getObject()!.getUnitDirectionVector2D()!
        const mass = this.getMass()

        const lateralDot = fround(fround(this.m_vel.x * -dir.y) + fround(this.m_vel.y * dir.x))
        const lateralVel_x = fround(lateralDot * -dir.y)
        const lateralVel_y = fround(lateralDot * dir.x)

        const lf = fround(mass * this.getLateralFriction())

        const accel = applyFrictionalForces_accel
        accel.x = -fround(lf * lateralVel_x)
        accel.y = -fround(lf * lateralVel_y)
        accel.z = 0

        if (!this.isMotive()) {
          const forwardDot = fround(fround(this.m_vel.x * dir.x) + fround(this.m_vel.y * dir.y))
          const forwardVel_x = fround(forwardDot * dir.x)
          const forwardVel_y = fround(forwardDot * dir.y)
          const ff = fround(mass * this.getForwardFriction())
          accel.x = fround(accel.x + -fround(ff * forwardVel_x))
          accel.y = fround(accel.y + -fround(ff * forwardVel_y))
        }
        this.applyForce(accel)
      }
    } else {
      const aerodynamics = -this.getAerodynamicFriction() // negated!

      // Air resistance is proportional to velocity in the opposite direction
      this.m_accel.x = fround(this.m_accel.x + fround(this.m_vel.x * aerodynamics))
      this.m_accel.y = fround(this.m_accel.y + fround(this.m_vel.y * aerodynamics))
      this.m_accel.z = fround(this.m_accel.z + fround(this.m_vel.z * aerodynamics))

      this.applyYPRDamping(fround(1 + aerodynamics)) // since aero is negated, this results in 1.0-getAerodynamicFriction()
    }
  }

  handleBounce(oldZ: number, newZ: number, groundZ: number, bounceForce: Coord3D | null): boolean {
    if (this.getFlag(ALLOW_BOUNCE) && newZ <= groundZ) {
      const MIN_STIFF = fround(0.01)
      const MAX_STIFF = fround(0.99)
      let stiffness = G.TheWritableGlobalData!.m_groundStiffness
      if (stiffness < MIN_STIFF) stiffness = MIN_STIFF
      if (stiffness > MAX_STIFF) stiffness = MAX_STIFF

      let desiredAccelZ = 0
      const vz = this.getVelocity().z
      if (oldZ > groundZ && vz < 0) {
        desiredAccelZ = fround(Math.abs(vz) * stiffness)
      }

      bounceForce!.x = 0
      bounceForce!.y = 0
      bounceForce!.z = fround(this.getMass() * desiredAccelZ)

      const DAMPING = fround(0.7)
      this.applyYPRDamping(DAMPING)

      if (vz < 0) {
        const zvec = this.getObject()!.getTransformMatrix()!.Get_Z_Vector(returned)
        const rollAngle = zvec.Z > 0 ? 0 : PI
        // don't flip both pitch and roll... we'll "flip" twice.
        const pitchAngle = 0
        const yawAngle = this.getObject()!.getTransformMatrix()!.Get_Z_Rotation()
        this.setAngles(yawAngle, pitchAngle, rollAngle)
      }

      if (RTS.GENERALS) return true

      if (bounceForce!.z > 0) {
        this.testStunnedUnitForDestruction()
        return true
      } else {
        this.setAllowBouncing(this.m_originalAllowBounce)
        return false
      }
    } else {
      bounceForce!.zero()
      return false
    }
  }

  setPitchRate(pitch: number): void {
    this.m_pitchRate = pitch
    this.setFlag(HAS_PITCHROLLYAW, this.m_pitchRate !== 0 || this.m_rollRate !== 0 || this.m_yawRate !== 0)
  }

  setRollRate(roll: number): void {
    this.m_rollRate = roll
    this.setFlag(HAS_PITCHROLLYAW, this.m_pitchRate !== 0 || this.m_rollRate !== 0 || this.m_yawRate !== 0)
  }

  setYawRate(yaw: number): void {
    this.m_yawRate = yaw
    this.setFlag(HAS_PITCHROLLYAW, this.m_pitchRate !== 0 || this.m_rollRate !== 0 || this.m_yawRate !== 0)
  }

  applyYPRDamping(factor: number): void {
    this.m_pitchRate = fround(this.m_pitchRate * factor)
    this.m_rollRate = fround(this.m_rollRate * factor)
    this.m_yawRate = fround(this.m_yawRate * factor)
    this.setFlag(HAS_PITCHROLLYAW, this.m_pitchRate !== 0 || this.m_rollRate !== 0 || this.m_yawRate !== 0)
  }

  setBounceSound(bounceSound: AudioEventRTS | null): void {
    if (bounceSound) {
      if (this.m_bounceSound === null) this.m_bounceSound = new G.DynamicAudioEventRTS!()

      this.m_bounceSound.m_event.set(bounceSound)
    } else {
      if (this.m_bounceSound) {
        this.m_bounceSound.destroy()
        this.m_bounceSound = null
      }
    }
  }

  /** Basic rigid body physics using an Euler integrator. */
  override update(): UpdateSleepTime {
    const obj = this.getObject()!
    const d = this.getPhysicsBehaviorModuleData()
    const airborneAtStart = obj.isAboveTerrain()
    let activeVelZ = 0
    const bounceForce = update_bounceForce
    let gotBounceForce = false

    this.setFlag(IS_IN_UPDATE, true)

    if (!this.getFlag(UPDATE_EVER_RUN)) {
      // set the flag so that we don't get bogus "collisions" on the first frame.
      this.setFlag(WAS_AIRBORNE_LAST_FRAME, airborneAtStart)
    }

    const prevPos = update_prevPos.set(obj.getPosition()!)
    this.m_prevAccel.set(this.m_accel)

    if (!obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
      const mtx = update_mtx.set(obj.getTransformMatrix()!)

      this.applyGravitationalForces()
      this.applyFrictionalForces()

      // integrate acceleration into velocity
      this.m_vel.x = fround(this.m_vel.x + this.m_accel.x)
      this.m_vel.y = fround(this.m_vel.y + this.m_accel.y)
      this.m_vel.z = fround(this.m_vel.z + this.m_accel.z)

      // when vel gets tiny, just clamp to zero
      const THRESH = fround(0.001)
      if (Math.abs(this.m_vel.x) < THRESH) this.m_vel.x = 0
      if (Math.abs(this.m_vel.y) < THRESH) this.m_vel.y = 0
      if (Math.abs(this.m_vel.z) < THRESH) this.m_vel.z = 0

      this.m_velMag = INVALID_VEL_MAG

      const oldPosZ = mtx.Get_Z_Translation()

      // integrate velocity into position
      if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_BRAKING)) {
        // Don't update position if the locomotor is braking.
        if (!obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
          // Things other than projectiles don't cheat in z.  jba.
          mtx.Adjust_Z_Translation(this.m_vel.z)
        }
      } else {
        mtx.Adjust_X_Translation(this.m_vel.x)
        mtx.Adjust_Y_Translation(this.m_vel.y)
        mtx.Adjust_Z_Translation(this.m_vel.z)
      }

      if (Number.isNaN(mtx.Get_X_Translation()) || Number.isNaN(mtx.Get_Y_Translation()) || Number.isNaN(mtx.Get_Z_Translation())) {
        G.TheGameLogic!.destroyObject(obj)
      }

      // Check when to clear the stunned status
      if (this.getIsStunned()) {
        if ((Math.abs(this.m_vel.x) < STUN_RELIEF_EPSILON && Math.abs(this.m_vel.y) < STUN_RELIEF_EPSILON && Math.abs(this.m_vel.z) < STUN_RELIEF_EPSILON)
          || obj.isSignificantlyAboveTerrain() === false) {
          this.setStunned(false)
          this.getObject()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_STUNNED)
        }
      }

      if (this.getFlag(HAS_PITCHROLLYAW)) {
        // You may be tempted to take the angles out of the matrix, change them and rebuild it. You must resist this temptation, because your code will be wrong!
        // The one exception is that it is OK to use Get_Z_Rotation() to get the yaw angle.

        // only update the position if we are not HELD
        // (otherwise, slowdeath sinking into ground won't work)
        const yawRateToUse = fround(this.m_yawRate * d.m_pitchRollYawFactor)
        let pitchRateToUse = fround(this.m_pitchRate * d.m_pitchRollYawFactor)
        const rollRateToUse = fround(this.m_rollRate * d.m_pitchRollYawFactor)

        // With a center of mass listing, pitchRate needs to dampen towards straight down/straight up
        const offset = this.getCenterOfMassOffset()

        // Magnitude sets initial rate, here we care about sign
        if (offset !== 0) {
          const xvec = mtx.Get_X_Vector(returned)
          const xy = Sqrt(fround(sqr(xvec.X) + sqr(xvec.Y)))
          const pitchAngle = WWMath.Atan2(xvec.Z, xy)
          const remainingAngle = offset > 0 ? fround(fround(PI / 2) - pitchAngle) : fround(-fround(PI / 2) + pitchAngle)
          const s = Sin(remainingAngle)
          pitchRateToUse = fround(pitchRateToUse * s)
        }

        // update rotation
        // note, we DON'T want to Pre-rotate (either inplace or not),
        // since we want to add our mods to the existing matrix.
        mtx.Rotate_X(rollRateToUse)
        mtx.Rotate_Y(pitchRateToUse)
        mtx.Rotate_Z(yawRateToUse)
      }

      // do not allow object to pass through the ground
      let groundZ = G.TheTerrainLogic!.getLayerHeight(mtx.Get_X_Translation(), mtx.Get_Y_Translation(), obj.getLayer())
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
        groundZ = fround(groundZ + obj.getCarrierDeckHeight())
      }
      gotBounceForce = this.handleBounce(oldPosZ, mtx.Get_Z_Translation(), groundZ, bounceForce)

      // remember our z-vel prior to doing ground-slam adjustment
      activeVelZ = this.m_vel.z
      if (mtx.Get_Z_Translation() <= groundZ) {
        // Note - when vehicles are going down a slope, they will maintain a small negative
        // z velocity as they go down.  So don't slam it to 0 if they aren't slamming into the ground.
        const dz = fround(groundZ - mtx.Get_Z_Translation()) // Our excess z velocity.
        this.m_vel.z = fround(this.m_vel.z + dz) // Remove the excess z velocity.
        if (this.m_vel.z > 0) this.m_vel.z = 0

        this.m_velMag = INVALID_VEL_MAG

        mtx.Set_Z_Translation(groundZ)

        // this flag is ALWAYS cleared once we hit the ground.
        this.setFlag(ALLOW_TO_FALL, false)

        // When a stunned object hits the ground the first time, change its model state from stunned flailing to just stunned.
        if (this.getFlag(IS_STUNNED)) {
          obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_STUNNED_FLAILING)
          obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_STUNNED)
        }
      } else if (mtx.Get_Z_Translation() > groundZ) {
        if (this.getFlag(IS_IN_FREEFALL)) {
          obj.setDisabled(DisabledType.DISABLED_FREEFALL)
          obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_FREEFALL)
        } else if (this.getFlag(STICK_TO_GROUND) && !this.getFlag(ALLOW_TO_FALL)) {
          mtx.Set_Z_Translation(groundZ)
        }
      }

      if (gotBounceForce && !RTS.GENERALS) {
        // Right the object after the bounce since the pitch and roll may have been affected
        const yawAngle = this.getObject()!.getTransformMatrix()!.Get_Z_Rotation()
        this.setAngles(yawAngle, 0, 0)

        // Set the translation of the after bounce matrix to the one calculated above
        const afterBounceMatrix = update_afterBounceMatrix.set(this.getObject()!.getTransformMatrix()!)
        afterBounceMatrix.Set_Translation(mtx.Get_Translation(returned))

        // Set the result of the after bounce matrix as the object's final matrix
        obj.setTransformMatrix(afterBounceMatrix)
      } else {
        obj.setTransformMatrix(mtx)
      }
    } // if not held

    // reset the acceleration for accumulation next frame
    this.m_accel.zero()

    // clear overlap object, which will be set by PhysicsCollide later
    this.m_previousOverlap = this.m_currentOverlap
    this.m_currentOverlap = ObjectID.INVALID_ID

    if (gotBounceForce && this.getFlag(ALLOW_BOUNCE)) {
      this.applyForce(bounceForce)
    }

    const airborneAtEnd = obj.isAboveTerrain()

    // it's not good enough to check for airborne being different between
    // the start and end of this func... we have to compare since last frame,
    // since (if we're held by a parachute, for instance) we might have been
    // moved by other bits of code!
    if (this.getFlag(WAS_AIRBORNE_LAST_FRAME) && !airborneAtEnd && !this.getFlag(IMMUNE_TO_FALLING_DAMAGE)) {
      this.doBounceSound(prevPos)

      // the normal always points straight down, though we could
      // get the alignWithTerrain() normal if it proves interesting
      const normal = new Coord3D()
      normal.x = normal.y = 0
      normal.z = -1
      obj.onCollide(null, obj.getPosition(), normal)

      // don't bother trying to remember how far we've fallen; instead,
      // we back-calc it from our speed & gravity... v = sqrt(2*g*h).
      // (note that m_minFallSpeedForDamage is always POSITIVE.)
      //
      // also note: since projectiles are immune to falling damage, don't
      // even bother doing this check here.
      const netSpeed = fround(-activeVelZ - d.m_minFallSpeedForDamage)

      if (netSpeed > 0 && this.m_pui === null) {
        // only apply force if it's a pretty steep fall, so that things
        // going down hills don't injure themselves (unless the hill is really steep)
        const MIN_ANGLE_TAN = 3 // roughly 71 degrees
        const TINY_DELTA = fround(0.01)
        if ((Math.abs(this.m_vel.x) <= TINY_DELTA || Math.abs(fround(activeVelZ / this.m_vel.x)) >= MIN_ANGLE_TAN)
          && (Math.abs(this.m_vel.y) <= TINY_DELTA || Math.abs(fround(activeVelZ / this.m_vel.y)) >= MIN_ANGLE_TAN)) {
          const damageAmt = fround(fround(netSpeed * this.getMass()) * d.m_fallHeightDamageFactor)

          const damageInfo = new DamageInfo()
          damageInfo.in.m_damageType = DamageType.DAMAGE_FALLING
          damageInfo.in.m_deathType = DeathType.DEATH_SPLATTED
          damageInfo.in.m_sourceID = obj.getID()
          damageInfo.in.m_amount = damageAmt
          damageInfo.in.m_shockWaveAmount = 0
          obj.attemptDamage(damageInfo)

          // if this killed us, add SPLATTED to get a cool death.
          if (obj.isEffectivelyDead()) {
            obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_SPLATTED)
          }
        }
      }
    }

    if (!airborneAtEnd) {
      // just in case.
      this.setFlag(IS_IN_FREEFALL, false)
      if (obj.isDisabledByType(DisabledType.DISABLED_FREEFALL)) obj.clearDisabled(DisabledType.DISABLED_FREEFALL)
      obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_FREEFALL)
    }

    // If we are effectively dead, we shouldn't recall kill.
    if (d.m_killWhenRestingOnGround && !airborneAtEnd && isVerySmall3D(this.m_vel)) {
      if (!obj.isKindOf(KindOfType.KINDOF_DRONE) || obj.isEffectivelyDead() || obj.isDisabledByType(DisabledType.DISABLED_UNMANNED)) {
        //Must be one of the following cases in order to splat:
        //1) Not a drone
        //2) Dead drone
        //3) Unmanned drone
        obj.kill()
      }
    }

    this.setFlag(UPDATE_EVER_RUN, true)
    this.setFlag(WAS_AIRBORNE_LAST_FRAME, airborneAtEnd)

    this.setFlag(IS_IN_UPDATE, false)
    return this.calcSleepTime()
  }

  calcSleepTime(): UpdateSleepTime {
    if (isZero3D(this.m_vel)
      && isZero3D(this.m_accel)
      && !this.getFlag(HAS_PITCHROLLYAW)
      && !this.isMotive()
      && (this.getObject()!.getLayer() === PathfindLayerEnum.LAYER_GROUND && !this.getObject()!.isAboveTerrain())
      && this.getCurrentOverlap() === ObjectID.INVALID_ID
      && this.getPreviousOverlap() === ObjectID.INVALID_ID
      && this.getFlag(UPDATE_EVER_RUN)) {
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    } else {
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }
  }

  /** return velocity magnitude (speed) */
  getVelocityMagnitude(): number {
    if (this.m_velMag === INVALID_VEL_MAG) {
      this.m_velMag = Sqrt(sum3(this.m_vel.x, this.m_vel.x, this.m_vel.y, this.m_vel.y, this.m_vel.z, this.m_vel.z))
    }
    return this.m_velMag
  }

  /**
   * Return the current velocity magnitude in the forward direction. If velocity is opposite facing vector, the returned value will be negative.
   * A fault of the C++: across the axes of the map the root of the squares is up to 1.41 times too small. The reference repairs it unless
   * PRESERVE_RETAIL_PHYSICS_FORWARD_SPEED_DISCREPANCY is 1.
   */
  getForwardSpeed2D(): number {
    const dir = this.getObject()!.getUnitDirectionVector2D()!

    const vx = fround(this.m_vel.x * dir.x)
    const vy = fround(this.m_vel.y * dir.y)

    const dot = fround(vx + vy)

    const speedSquared = sum2(vx, vx, vy, vy)

    const speed = Sqrt(speedSquared)

    if (dot >= 0) return speed

    return -speed
  }

  /** The same along the object's 3d direction vector, with the same fault. */
  getForwardSpeed3D(): number {
    const dir = this.getObject()!.getTransformMatrix()!.Get_X_Vector(returned)

    const vx = fround(this.m_vel.x * dir.X)
    const vy = fround(this.m_vel.y * dir.Y)
    const vz = fround(this.m_vel.z * dir.Z)

    const dot = fround(fround(vx + vy) + vz)

    const speed = Sqrt(sum3(vx, vx, vy, vy, vz, vz))

    if (dot >= 0) return speed

    return -speed
  }

  isCurrentlyOverlapped(obj: Object | null): boolean {
    return obj !== null && obj.getID() === this.m_currentOverlap
  }

  wasPreviouslyOverlapped(obj: Object | null): boolean {
    return obj !== null && obj.getID() === this.m_previousOverlap
  }

  /** note that, unlike scrubVelocity2D(), this is a signed limit */
  scrubVelocityZ(desiredVelocity: number): void {
    if (Math.abs(desiredVelocity) < fround(0.001)) {
      this.m_vel.z = 0
    } else {
      if ((desiredVelocity < 0 && this.m_vel.z < desiredVelocity) || (desiredVelocity > 0 && this.m_vel.z > desiredVelocity)) {
        this.m_vel.z = desiredVelocity
      }
    }
    this.m_velMag = INVALID_VEL_MAG
  }

  /** This is a force scrub for velocity when ai objects are colliding. */
  scrubVelocity2D(desiredVelocity: number): void {
    if (desiredVelocity < fround(0.001)) {
      this.m_vel.x = 0
      this.m_vel.y = 0
    } else {
      const curVelocity = Sqrt(sum2(this.m_vel.x, this.m_vel.x, this.m_vel.y, this.m_vel.y))
      if (desiredVelocity > curVelocity) {
        return
      }
      desiredVelocity = fround(desiredVelocity / curVelocity)
      this.m_vel.x = fround(this.m_vel.x * desiredVelocity)
      this.m_vel.y = fround(this.m_vel.y * desiredVelocity)
    }
    this.m_velMag = INVALID_VEL_MAG
  }

  addOverlap(obj: Object | null): void {
    if (obj && !this.isCurrentlyOverlapped(obj)) {
      this.m_currentOverlap = obj.getID()
    }
  }

  /** add the velocity of 'this' to 'that'... useful when a unit disgorges another unit and you want to maintain relative velocities */
  transferVelocityTo(that: PhysicsBehavior | null): void {
    // Electronic Arts' code follows the null pointer.
    if (that !== null) {
      that.m_vel.add(this.m_vel)
      that.m_velMag = INVALID_VEL_MAG
    }
  }

  /** A fault of the C++: m_velMag stays what it was, if anybody has asked for it since the last update. The picture asks for what is on the screen, so in a network game each player would have another speed. `hasAsked`: the logic itself has just asked, and so on every machine. */
  addVelocityTo(vel: Coord3D | null, hasAsked = false): void {
    if (vel !== null) this.m_vel.add(vel)
    if (isNetworkGame() && !hasAsked) this.m_velMag = INVALID_VEL_MAG
  }

  setAngles(yaw: number, pitch: number, roll: number): void {
    const pos = this.getObject()!.getPosition()!

    const xfrm = setAngles_xfrm
    xfrm.Make_Identity()
    xfrm.Translate(pos.x, pos.y, pos.z)
    // here we DO want to use in-place-etc, cuz we're not adding to any existing rot/etc
    xfrm.In_Place_Pre_Rotate_X(-roll)
    xfrm.In_Place_Pre_Rotate_Y(pitch)
    xfrm.In_Place_Pre_Rotate_Z(yaw)
    this.getObject()!.setTransformMatrix(xfrm)
  }

  getMass(): number {
    let mass = this.m_mass
    const contain = this.getObject()!.getContain()
    if (contain) mass = fround(mass + contain.getContainedItemsMass())
    return mass
  }

  /** The C++ also works out a speed and a mass here, for a volume that its preprocessor takes away. */
  doBounceSound(_prevPos: Coord3D): void {
    if (!this.m_bounceSound) return

    // get the per-unit sound for the collision which was stuffed in on Object creation.
    const collisionSound = this.m_bounceSound.m_event.clone()
    collisionSound.setObjectID(this.getObject()!.getID())
    G.TheAudio!.addAudioEvent(collisionSound)
  }

  /** A closed fault: a wreck that bounces on mines beside a building harms everybody around it in each frame, and the building comes down. Now it harms what it hits. */
  crashInto(other: Object, weapon: WeaponTemplate | null): void {
    const obj = this.getObject()!
    if (!Pro.repairs) {
      G.TheWeaponStore!.createAndFireTempWeapon(weapon, obj, obj.getPosition())
      return
    }
    if (!weapon) return
    const damage = new DamageInfo()
    damage.in.m_damageType = weapon.getDamageType()
    damage.in.m_deathType = weapon.getDeathType()
    damage.in.m_sourceID = obj.getID()
    damage.in.m_sourcePlayerMask = obj.getControllingPlayer()?.getPlayerMask() ?? 0
    damage.in.m_amount = weapon.m_primaryDamage
    other.attemptDamage(damage)
    FXList.doFXObj(weapon.getFireFX(obj.getVeterancyLevel()), obj)
  }

  /**
   * Resolve the collision between getObject() and other by computing the amount the objects have overlapped, and applying proportional forces to push them apart.
   * Note that this call only applies forces to our object, not to "other". The C++ also works out a mass here, 999999 for what is immobile, and never uses it.
   */
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    if (this.m_pui !== null) {
      // projectiles always get a chance to handle their own collisions, and not go thru here
      if (this.m_pui.projectileHandleCollision(other)) return
    }

    const obj = this.getObject()!

    const objContainedBy = obj.getContainedBy()

    // Note that other == null means "collide with ground"
    if (other === null) {
      // if we are in a container, tell the container we collided with the ground.
      // (handy for parachutes.)
      if (objContainedBy) {
        objContainedBy.onCollide(other, loc, normal)
      }
      return
    }

    // if we are containing this object, ignore collisions with it.
    const otherContainedBy = other.getContainedBy()
    if (otherContainedBy === obj || objContainedBy === other) {
      return
    }

    // if we're both on parachutes, we never collide with each other.
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING) && other.testStatus(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING)) {
      return
    }

    // ignore collisions with our "ignore" thingie, if any (and vice versa)
    const ai = obj.getAIUpdateInterface()
    if (ai !== null && ai.getIgnoredObstacleID() === other.getID()) {
      //Before we return, check for a very special case of an infantry colliding with an unmanned vehicle.
      //If this is the case, it'll become its new pilot!
      if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && other.isDisabledByType(DisabledType.DISABLED_UNMANNED) && (!Pro.repairs || wantsToGetIn(obj))) {
        //This is in fact the case, and we are doing it here because it applies to all infantry in any unmanned vehicle.
        other.clearDisabled(DisabledType.DISABLED_UNMANNED)

        //We need to be able to test whether an object on a team has been captured, so set here that this object
        //was captured.
        other.setCaptured(true)

        other.defect(obj.getTeam(), 0)

        //In order to make things easier for the designers, we are going to transfer the name
        //of the infantry to the vehicle... so the designer can control the vehicle with their scripts.
        G.TheScriptEngine!.transferObjectName(obj.getName(), other)

        G.TheGameLogic!.destroyObject(obj)
      }
      return
    }

    const aiOther = other.getAIUpdateInterface()
    if (aiOther !== null && aiOther.getIgnoredObstacleID() === obj.getID()) {
      return
    }

    if (this.isIgnoringCollisionsWith(other.getID())) {
      return
    }

    const otherImmobile = other.isKindOf(KindOfType.KINDOF_IMMOBILE)

    const otherPhysics = other.getPhysics()
    if (otherPhysics) {
      if (otherPhysics.isIgnoringCollisionsWith(obj.getID())) {
        return
      }
    } else {
      // if the object we have collided with has no physics, it is insubstantial
      // (exception: if it's immobile.)
      if (!otherImmobile) {
        return
      }
    }

    if (this.checkForOverlapCollision(other)) {
      // we should overlap them, rather than bounce them, so punt here.
      // (note that we do this prior to checking for Physics update,
      // because Overlap doesn't require 'other' to have Physics...)
      return
    }

    if (ai) {
      // AI objects move under their own initiative, not by getting bounced.  jba.
      // unless they are dead & colliding with something immobile. (srj)
      // or parachuting and colliding with something immobile. (srj)
      if (!((obj.isEffectivelyDead() || obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING)) && otherImmobile)) {
        const doForce = ai.processCollision(this, other)
        if (!doForce) return
      }
    }

    const usCenter = onCollide_usCenter
    const themCenter = onCollide_themCenter
    obj.getGeometryInfo().getCenterPosition(obj.getPosition()!, usCenter)
    other.getGeometryInfo().getCenterPosition(other.getPosition()!, themCenter)

    const delta = onCollide_delta
    delta.x = fround(themCenter.x - usCenter.x)
    delta.y = fround(themCenter.y - usCenter.y)
    delta.z = fround(themCenter.z - usCenter.z)

    let distSqr: number, usRadius: number, themRadius: number
    if (obj.isAboveTerrain()) {
      // do 3d testing.
      usRadius = obj.getGeometryInfo().getBoundingSphereRadius()
      themRadius = other.getGeometryInfo().getBoundingSphereRadius()
      distSqr = fround(fround(sqr(delta.x) + sqr(delta.y)) + sqr(delta.z))
    } else {
      // do 2d testing.
      usRadius = obj.getGeometryInfo().getBoundingCircleRadius()
      themRadius = other.getGeometryInfo().getBoundingCircleRadius()
      distSqr = fround(sqr(delta.x) + sqr(delta.y))
      delta.z = 0
    }

    if (distSqr > sqr(fround(usRadius + themRadius))) {
      // We don't overlap at all.  How did we get here?
      return
    }

    this.m_lastCollidee = other.getID()

    let dist = Sqrt(distSqr)
    let overlap = fround(fround(usRadius + themRadius) - dist)

    // if objects are coincident, dist is zero, so force would be infinite -- clearly
    // not what we want. so just cap it here for now. (srj)
    if (dist < 1) dist = 1

    if (this.getAllowCollideForce()) {
      let factor: number
      const force = onCollide_force
      if (otherImmobile && !obj.isDestroyed()) {
        if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_PARACHUTING)) {
          // don't let us intersect buildings. cheat. applying a force won't work
          // cuz we are usually braking. jam it.
          let objToBounce = obj
          while (objToBounce.getContainedBy() !== null) objToBounce = objToBounce.getContainedBy()!

          const bounceOutDist = fround(usRadius * fround(0.1))
          const tmp = onCollide_tmp.set(objToBounce.getPosition()!)
          tmp.x = fround(tmp.x - fround(fround(bounceOutDist * delta.x) / dist))
          tmp.y = fround(tmp.y - fround(fround(bounceOutDist * delta.y) / dist))
          objToBounce.setPosition(tmp)

          objToBounce.getPhysics()!.scrubVelocity2D(0)
          return
        }

        // if other is immobile, we must apply enough force to at least stop our motion,
        // and preferably negate it, otherwise we will pass thru the object. so cheat,
        // and act like we're bouncing off the ground.

        const MIN_STIFF = fround(0.01)
        const MAX_STIFF = fround(0.99)
        let stiffness = G.TheWritableGlobalData!.m_structureStiffness
        if (stiffness < MIN_STIFF) stiffness = MIN_STIFF
        if (stiffness > MAX_STIFF) stiffness = MAX_STIFF

        let mag = this.getVelocityMagnitude()
        const MINBOUNCESPEED = fround(1 / fround(LOGICFRAMES_PER_SECOND * 5))
        if (mag < MINBOUNCESPEED) mag = MINBOUNCESPEED
        factor = fround(fround(-mag * this.getMass()) * stiffness)

        // if we are moving down, we may want to blow ourselves into smithereens....
        if (delta.z < 0 && obj.getPosition()!.z >= G.TheWritableGlobalData!.m_defaultStructureRubbleHeight) {
          if (other.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
            // fall into a building. if a vehicle, blow up. then destroy ourself (not die), regardless.
            if (obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
              this.crashInto(other!, this.getPhysicsBehaviorModuleData().m_vehicleCrashesIntoBuildingWeaponTemplate)
            }
            G.TheGameLogic!.destroyObject(obj)
            return
          } else {
            // fall into a nonbuilding -- whatever. if we're a vehicle, quietly do a little damage.
            if (obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
              this.crashInto(other!, this.getPhysicsBehaviorModuleData().m_vehicleCrashesIntoNonBuildingWeaponTemplate)
            }
          }
        }

        // nuke the velocity. why? very simple: we want to ignore the previous vel in favor of
        // this. in theory, we could be clever and calculate the right force to apply to achieve this,
        // but then if we were still colliding next frame, we'd get a sudden 'aceleration' of bounce
        // that would look freakish. so cheat.
        this.m_vel.x = 0
        this.m_vel.y = 0
        this.m_vel.z = 0
        this.m_velMag = INVALID_VEL_MAG
      } else {
        if (overlap > 5) overlap = 5
        factor = -overlap
      }

      force.x = fround(fround(factor * delta.x) / dist)
      force.y = fround(fround(factor * delta.y) / dist)
      force.z = fround(fround(factor * delta.z) / dist) // will be zero for 2d case.

      this.applyForce(force)
    }
  }

  /**
   * Do the collision
   *  Cases:
   *  * The crusheeOther is !OVERLAPPABLE or !CRUSHABLE.                Result: return false
   *  * The crusherMe is !CRUSHER.                                      Result: return false
   *  * crusher is CRUSHER, crushee is CRUSHABLE but allied.            Result: return false
   *  * crusher is CRUSHER, crushee is OVERLAPPABLE but not CRUSHABLE.  Result: return false
   *  * crushee has no PhysicsBehavior.                                 Result: return false
   *  * crusher is CRUSHER, crushee is CRUSHABLE, but is too hard.      Result: return false
   *  * crusher is CRUSHER, crushee is CRUSHABLE, hardness ok.          Result: crush, return true
   *
   * Return true if we want to skip having physics push us apart // LORENZEN
   */
  checkForOverlapCollision(other: Object | null): boolean {
    //This is the most Supreme Truth... that unless I am moving right now, I may not crush anyhing!
    if (isVerySmall3D(this.getVelocity())) return false

    const crusherMe = this.getObject()!
    const crusheeOther = other!

    //Determine if we can crush the other object.
    const selfCrushingOther = crusherMe.canCrushOrSquish(crusheeOther, CrushSquishTestType.TEST_CRUSH_ONLY)
    const selfBeingCrushed = crusheeOther.canCrushOrSquish(crusherMe, CrushSquishTestType.TEST_CRUSH_ONLY)

    if (selfCrushingOther && selfBeingCrushed) {
      //Is it possible to crush and be crushed at the same time?
      return false
    }

    // if we are being crushed, then skip all this and return true;
    // this allows us to NOT react in the normal way and just be passive to the overlap...
    if (selfBeingCrushed) {
      return true
    }

    // grab physics modules if there
    const crusherPhysics = this

    if (!selfCrushingOther) {
      return false
    }

    // ok, add this to our list-of-overlapped-things.
    crusherPhysics.addOverlap(crusheeOther)
    if (!crusherPhysics.wasPreviouslyOverlapped(crusheeOther)) {
      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_CRUSH
      damageInfo.in.m_deathType = DeathType.DEATH_CRUSHED
      damageInfo.in.m_sourceID = crusherMe.getID()
      damageInfo.in.m_amount = 0 // yes, that's right -- we don't want to do damage, just to trigger the minor DamageFX, if any
      crusheeOther.attemptDamage(damageInfo)
    }

    const crusheePos = crusheeOther.getPosition()!
    const crusherPos = crusherMe.getPosition()!

    const crusheeBody = crusheeOther.getBodyModule()!
    const frontCrushed = crusheeBody.getFrontCrushed()
    const backCrushed = crusheeBody.getBackCrushed()
    if (!(frontCrushed && backCrushed)) {
      let crushIt = false

      const dir = crusherMe.getUnitDirectionVector2D()!
      const crusheeDir = crusheeOther.getUnitDirectionVector2D()!
      const crushPointOffsetDistance = fround(crusheeOther.getGeometryInfo().getMajorRadius() / 2)

      const crushPointOffset = overlap_crushPointOffset
      crushPointOffset.x = fround(crusheeDir.x * crushPointOffsetDistance)
      crushPointOffset.y = fround(crusheeDir.y * crushPointOffsetDistance)
      crushPointOffset.z = 0

      const comparisonCoord = overlap_comparisonCoord
      let dx: number, dy: number

      // First decide which crush point has the shortest perp to our direction ray.
      let crushTarget: CrushEnum = CrushEnum.NO_CRUSH
      if (frontCrushed || backCrushed) {
        // Degenerate case; there is only one point to consider.
        if (frontCrushed) crushTarget = CrushEnum.BACK_END_CRUSH
        else crushTarget = CrushEnum.FRONT_END_CRUSH
      } else {
        // Else, there are three points.
        let frontPerpLength: number, backPerpLength: number, centerPerpLength: number
        const frontVector = overlap_frontVector
        const backVector = overlap_backVector
        const centerVector = overlap_centerVector
        {
          comparisonCoord.set(crusheePos)
          comparisonCoord.x = fround(comparisonCoord.x + crushPointOffset.x)
          comparisonCoord.y = fround(comparisonCoord.y + crushPointOffset.y)
          frontVector.set(comparisonCoord)
          frontVector.x = fround(frontVector.x - crusherPos.x)
          frontVector.y = fround(frontVector.y - crusherPos.y) //vector from me to the front crush point
          frontVector.z = 0

          const rayLength = fround(fround(frontVector.x * dir.x) + fround(frontVector.y * dir.y))
          const dirVector = overlap_dirVector
          dirVector.x = fround(rayLength * dir.x)
          dirVector.y = fround(rayLength * dir.y) //vector from me to point of perp along direction ray
          dirVector.z = 0

          const perpVector = overlap_perpVector
          perpVector.x = fround(dirVector.x - frontVector.x)
          perpVector.y = fround(dirVector.y - frontVector.y) //vector from the front point perp to my direction
          perpVector.z = 0

          frontPerpLength = perpVector.length()
        }
        {
          comparisonCoord.set(crusheePos)
          comparisonCoord.x = fround(comparisonCoord.x - crushPointOffset.x)
          comparisonCoord.y = fround(comparisonCoord.y - crushPointOffset.y)
          backVector.set(comparisonCoord)
          backVector.x = fround(backVector.x - crusherPos.x)
          backVector.y = fround(backVector.y - crusherPos.y) //vector from me to the back crush point
          backVector.z = 0

          const rayLength = fround(fround(backVector.x * dir.x) + fround(backVector.y * dir.y))
          const dirVector = overlap_dirVector
          dirVector.x = fround(rayLength * dir.x)
          dirVector.y = fround(rayLength * dir.y) //vector from me to point of perp along direction ray
          dirVector.z = 0

          const perpVector = overlap_perpVector
          perpVector.x = fround(dirVector.x - backVector.x)
          perpVector.y = fround(dirVector.y - backVector.y) //vector from the back point perp to my direction
          perpVector.z = 0

          backPerpLength = perpVector.length()
        }
        {
          comparisonCoord.set(crusheePos)
          centerVector.set(comparisonCoord)
          centerVector.x = fround(centerVector.x - crusherPos.x)
          centerVector.y = fround(centerVector.y - crusherPos.y) //vector from me to the center crush point
          centerVector.z = 0

          const rayLength = fround(fround(centerVector.x * dir.x) + fround(centerVector.y * dir.y))
          const dirVector = overlap_dirVector
          dirVector.x = fround(rayLength * dir.x)
          dirVector.y = fround(rayLength * dir.y) //vector from me to point of perp along direction ray
          dirVector.z = 0

          const perpVector = overlap_perpVector
          perpVector.x = fround(dirVector.x - centerVector.x)
          perpVector.y = fround(dirVector.y - centerVector.y) //vector from the center point perp to my direction
          perpVector.z = 0

          centerPerpLength = perpVector.length()
        }

        // Now find the shortest.  Use the straightline distance to crush point as tie breaker
        if (frontPerpLength <= centerPerpLength && frontPerpLength <= backPerpLength) {
          if (perpsLogicallyEqual(frontPerpLength, centerPerpLength) || perpsLogicallyEqual(frontPerpLength, backPerpLength)) {
            const frontVectorLength = frontVector.length()
            if (perpsLogicallyEqual(frontPerpLength, centerPerpLength)) {
              const centerVectorLength = centerVector.length()
              if (frontVectorLength < centerVectorLength) crushTarget = CrushEnum.FRONT_END_CRUSH
              else crushTarget = CrushEnum.TOTAL_CRUSH
            } else if (perpsLogicallyEqual(frontPerpLength, backPerpLength)) {
              const backVectorLength = backVector.length()
              if (frontVectorLength < backVectorLength) crushTarget = CrushEnum.FRONT_END_CRUSH
              else crushTarget = CrushEnum.BACK_END_CRUSH
            }
          } else {
            crushTarget = CrushEnum.FRONT_END_CRUSH
          }
        } else if (backPerpLength <= centerPerpLength && backPerpLength <= frontPerpLength) {
          if (perpsLogicallyEqual(backPerpLength, centerPerpLength) || perpsLogicallyEqual(backPerpLength, frontPerpLength)) {
            const backVectorLength = backVector.length()
            if (perpsLogicallyEqual(backPerpLength, centerPerpLength)) {
              const centerVectorLength = centerVector.length()
              if (backVectorLength < centerVectorLength) crushTarget = CrushEnum.BACK_END_CRUSH
              else crushTarget = CrushEnum.TOTAL_CRUSH
            } else if (perpsLogicallyEqual(backPerpLength, frontPerpLength)) {
              const frontVectorLength = frontVector.length()
              if (backVectorLength < frontVectorLength) crushTarget = CrushEnum.BACK_END_CRUSH
              else crushTarget = CrushEnum.FRONT_END_CRUSH
            }
          } else {
            crushTarget = CrushEnum.BACK_END_CRUSH
          }
        } else { // centerperp is shortest
          if (perpsLogicallyEqual(centerPerpLength, backPerpLength) || perpsLogicallyEqual(centerPerpLength, frontPerpLength)) {
            const centerVectorLength = centerVector.length()
            if (perpsLogicallyEqual(centerPerpLength, frontPerpLength)) {
              const frontVectorLength = frontVector.length()
              if (centerVectorLength < frontVectorLength) crushTarget = CrushEnum.TOTAL_CRUSH
              else crushTarget = CrushEnum.FRONT_END_CRUSH
            } else if (perpsLogicallyEqual(centerPerpLength, backPerpLength)) {
              const backVectorLength = backVector.length()
              if (centerVectorLength < backVectorLength) crushTarget = CrushEnum.TOTAL_CRUSH
              else crushTarget = CrushEnum.BACK_END_CRUSH
            }
          } else {
            crushTarget = CrushEnum.TOTAL_CRUSH
          }
        }
      }

      const distanceTooFarSquared = fround(2.25 * crushPointOffsetDistance * crushPointOffsetDistance)
      // And just because there is only one crush point left doesn't
      // mean we automatically get it. (1.5x)^2 means if we are outside the crushed
      //front point, we will not auto get the back point (only 3/8 car spread)

      // Then ask ourselves if we have passed the correct crush point (dot < 0).
      if (crushTarget === CrushEnum.TOTAL_CRUSH) {
        // Check the middle crush point
        comparisonCoord.set(crusheePos) //copy so can move to each crush point

        dx = fround(comparisonCoord.x - crusherPos.x)
        dy = fround(comparisonCoord.y - crusherPos.y)

        const dot = fround(fround(dir.x * dx) + fround(dir.y * dy))
        const distanceSquared = fround(fround(dx * dx) + fround(dy * dy))

        if (dot < 0 && distanceSquared < distanceTooFarSquared) {
          // Past target point, but not too far in distance or angle.
          crushIt = true
        }
      } else if (crushTarget === CrushEnum.FRONT_END_CRUSH) {
        // Check the front point.
        comparisonCoord.set(crusheePos)
        comparisonCoord.x = fround(comparisonCoord.x + crushPointOffset.x)
        comparisonCoord.y = fround(comparisonCoord.y + crushPointOffset.y)

        dx = fround(comparisonCoord.x - crusherPos.x)
        dy = fround(comparisonCoord.y - crusherPos.y)

        const dot = fround(fround(dir.x * dx) + fround(dir.y * dy))
        const distanceSquared = fround(fround(dx * dx) + fround(dy * dy))

        if (dot < 0 && distanceSquared < distanceTooFarSquared) {
          // Past target point, but not too far in distance or angle.
          crushIt = true
        }
      } else if (crushTarget === CrushEnum.BACK_END_CRUSH) {
        // Check back point
        comparisonCoord.set(crusheePos)
        comparisonCoord.x = fround(comparisonCoord.x - crushPointOffset.x)
        comparisonCoord.y = fround(comparisonCoord.y - crushPointOffset.y)

        dx = fround(comparisonCoord.x - crusherPos.x)
        dy = fround(comparisonCoord.y - crusherPos.y)

        const dot = fround(fround(dir.x * dx) + fround(dir.y * dy))
        const distanceSquared = fround(fround(dx * dx) + fround(dy * dy))

        if (dot < 0 && distanceSquared < distanceTooFarSquared) {
          // Past target point, but not too far in distance or angle.
          crushIt = true
        }
      }

      if (crushIt) {
        // do a boat load of crush damage, and the onDie will handle cases like crushed car object
        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = DamageType.DAMAGE_CRUSH
        damageInfo.in.m_deathType = DeathType.DEATH_CRUSHED
        damageInfo.in.m_sourceID = crusherMe.getID()
        damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT // make sure they die
        crusheeOther.attemptDamage(damageInfo)
      }
    } // if crushable

    return true
  }

  /** Test whether unit needs to die because of being on illegal cell, upside down, outside legal bounds */
  testStunnedUnitForDestruction(): void {
    // Only do test if unit is stunned
    if (!this.getFlag(IS_STUNNED)) return

    // Grab the object
    const obj = this.getObject()!
    const pos = obj.getPosition()!

    // If a stunned object is upside down when it hits the ground, kill it
    if (obj.getTransformMatrix()!.Get_Z_Vector(returned).Z < 0) {
      obj.kill()
      return
    }

    // Check if unit has exited playable area. If so, kill it
    if (obj.isOffMap()) {
      obj.kill()
      return
    }

    // Check for being in cells that the unit has no locomotor for
    const aiInt = obj.getAI()
    if (!aiInt) return

    // Check for object being stuck on cliffs. If so kill it
    if (G.TheTerrainLogic!.isCliffCell(pos.x, pos.y) && !aiInt.hasLocomotorForSurface(LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF)) {
      obj.kill()
      return
    }

    // Check for object being stuck on water. If so kill it
    if (G.TheTerrainLogic!.isUnderwater(pos.x, pos.y) && !aiInt.hasLocomotorForSurface(LocomotorSurfaceType.LOCOMOTORSURFACE_WATER)) {
      obj.kill()
      return
    }
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
    xfer!.xferReal(refTo(this, 'm_yawRate'))
    xfer!.xferReal(refTo(this, 'm_rollRate'))
    xfer!.xferReal(refTo(this, 'm_pitchRate'))

    // we dont' need to mess with sound stuff
    // m_bounceSound <---- do nothing with this
    xfer!.xferCoord3D(this.m_accel)
    xfer!.xferCoord3D(this.m_prevAccel)
    xfer!.xferCoord3D(this.m_vel)

    // prevPos (now defunct)
    if (version.value < 2) {
      const tmp = new Coord3D()
      tmp.zero()
      xfer!.xferCoord3D(tmp)
    }
    xfer!.xferUser_Ref(refTo(this, 'm_turning'), XferType.Enum as XferType<PhysicsTurningType>)
    xfer!.xferObjectID(refTo(this, 'm_ignoreCollisionsWith'))
    xfer!.xferInt(refTo(this, 'm_flags'))
    xfer!.xferReal(refTo(this, 'm_mass'))
    xfer!.xferObjectID(refTo(this, 'm_currentOverlap'))
    xfer!.xferObjectID(refTo(this, 'm_previousOverlap'))
    xfer!.xferUnsignedInt(refTo(this, 'm_motiveForceExpires'))
    xfer!.xferReal(refTo(this, 'm_extraBounciness'))
    xfer!.xferReal(refTo(this, 'm_extraFriction'))

    // we don't need to save/load this, it is acquired on object creation
    // m_pui  <---- do nothing with this
    xfer!.xferReal(refTo(this, 'm_velMag'))
  }
}
