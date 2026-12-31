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

// Translated to TypeScript and changed: Locomotor.cpp and Locomotor.h. The LocomotorSet of Locomotor.cpp is in locomotorset.ts.
//
// Left out, since nobody calls them: isNearly, the tryToOrientInThisDirection3D that takes a Coord3D, and moveTowardsPositionLegsWander, which has no body in the C++ either.
// The objects at the level of the file are the local variables of the functions that name them, so that a frame makes no garbage.

import {
  ACos, BodyDamageType, clamp, Coord3D, Cos, DisabledType, type FieldParse, G, GameLogicRandomValue, GameLogicRandomValueReal, INI, INILoadType, IS_CONDITION_BETTER, KindOfType,
  LocomotorAppearance, LocomotorBehaviorZ, LocomotorPriority, LocomotorSurfaceType, Locomotor_LocoFlag, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, Matrix3D, ModelConditionFlagType, NAMEKEY,
  NameKeyType, normalizeAngle, type Object, ObjectStatusTypes, Overridable, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PathfindLayerEnum, type PhysicsBehavior, PhysicsTurningType, PI, ref, type Ref, refTo,
  SECONDS_PER_LOGICFRAME_REAL, Sin, Snapshot, sqr, stdAngleDiff, SubsystemInterface, sum2, sum3, TheLocomotorAppearanceNames, TheLocomotorBehaviorZNames, TheLocomotorPriorityNames,
  TheLocomotorSurfaceTypeNames, theTypeTable, Vector3, WWMath, type Xfer, RTS,
} from './all.ts'

const fround = Math.fround

const DONUT_TIME_DELAY_SECONDS = 2.5
const DONUT_DISTANCE = 4 * PATHFIND_CELL_SIZE_F

const MAX_BRAKING_FACTOR = 5

const BIGNUM = 99999

/** TheGameLogic->getFrame()+DONUT_TIME_DELAY_SECONDS*LOGICFRAMES_PER_SECOND */
const donutTime = (): number => fround(fround(G.TheGameLogic!.getFrame()) + fround(DONUT_TIME_DELAY_SECONDS * LOGICFRAMES_PER_SECOND)) >>> 0

function calcSlowDownDist(curSpeed: number, desiredSpeed: number, maxBraking: number): number {
  const delta = fround(curSpeed - desiredSpeed)
  if (delta <= 0) return 0

  const dist = fround(fround(sqr(delta) / Math.abs(maxBraking)) * 0.5)

  // use a little fudge so that things can stop "on a dime" more easily...
  const FUDGE = fround(1.05)
  return fround(dist * FUDGE)
}

const TINY_EPSILON = fround(0.001)
const isNearlyZero = (a: number): boolean => Math.abs(a) < TINY_EPSILON

const tryToRotateVector3D_curDir = new Vector3()
const tryToRotateVector3D_goalDir = new Vector3()
const tryToRotateVector3D_objCrossGoal = new Vector3()
const tryToRotateVector3D_rotMtx = new Matrix3D()

/** return the angle delta (in 3-space) we turned. If maxAngle is negative, it's a percent (0...1) of the dist to rotate 'em */
function tryToRotateVector3D(maxAngle: number, inCurDir: Vector3, inGoalDir: Vector3, actualDir: Vector3): number {
  if (isNearlyZero(maxAngle)) {
    actualDir.set(inCurDir)
    return 0
  }

  const curDir = tryToRotateVector3D_curDir.set(inCurDir)
  curDir.Normalize()

  const goalDir = tryToRotateVector3D_goalDir.set(inGoalDir)
  goalDir.Normalize()

  // dot of two unit vectors is cos of angle between them.
  const cosine = Vector3.Dot_Product(curDir, goalDir)
  // bound it in case of numerical error
  let angleBetween = ACos(clamp(-1, cosine, 1))

  if (maxAngle < 0) {
    maxAngle = fround(-maxAngle * angleBetween)
    if (isNearlyZero(maxAngle)) {
      actualDir.set(inCurDir)
      return 0
    }
  }

  if (Math.abs(angleBetween) <= maxAngle) {
    // close enough
    actualDir.set(goalDir)
  } else {
    // nah, try as much as we can in the right dir.
    // we need to rotate around the axis perpendicular to these two vecs.
    // but: cross of two vectors is the perpendicular axis!
    const objCrossGoal = tryToRotateVector3D_objCrossGoal
    Vector3.Normalized_Cross_Product(curDir, goalDir, objCrossGoal)

    angleBetween = maxAngle
    const rotMtx = tryToRotateVector3D_rotMtx
    rotMtx.Set_Vector3_float(objCrossGoal, angleBetween)
    Matrix3D.Rotate_Vector(rotMtx, curDir, actualDir)
  }

  return angleBetween
}

const tryToOrientInThisDirection3D_xVector = new Vector3()
const tryToOrientInThisDirection3D_actualDir = new Vector3()
const tryToOrientInThisDirection3D_objPos = new Vector3()
const tryToOrientInThisDirection3D_newXform = new Matrix3D()

function tryToOrientInThisDirection3D(obj: Object, maxTurnRate: number, desiredDir: Vector3): number {
  const actualDir = tryToOrientInThisDirection3D_actualDir
  const relAngle = tryToRotateVector3D(maxTurnRate, obj.getTransformMatrix()!.Get_X_Vector(tryToOrientInThisDirection3D_xVector), desiredDir, actualDir)
  if (relAngle !== 0) {
    const objPos = tryToOrientInThisDirection3D_objPos
    objPos.Set(obj.getPosition()!.x, obj.getPosition()!.y, obj.getPosition()!.z)

    const newXform = tryToOrientInThisDirection3D_newXform
    newXform.buildTransformMatrix(objPos, actualDir)

    obj.setTransformMatrix(newXform)
  }
  return relAngle
}

const calcDirectionToApplyThrust_objPos = new Vector3()
const calcDirectionToApplyThrust_goalPos = new Vector3()
const calcDirectionToApplyThrust_vecToGoal = new Vector3()
const calcDirectionToApplyThrust_curVel = new Vector3()

/**
 * our meta-goal here is to calculate the direction we should apply our motive force
 * in order to minimize the angle between (our velocity) and (direction towards goalpos).
 *
 * this is complicated by the fact that we generally have an intrinsic velocity already,
 * that must be accounted for, and by the fact that we can only apply force in our
 * forward-x-direction (with a thrust-angle-range), and (due to limited range) might not
 * be able to apply the force in the optimal direction!
 */
function calcDirectionToApplyThrust(obj: Object, physics: PhysicsBehavior, ingoalPos: Coord3D, maxAccel: number, goalDir: Vector3): void {
  const objPos = calcDirectionToApplyThrust_objPos
  objPos.Set(obj.getPosition()!.x, obj.getPosition()!.y, obj.getPosition()!.z)
  const goalPos = calcDirectionToApplyThrust_goalPos
  goalPos.Set(ingoalPos.x, ingoalPos.y, ingoalPos.z)

  const vecToGoal = calcDirectionToApplyThrust_vecToGoal
  Vector3.Subtract(goalPos, objPos, vecToGoal)
  if (isNearlyZero(vecToGoal.Length2())) {
    // goal pos is essentially same as current pos, so just stay the same & return
    obj.getTransformMatrix()!.Get_X_Vector(goalDir)
    return
  }

  // get our cur vel into a useful Vector3 form
  const curVel = calcDirectionToApplyThrust_curVel
  curVel.Set(physics.getVelocity()!.x, physics.getVelocity()!.y, physics.getVelocity()!.z)

  // add gravity to our vel so that we account for it in our calcs
  curVel.Z = fround(curVel.Z + G.TheWritableGlobalData!.m_gravity)

  let foundSolution = false
  const distToGoalSqr = vecToGoal.Length2()
  const distToGoal = WWMath.Sqrt(distToGoalSqr)
  const curVelMagSqr = curVel.Length2()
  const curVelMag = WWMath.Sqrt(curVelMagSqr)
  const maxAccelSqr = sqr(maxAccel)

  const denom = fround(curVelMagSqr - maxAccelSqr)
  if (!isNearlyZero(denom)) {
    // solve the (greatly simplified) quadratic...
    let t = fround(fround(distToGoal * fround(curVelMag + maxAccel)) / denom)
    const t2 = fround(fround(distToGoal * fround(curVelMag - maxAccel)) / denom)
    if (t >= 0 || t2 >= 0) {
      // choose the smallest positive t.
      if (t < 0 || (t2 >= 0 && t2 < t)) t = t2

      // plug it in.
      if (!isNearlyZero(t)) {
        goalDir.X = fround(fround(vecToGoal.X / t) - curVel.X)
        goalDir.Y = fround(fround(vecToGoal.Y / t) - curVel.Y)
        goalDir.Z = fround(fround(vecToGoal.Z / t) - curVel.Z)
        goalDir.Normalize()
        foundSolution = true
      }
    }
  }
  if (!foundSolution) {
    // Doh... no (useful) solution. revert to dumb.
    goalDir.set(vecToGoal)
    goalDir.Normalize()
  }
}

/**
 * Units check:
 *
 * -- Velocity:      dist/frame
 * -- Acceleration:  dist/(frame*frame)
 * -- Forces:        (mass*dist)/(frame*frame)
 *
 * The defaults of -1 for a damaged one mean "make the same as undamaged if not explicitly specified": see validate().
 */
export class LocomotorTemplate extends Overridable {
  m_name: string = ''
  m_surfaces: number = 0 // flags indicating the kinds of surfaces we can use
  m_maxSpeed: number = 0 // max speed
  m_maxSpeedDamaged: number = -1 // max speed when "damaged"
  m_minSpeed: number = 0 // we should never brake past this
  m_maxTurnRate: number = 0 // max rate at which we can turn, in rads/frame
  m_maxTurnRateDamaged: number = -1 // max turn rate when "damaged"
  m_acceleration: number = 0 // max acceleration
  m_accelerationDamaged: number = -1 // max acceleration when damaged
  m_lift: number = 0 // max lifting acceleration (flying objects only)
  m_liftDamaged: number = -1 // max lift when damaged
  m_braking: number = BIGNUM // max braking (deceleration)
  m_minTurnSpeed: number = BIGNUM // we must be going >= this speed in order to turn
  m_preferredHeight: number = 0 // our preferred height (if flying)
  m_preferredHeightDamping: number = 1 // how aggressively to adjust to preferred height: 1.0 = very much so, 0.1 = gradually, etc
  m_circlingRadius: number = 0 // for flying things, the radius at which they circle their "maintain" destination. (pos = cw, neg = ccw, 0 = smallest possible)
  m_speedLimitZ: number = 999999 // try to avoid going up or down at more than this speed, if possible
  m_extra2DFriction: number = 0 // extra 2dfriction to apply (via Physics)
  m_maxThrustAngle: number = 0 // THRUST locos only: how much we deflect our thrust angle
  m_behaviorZ: LocomotorBehaviorZ = LocomotorBehaviorZ.Z_NO_Z_MOTIVE_FORCE // z-axis behavior
  m_appearance: LocomotorAppearance = LocomotorAppearance.LOCO_OTHER // how we should diddle the Drawable to imitate this motion
  m_movePriority: LocomotorPriority = LocomotorPriority.LOCO_MOVES_MIDDLE // Where we move - front, middle, back.
  m_accelPitchLimit: number = 0 // Maximum amount we will pitch up  under acceleration (including recoil.)
  m_decelPitchLimit: number = 0 // Maximum amount we will pitch down under deceleration (including recoil.)
  m_bounceKick: number = 0 // How much simulating rough terrain "bounces" a wheel up.
  // it's highly unlikely you want zero for the defaults for stiffness and damping... (srj)
  // for stiffness: stiffness of the "springs" in the suspension 0 = no stiffness, 1 = totally stiff (huh huh, he said "stiff")
  // for damping: 0=perfect spring, bounces forever.  1=glued to terrain.
  m_pitchStiffness: number = fround(0.1) // How stiff the springs are forward & back.
  m_rollStiffness: number = fround(0.1) // How stiff the springs are side to side.
  m_pitchDamping: number = fround(0.9) // How good the shock absorbers are.
  m_rollDamping: number = fround(0.9) // How good the shock absorbers are.
  m_pitchByZVelCoef: number = 0 // How much we pitch in response to z-speed.
  m_thrustRoll: number = 0 // Thrust roll around X axis
  m_wobbleRate: number = 0 // how fast thrust things "wobble"
  m_minWobble: number = 0 // how much thrust things "wobble"
  m_maxWobble: number = 0 // how much thrust things "wobble"
  m_forwardVelCoef: number = 0 // How much we pitch in response to speed.
  m_lateralVelCoef: number = 0 // How much we roll in response to speed.
  m_forwardAccelCoef: number = 0 // How much we pitch in response to acceleration.
  m_lateralAccelCoef: number = 0 // How much we roll in response to acceleration.
  m_uniformAxialDamping: number = 1 // For Attenuating the pitch and roll rates
  m_turnPivotOffset: number = 0 // should we pivot around noncenter? (-1.0 = rear, 0.0 = center, 1.0 = front)
  m_airborneTargetingHeight: number = 0x7fffffff // The height transition at witch I should mark myself as a AA target.
  m_closeEnoughDist: number = 1 // How close we have to approach the end of a path before stopping
  m_isCloseEnoughDist3D: boolean = false // And is that calculation 3D, for very rare cases that need to move straight down.
  m_ultraAccurateSlideIntoPlaceFactor: number = 0 // how much we can fudge turning when ultra-accurate
  m_locomotorWorksWhenDead: boolean = false // should locomotor continue working even when object is "dead"?
  m_allowMotiveForceWhileAirborne: boolean = false // can we apply motive when airborne?
  m_apply2DFrictionWhenAirborne: boolean = false // apply "2d friction" even when airborne... useful for realistic-looking movement
  m_downhillOnly: boolean = false // pinewood derby, moves only by gravity pulling downhill
  m_stickToGround: boolean = false // if true, can't leave ground
  m_canMoveBackward: boolean = false // if true, can move backwards.
  m_hasSuspension: boolean = false // If true, calculate 4 wheel independent suspension values.
  m_maximumWheelExtension: number = 0 // Maximum distance wheels can move down.  (negative value)
  m_maximumWheelCompression: number = 0 // Maximum distance wheels can move up.  (positive value)
  m_wheelTurnAngle: number = 0 // How far the front wheels can turn.
  m_wanderWidthFactor: number = 0
  m_wanderLengthFactor: number = 1
  m_wanderAboutPointRadius: number = 0
  m_rudderCorrectionDegree: number = 0
  m_rudderCorrectionRate: number = 0
  m_elevatorCorrectionDegree: number = 0
  m_elevatorCorrectionRate: number = 0

  override destroy(): void {
    super.destroy()
  }

  /** field table for loading the values from an INI */
  getFieldParse(): readonly FieldParse<LocomotorTemplate>[] {
    return TheFieldParse
  }

  friend_setName(n: string): void {
    this.m_name = n
  }

  validate(): void {
    // for 'damaged' stuff that was omitted, set 'em to be the same as 'undamaged'...
    if (this.m_maxSpeedDamaged < 0) this.m_maxSpeedDamaged = this.m_maxSpeed

    if (this.m_maxTurnRateDamaged < 0) this.m_maxTurnRateDamaged = this.m_maxTurnRate

    if (this.m_accelerationDamaged < 0) this.m_accelerationDamaged = this.m_acceleration

    if (this.m_liftDamaged < 0) this.m_liftDamaged = this.m_lift

    if (this.m_appearance === LocomotorAppearance.LOCO_WINGS) {
      if (this.m_minSpeed <= 0) this.m_minSpeed = fround(0.01)
      if (this.m_minTurnSpeed <= 0) this.m_minTurnSpeed = fround(0.01)
    }

    if (this.m_appearance === LocomotorAppearance.LOCO_THRUST) {
      if (this.m_behaviorZ !== LocomotorBehaviorZ.Z_NO_Z_MOTIVE_FORCE || this.m_lift !== 0 || this.m_liftDamaged !== 0) {
        throw new Error('INI_INVALID_DATA: THRUST locos may not use ZAxisBehavior or lift!')
      }
      // if one of these was omitted, it defaults to zero... just quietly heal it here, rather than crashing
      if (this.m_maxSpeed <= 0) this.m_maxSpeed = fround(0.01)
      if (this.m_maxSpeedDamaged <= 0) this.m_maxSpeedDamaged = fround(0.01)
      if (this.m_minSpeed <= 0) this.m_minSpeed = fround(0.01)
    }
  }
}

function parseFrictionPerSec(ini: INI, _instance: unknown, store: Ref<number>, _userData: unknown): void {
  const fricPerSec = INI.scanReal(ini.getNextToken())
  const fricPerFrame = fround(fricPerSec * SECONDS_PER_LOGICFRAME_REAL)
  store.value = fricPerFrame
}

const TheFieldParse: readonly FieldParse<LocomotorTemplate>[] = [
  ['Surfaces', INI.parseBitString32, TheLocomotorSurfaceTypeNames, 'm_surfaces'],
  ['Speed', INI.parseVelocityReal, null, 'm_maxSpeed'],
  ['SpeedDamaged', INI.parseVelocityReal, null, 'm_maxSpeedDamaged'],
  ['TurnRate', INI.parseAngularVelocityReal, null, 'm_maxTurnRate'],
  ['TurnRateDamaged', INI.parseAngularVelocityReal, null, 'm_maxTurnRateDamaged'],
  ['Acceleration', INI.parseAccelerationReal, null, 'm_acceleration'],
  ['AccelerationDamaged', INI.parseAccelerationReal, null, 'm_accelerationDamaged'],
  ['Lift', INI.parseAccelerationReal, null, 'm_lift'],
  ['LiftDamaged', INI.parseAccelerationReal, null, 'm_liftDamaged'],
  ['Braking', INI.parseAccelerationReal, null, 'm_braking'],
  ['MinSpeed', INI.parseVelocityReal, null, 'm_minSpeed'],
  ['MinTurnSpeed', INI.parseVelocityReal, null, 'm_minTurnSpeed'],
  ['PreferredHeight', INI.parseReal, null, 'm_preferredHeight'],
  ['PreferredHeightDamping', INI.parseReal, null, 'm_preferredHeightDamping'],
  ['CirclingRadius', INI.parseReal, null, 'm_circlingRadius'],
  ['Extra2DFriction', parseFrictionPerSec, null, 'm_extra2DFriction'],
  ['SpeedLimitZ', INI.parseVelocityReal, null, 'm_speedLimitZ'],
  ['MaxThrustAngle', INI.parseAngleReal, null, 'm_maxThrustAngle'],
  ['ZAxisBehavior', INI.parseIndexList, TheLocomotorBehaviorZNames, 'm_behaviorZ'],
  ['Appearance', INI.parseIndexList, TheLocomotorAppearanceNames, 'm_appearance'],
  ['GroupMovementPriority', INI.parseIndexList, TheLocomotorPriorityNames, 'm_movePriority'],
  ['AccelerationPitchLimit', INI.parseAngleReal, null, 'm_accelPitchLimit'],
  ['DecelerationPitchLimit', INI.parseAngleReal, null, 'm_decelPitchLimit'],
  ['BounceAmount', INI.parseAngularVelocityReal, null, 'm_bounceKick'],
  ['PitchStiffness', INI.parseReal, null, 'm_pitchStiffness'],
  ['RollStiffness', INI.parseReal, null, 'm_rollStiffness'],
  ['PitchDamping', INI.parseReal, null, 'm_pitchDamping'],
  ['RollDamping', INI.parseReal, null, 'm_rollDamping'],
  ['ThrustRoll', INI.parseReal, null, 'm_thrustRoll'],
  ['ThrustWobbleRate', INI.parseReal, null, 'm_wobbleRate'],
  ['ThrustMinWobble', INI.parseReal, null, 'm_minWobble'],
  ['ThrustMaxWobble', INI.parseReal, null, 'm_maxWobble'],
  ['PitchInDirectionOfZVelFactor', INI.parseReal, null, 'm_pitchByZVelCoef'],
  ['ForwardVelocityPitchFactor', INI.parseReal, null, 'm_forwardVelCoef'],
  ['LateralVelocityRollFactor', INI.parseReal, null, 'm_lateralVelCoef'],
  ['ForwardAccelerationPitchFactor', INI.parseReal, null, 'm_forwardAccelCoef'],
  ['LateralAccelerationRollFactor', INI.parseReal, null, 'm_lateralAccelCoef'],
  ['UniformAxialDamping', INI.parseReal, null, 'm_uniformAxialDamping'],
  ['TurnPivotOffset', INI.parseReal, null, 'm_turnPivotOffset'],
  ['Apply2DFrictionWhenAirborne', INI.parseBool, null, 'm_apply2DFrictionWhenAirborne'],
  ['DownhillOnly', INI.parseBool, null, 'm_downhillOnly'],
  ['AllowAirborneMotiveForce', INI.parseBool, null, 'm_allowMotiveForceWhileAirborne'],
  ['LocomotorWorksWhenDead', INI.parseBool, null, 'm_locomotorWorksWhenDead'],
  ['AirborneTargetingHeight', INI.parseInt, null, 'm_airborneTargetingHeight'],
  ['StickToGround', INI.parseBool, null, 'm_stickToGround'],
  ['CanMoveBackwards', INI.parseBool, null, 'm_canMoveBackward'],
  ['HasSuspension', INI.parseBool, null, 'm_hasSuspension'],
  ['FrontWheelTurnAngle', INI.parseAngleReal, null, 'm_wheelTurnAngle'],
  ['MaximumWheelExtension', INI.parseReal, null, 'm_maximumWheelExtension'],
  ['MaximumWheelCompression', INI.parseReal, null, 'm_maximumWheelCompression'],
  ['CloseEnoughDist', INI.parseReal, null, 'm_closeEnoughDist'],
  ['CloseEnoughDist3D', INI.parseBool, null, 'm_isCloseEnoughDist3D'],
  ['SlideIntoPlaceTime', INI.parseDurationReal, null, 'm_ultraAccurateSlideIntoPlaceFactor'],
  ['WanderWidthFactor', INI.parseReal, null, 'm_wanderWidthFactor'],
  ['WanderLengthFactor', INI.parseReal, null, 'm_wanderLengthFactor'],
  ['WanderAboutPointRadius', INI.parseReal, null, 'm_wanderAboutPointRadius'],
  ['RudderCorrectionDegree', INI.parseReal, null, 'm_rudderCorrectionDegree'],
  ['RudderCorrectionRate', INI.parseReal, null, 'm_rudderCorrectionRate'],
  ['ElevatorCorrectionDegree', INI.parseReal, null, 'm_elevatorCorrectionDegree'],
  ['ElevatorCorrectionRate', INI.parseReal, null, 'm_elevatorCorrectionRate'],
  [null, null, null, 0],
]

const locoUpdate_moveTowardsAngle_desiredPos = new Coord3D()
const locoUpdate_moveTowardsAngle_blocked = ref(false)
const locoUpdate_moveTowardsPosition_nullAccel = new Coord3D()
const locoUpdate_moveTowardsPosition_pos = new Coord3D()
const STATUS_BRAKING = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_BRAKING)
const MIN_VEL = fround(PATHFIND_CELL_SIZE_F / LOGICFRAMES_PER_SECOND)
const moveTowardsPositionTreads_relAngle = ref(0)
const moveTowardsPositionTreads_force = new Coord3D()
const moveTowardsPositionWheels_nextPos = new Coord3D()
const moveTowardsPositionWheels_halfPos = new Coord3D()
const moveTowardsPositionWheels_backwardPos = new Coord3D()
const moveTowardsPositionWheels_force = new Coord3D()
const fixInvalidPosition_thePos = new Coord3D()
const fixInvalidPosition_correction = new Coord3D()
const fixInvalidPosition_correctionNormalized = new Coord3D()
const moveTowardsPositionLegs_force = new Coord3D()
const moveTowardsPositionClimb_pos = new Coord3D()
const moveTowardsPositionClimb_delta = new Coord3D()
const moveTowardsPositionClimb_force = new Coord3D()
const moveTowardsPositionThrust_localGoalPos = new Coord3D()
const moveTowardsPositionThrust_pos = new Coord3D()
const moveTowardsPositionThrust_forwardDir = new Vector3()
const moveTowardsPositionThrust_desiredThrustDir = new Vector3()
const moveTowardsPositionThrust_thrustDir = new Vector3()
const moveTowardsPositionThrust_vel = new Vector3()
const moveTowardsPositionThrust_force = new Coord3D()
const getSurfaceHtAtPt_z = ref(0)
const getSurfaceHtAtPt_waterZ = ref(0)
const rotateObjAroundLocoPivot_turnPos = new Coord3D()
const rotateObjAroundLocoPivot_mtx = new Matrix3D()
const rotateObjAroundLocoPivot_tmp = new Matrix3D()
const handleBehaviorZ_pos = new Coord3D()
const handleBehaviorZ_waterZ = ref(0)
const handleBehaviorZ_normal = new Coord3D()
const handleBehaviorZ_force = new Coord3D()
const moveTowardsPositionOther_dirToApplyForce = new Coord3D()
const moveTowardsPositionOther_force = new Coord3D()
const maintainCurrentPositionWings_desiredPos = new Coord3D()
const maintainCurrentPositionHover_force = new Coord3D()

export class Locomotor extends Snapshot {
  /** An OVERRIDE<LocomotorTemplate> in the C++: whoever reads the template gets its last override, `finalTemplate` here. */
  m_template: LocomotorTemplate | null = null
  m_maintainPos: Coord3D = new Coord3D()
  m_brakingFactor: number = 0
  m_maxLift: number = 0
  m_maxSpeed: number = 0
  m_maxAccel: number = 0
  m_maxBraking: number = 0
  m_maxTurnRate: number = 0
  m_closeEnoughDist: number = 0
  m_flags: number = 0
  m_preferredHeight: number = 0
  m_preferredHeightDamping: number = 0

  m_angleOffset: number = 0
  m_offsetIncrement: number = 0
  /** Frame time to keep units from doing the donut. jba. */
  m_donutTimer: number = 0

  /** The second is the copy constructor. It leaves m_maintainPos and m_donutTimer at 0. */
  constructor(tmpl: LocomotorTemplate | null)
  constructor(that: Locomotor)
  constructor(from: LocomotorTemplate | Locomotor | null) {
    super()
    if (from instanceof Locomotor) {
      this.set(from)
      this.m_angleOffset = from.m_angleOffset
      this.m_offsetIncrement = from.m_offsetIncrement
      return
    }
    this.m_template = from
    this.m_brakingFactor = 1
    this.m_maxLift = BIGNUM
    this.m_maxSpeed = BIGNUM
    this.m_maxAccel = BIGNUM
    this.m_maxBraking = BIGNUM
    this.m_maxTurnRate = BIGNUM
    this.m_flags = 0
    this.m_closeEnoughDist = this.finalTemplate.m_closeEnoughDist
    this.setFlag(Locomotor_LocoFlag.IS_CLOSE_ENOUGH_DIST_3D, this.finalTemplate.m_isCloseEnoughDist3D)
    this.m_preferredHeight = this.finalTemplate.m_preferredHeight
    this.m_preferredHeightDamping = this.finalTemplate.m_preferredHeightDamping

    this.m_angleOffset = GameLogicRandomValueReal(fround(-PI / 6), fround(PI / 6))
    this.m_offsetIncrement = fround(fround(PI / 40) * fround(GameLogicRandomValueReal(fround(0.8), fround(1.2)) / this.finalTemplate.m_wanderLengthFactor))
    this.setFlag(Locomotor_LocoFlag.OFFSET_INCREASING, GameLogicRandomValue(0, 1) !== 0)
    this.m_donutTimer = donutTime()
  }

  get finalTemplate(): LocomotorTemplate {
    return this.m_template!.getFinalOverride()
  }

  /** As in the C++, it leaves out m_maintainPos, m_angleOffset, m_offsetIncrement and m_donutTimer. */
  set(that: Locomotor): this {
    if (this !== that) {
      this.m_template = that.m_template
      this.m_brakingFactor = that.m_brakingFactor
      this.m_maxLift = that.m_maxLift
      this.m_maxSpeed = that.m_maxSpeed
      this.m_maxAccel = that.m_maxAccel
      this.m_maxBraking = that.m_maxBraking
      this.m_maxTurnRate = that.m_maxTurnRate
      this.m_flags = that.m_flags
      this.m_closeEnoughDist = that.m_closeEnoughDist
      this.m_preferredHeight = that.m_preferredHeight
      this.m_preferredHeightDamping = that.m_preferredHeightDamping
    }
    return this
  }

  override destroy(): void {
    super.destroy()
  }

  getPreferredHeight(): number { return this.m_preferredHeight }
  restorePreferredHeightFromTemplate(): void { this.m_preferredHeight = this.finalTemplate.m_preferredHeight }
  getPreferredHeightDamping(): number { return this.m_preferredHeightDamping }
  getAppearance(): LocomotorAppearance { return this.finalTemplate.m_appearance }
  getMovePriority(): LocomotorPriority { return this.finalTemplate.m_movePriority }
  getLegalSurfaces(): number { return this.finalTemplate.m_surfaces }
  getTemplateName(): string { return this.finalTemplate.m_name }
  getMinSpeed(): number { return this.finalTemplate.m_minSpeed }
  getAccelPitchLimit(): number { return this.finalTemplate.m_accelPitchLimit }
  getDecelPitchLimit(): number { return RTS.GENERALS ? this.finalTemplate.m_accelPitchLimit : this.finalTemplate.m_decelPitchLimit }
  getBounceKick(): number { return this.finalTemplate.m_bounceKick }
  getPitchStiffness(): number { return this.finalTemplate.m_pitchStiffness }
  getRollStiffness(): number { return this.finalTemplate.m_rollStiffness }
  getPitchDamping(): number { return this.finalTemplate.m_pitchDamping }
  getRollDamping(): number { return this.finalTemplate.m_rollDamping }
  getPitchByZVelCoef(): number { return this.finalTemplate.m_pitchByZVelCoef }
  getThrustRoll(): number { return this.finalTemplate.m_thrustRoll }
  getWobbleRate(): number { return this.finalTemplate.m_wobbleRate }
  getMaxWobble(): number { return this.finalTemplate.m_maxWobble }
  getMinWobble(): number { return this.finalTemplate.m_minWobble }
  getForwardVelCoef(): number { return this.finalTemplate.m_forwardVelCoef }
  getLateralVelCoef(): number { return this.finalTemplate.m_lateralVelCoef }
  getForwardAccelCoef(): number { return this.finalTemplate.m_forwardAccelCoef }
  getLateralAccelCoef(): number { return this.finalTemplate.m_lateralAccelCoef }
  getUniformAxialDamping(): number { return this.finalTemplate.m_uniformAxialDamping }
  getTurnPivotOffset(): number { return this.finalTemplate.m_turnPivotOffset }
  getApply2DFrictionWhenAirborne(): boolean { return this.finalTemplate.m_apply2DFrictionWhenAirborne }
  getIsDownhillOnly(): boolean { return this.finalTemplate.m_downhillOnly }
  getAllowMotiveForceWhileAirborne(): boolean { return this.finalTemplate.m_allowMotiveForceWhileAirborne }
  getAirborneTargetingHeight(): number { return this.finalTemplate.m_airborneTargetingHeight }
  getLocomotorWorksWhenDead(): boolean { return this.finalTemplate.m_locomotorWorksWhenDead }
  getStickToGround(): boolean { return this.finalTemplate.m_stickToGround }
  getCloseEnoughDist(): number { return this.m_closeEnoughDist }
  isCloseEnoughDist3D(): boolean { return this.getFlag(Locomotor_LocoFlag.IS_CLOSE_ENOUGH_DIST_3D) }
  hasSuspension(): boolean { return this.finalTemplate.m_hasSuspension }
  canMoveBackwards(): boolean { return this.finalTemplate.m_canMoveBackward }
  getMaxWheelExtension(): number { return this.finalTemplate.m_maximumWheelExtension }
  getMaxWheelCompression(): number { return this.finalTemplate.m_maximumWheelCompression }
  getWheelTurnAngle(): number { return this.finalTemplate.m_wheelTurnAngle }
  getRudderCorrectionDegree(): number { return this.finalTemplate.m_rudderCorrectionDegree }
  getRudderCorrectionRate(): number { return this.finalTemplate.m_rudderCorrectionRate }
  getElevatorCorrectionDegree(): number { return this.finalTemplate.m_elevatorCorrectionDegree }
  getElevatorCorrectionRate(): number { return this.finalTemplate.m_elevatorCorrectionRate }
  getWanderWidthFactor(): number { return this.finalTemplate.m_wanderWidthFactor }
  getWanderAboutPointRadius(): number { return this.finalTemplate.m_wanderAboutPointRadius }

  /** this is handy for doing things like forcing helicopters to crash realistically: cut their lift. */
  setMaxLift(lift: number): void { this.m_maxLift = lift }
  setMaxSpeed(speed: number): void { this.m_maxSpeed = speed }
  setMaxAcceleration(accel: number): void { this.m_maxAccel = accel }
  setMaxBraking(braking: number): void { this.m_maxBraking = braking }
  setMaxTurnRate(turn: number): void { this.m_maxTurnRate = turn }
  setAllowInvalidPosition(allow: boolean): void { this.setFlag(Locomotor_LocoFlag.ALLOW_INVALID_POSITION, allow) }
  setCloseEnoughDist(dist: number): void { this.m_closeEnoughDist = dist }
  setCloseEnoughDist3D(setting: boolean): void { this.setFlag(Locomotor_LocoFlag.IS_CLOSE_ENOUGH_DIST_3D, setting) }
  isInvalidPositionAllowed(): boolean { return this.getFlag(Locomotor_LocoFlag.ALLOW_INVALID_POSITION) }

  setPreferredHeight(height: number): void { this.m_preferredHeight = height }

  /**
   * when off (the default), things get to adjust their z-pos as their
   * loco says (in particular, airborne things tend to try to fly at a preferred height).
   *
   * when on, they do their best to reach the specified zpos, even if it's not at their preferred height.
   * this is used mainly for force missiles to swoop in on their target, and to force airplane takeoff/landing
   * to go smoothly.
   */
  setUsePreciseZPos(u: boolean): void { this.setFlag(Locomotor_LocoFlag.PRECISE_Z_POS, u) }

  /**
   * when off (the default), units slow down as they approach their target.
   *
   * when on, units go full speed till the end, and may overshoot their target.
   * this is useful mainly in some weird, temporary situations where we know we are
   * going to follow this move with another one... or for carbombs.
   */
  setNoSlowDownAsApproachingDest(u: boolean): void { this.setFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST, u) }

  /**
   * when off (the default), units do their normal stuff.
   *
   * when on, we cheat and make very precise motion, regardless of loco settings.
   * this is accomplished by cranking up the unit's turning rate, friction, lift (for airborne things),
   * and possibly other things. This is useful mainly when doing maneuvers where precision
   * is VITAL, such as airplane takeoff/landing.
   *
   * For ground units, it also allows units to have a destination off of a pathfing grid.
   */
  setUltraAccurate(u: boolean): void { this.setFlag(Locomotor_LocoFlag.ULTRA_ACCURATE, u) }
  isUltraAccurate(): boolean { return this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE) }

  isMovingBackwards(): boolean { return this.getFlag(Locomotor_LocoFlag.MOVING_BACKWARDS) }

  getFlag(f: Locomotor_LocoFlag): boolean { return (this.m_flags & (1 << f)) !== 0 }
  setFlag(f: Locomotor_LocoFlag, b: boolean): void {
    if (b) this.m_flags = (this.m_flags | (1 << f)) >>> 0
    else this.m_flags = (this.m_flags & ~(1 << f)) >>> 0
  }

  override crc(_xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) {
      xfer.xferUnsignedInt(refTo(this, 'm_donutTimer'))
    }

    xfer.xferCoord3D(this.m_maintainPos)
    xfer.xferReal(refTo(this, 'm_brakingFactor'))
    xfer.xferReal(refTo(this, 'm_maxLift'))
    xfer.xferReal(refTo(this, 'm_maxSpeed'))
    xfer.xferReal(refTo(this, 'm_maxAccel'))
    xfer.xferReal(refTo(this, 'm_maxBraking'))
    xfer.xferReal(refTo(this, 'm_maxTurnRate'))
    xfer.xferReal(refTo(this, 'm_closeEnoughDist'))
    xfer.xferUnsignedInt(refTo(this, 'm_flags'))
    xfer.xferReal(refTo(this, 'm_preferredHeight'))
    xfer.xferReal(refTo(this, 'm_preferredHeightDamping'))
    xfer.xferReal(refTo(this, 'm_angleOffset'))
    xfer.xferReal(refTo(this, 'm_offsetIncrement'))
  }

  override loadPostProcess(): void {}

  /** Indicates that a move is starting, primarily to reset the donut timer. jba. */
  startMove(): void {
    // Reset the donut timer.
    this.m_donutTimer = donutTime()
  }

  /** get max speed given condition */
  getMaxSpeedForCondition(condition: BodyDamageType): number {
    let speed: number

    if (IS_CONDITION_BETTER(condition, G.TheWritableGlobalData!.m_movementPenaltyDamageState)) speed = this.finalTemplate.m_maxSpeed
    else speed = this.finalTemplate.m_maxSpeedDamaged

    if (speed > this.m_maxSpeed) speed = this.m_maxSpeed

    return speed
  }

  /** get max turning rate given condition */
  getMaxTurnRate(condition: BodyDamageType): number {
    let turn: number

    if (IS_CONDITION_BETTER(condition, G.TheWritableGlobalData!.m_movementPenaltyDamageState)) turn = this.finalTemplate.m_maxTurnRate
    else turn = this.finalTemplate.m_maxTurnRateDamaged

    if (turn > this.m_maxTurnRate) turn = this.m_maxTurnRate

    const TURN_FACTOR = 2
    if (this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE)) turn = fround(turn * TURN_FACTOR) // monster turning ability

    return turn
  }

  /** get acceleration given condition */
  getMaxAcceleration(condition: BodyDamageType): number {
    let accel: number

    if (IS_CONDITION_BETTER(condition, G.TheWritableGlobalData!.m_movementPenaltyDamageState)) accel = this.finalTemplate.m_acceleration
    else accel = this.finalTemplate.m_accelerationDamaged

    if (accel > this.m_maxAccel) accel = this.m_maxAccel

    return accel
  }

  /** get braking given condition */
  getBraking(): number {
    let braking = this.finalTemplate.m_braking

    if (braking > this.m_maxBraking) braking = this.m_maxBraking

    return braking
  }

  /** get acceleration given condition */
  getMaxLift(condition: BodyDamageType): number {
    let lift: number

    if (IS_CONDITION_BETTER(condition, G.TheWritableGlobalData!.m_movementPenaltyDamageState)) lift = this.finalTemplate.m_lift
    else lift = this.finalTemplate.m_liftDamaged

    if (lift > this.m_maxLift) lift = this.m_maxLift

    return lift
  }

  locoUpdate_moveTowardsAngle(obj: Object | null, goalAngle: number): void {
    this.setFlag(Locomotor_LocoFlag.MAINTAIN_POS_IS_VALID, false)

    if (obj === null || this.m_template === null) return

    const physics = obj.getPhysics()
    if (physics === null) return

    // Skip moveTowardsAngle if physics say you're stunned
    if (physics.getIsStunned()) return

    const minSpeed = this.getMinSpeed()
    if (minSpeed > 0) {
      // can't stay in one place; move in the desired direction at min speed.
      const desiredPos = locoUpdate_moveTowardsAngle_desiredPos.set(obj.getPosition()!)
      desiredPos.x = fround(desiredPos.x + fround(fround(Cos(goalAngle) * minSpeed) * 2))
      desiredPos.y = fround(desiredPos.y + fround(fround(Sin(goalAngle) * minSpeed) * 2))
      // pass a huge num for "dist to goal", so that we don't think we're nearing
      // our destination and thus slow down...
      const onPathDistToGoal = 99999
      const blocked = locoUpdate_moveTowardsAngle_blocked
      blocked.value = false
      this.locoUpdate_moveTowardsPosition(obj, desiredPos, onPathDistToGoal, minSpeed, blocked)

      // don't need to call handleBehaviorZ() here, since locoUpdate_moveTowardsPosition() will do so
      return
    } else {
      const desiredPos = locoUpdate_moveTowardsAngle_desiredPos.set(obj.getPosition()!)
      desiredPos.x = fround(desiredPos.x + fround(Cos(goalAngle) * 1000))
      desiredPos.y = fround(desiredPos.y + fround(Sin(goalAngle) * 1000))
      const rotating = this.rotateTowardsPosition(obj, desiredPos)
      physics.setTurning(rotating)
      this.handleBehaviorZ(obj, physics, obj.getPosition()!)
    }
  }

  rotateTowardsPosition(obj: Object, goalPos: Coord3D, relAngle: Ref<number> | null = null): PhysicsTurningType {
    const bdt = obj.getBodyModule()!.getDamageState()
    const turnRate = this.getMaxTurnRate(bdt)

    const rotating = this.rotateObjAroundLocoPivot(obj, goalPos, turnRate, relAngle)
    return rotating
  }

  setPhysicsOptions(obj: Object | null): void {
    const physics = obj!.getPhysics()
    if (physics === null) return

    // crank up the friction in ultra-accurate mode to increase movement precision.
    const EXTRA_FRIC = 0.5
    const extraExtraFriction = this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE) ? EXTRA_FRIC : 0
    physics.setExtraFriction(fround(this.finalTemplate.m_extra2DFriction + extraExtraFriction))
    physics.setAllowAirborneFriction(this.getApply2DFrictionWhenAirborne()) // you'd think we wouldn't want friction in the air, but it's needed for realistic behavior.
    physics.setStickToGround(this.getStickToGround()) // walking guys aren't allowed to catch huge (or even small) air.
  }

  locoUpdate_moveTowardsPosition(obj: Object | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number, blocked: Ref<boolean> | null): void {
    obj = obj!
    blocked = blocked!
    this.setFlag(Locomotor_LocoFlag.MAINTAIN_POS_IS_VALID, false)

    const bdt = obj.getBodyModule()!.getDamageState()
    const maxSpeed = this.getMaxSpeedForCondition(bdt)

    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    const distToStopAtMaxSpeed = fround(fround(fround(maxSpeed / this.getBraking()) * maxSpeed) / 2)
    if (onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > distToStopAtMaxSpeed) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
      this.m_brakingFactor = 1
    }
    const physics = obj.getPhysics()
    if (physics === null) return

    // Skip moveTowardsPosition if physics say you're stunned
    if (physics.getIsStunned()) return

    //
    // do not allow for invalid positions that the pathfinder cannot handle ... for airborne
    // objects we don't need the pathfinder so we'll ignore this
    //
    if (
      (this.finalTemplate.m_surfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) === 0 &&
      !G.TheAI!.pathfinder()!.validMovementTerrain(obj.getLayer(), this, obj.getPosition()) &&
      !this.getFlag(Locomotor_LocoFlag.ALLOW_INVALID_POSITION)
    ) {
      // Somehow, we have gotten to an invalid location.
      if (this.fixInvalidPosition(obj, physics)) {
        // the we adjusted us toward a legal position, so just return.
        return
      }
    }

    // If the actual distance is farther, then use the actual distance so we get there.
    let dx = fround(goalPos.x - obj.getPosition()!.x)
    let dy = fround(goalPos.y - obj.getPosition()!.y)
    let dz = fround(goalPos.z - obj.getPosition()!.z)
    let dist = WWMath.Sqrt(sum2(dx, dx, dy, dy))
    if (dist > onPathDistToGoal) {
      if (!obj.isKindOf(KindOfType.KINDOF_PROJECTILE) && dist > fround(2 * onPathDistToGoal)) {
        this.setFlag(Locomotor_LocoFlag.IS_BRAKING, true)
      }
      onPathDistToGoal = dist
    }

    const nullAccel = locoUpdate_moveTowardsPosition_nullAccel

    let treatAsAirborne = false
    const pos = locoUpdate_moveTowardsPosition_pos.set(obj.getPosition()!)
    let heightAboveSurface = fround(pos.z - G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer()))

    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DECK_HEIGHT_OFFSET)) {
      heightAboveSurface = fround(heightAboveSurface - obj.getCarrierDeckHeight())
    }

    if (heightAboveSurface > fround(-(3 * 3) * G.TheWritableGlobalData!.m_gravity)) {
      // If we get high enough to stay up for 3 frames, then we left the ground.
      treatAsAirborne = true
    }
    // We apply a zero acceleration to all units, as the call to
    // applyMotiveForce flags an object as being "driven" by a locomotor, rather
    // than being pushed around by objects bumping it.
    nullAccel.x = nullAccel.y = nullAccel.z = 0
    physics.applyMotiveForce(nullAccel)

    if (blocked.value) {
      if (desiredSpeed > physics.getVelocityMagnitude()) {
        blocked.value = false
      }
      if (treatAsAirborne && (this.finalTemplate.m_surfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) !== 0) {
        // Airborne flying objects don't collide for now.  jba.
        blocked.value = false
      }
    }

    if (blocked.value) {
      physics.scrubVelocity2D(desiredSpeed) // stop if we are about to run into the blocking object.
      const turnRate = this.getMaxTurnRate(obj.getBodyModule()!.getDamageState())
      if (this.finalTemplate.m_wanderWidthFactor === 0) {
        blocked.value = PhysicsTurningType.TURN_NONE !== this.rotateObjAroundLocoPivot(obj, goalPos, turnRate)
      }

      // it is very important to be sure to call this in all situations, even if not moving in 2d space.
      this.handleBehaviorZ(obj, physics, goalPos)
      return
    }

    // srj sez: I don't know why we didn't want HOVERs to allow to "brake".
    // we actually really want them to, because it allows much more precise destination positioning.
    if (this.finalTemplate.m_appearance === LocomotorAppearance.LOCO_WINGS) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
    }

    const wasBraking = obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_BRAKING)

    physics.setTurning(PhysicsTurningType.TURN_NONE)
    if (this.getAllowMotiveForceWhileAirborne() || !treatAsAirborne) {
      switch (this.finalTemplate.m_appearance) {
        case LocomotorAppearance.LOCO_LEGS_TWO:
          this.moveTowardsPositionLegs(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_CLIMBER:
          this.moveTowardsPositionClimb(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_WHEELS_FOUR:
        case LocomotorAppearance.LOCO_MOTORCYCLE:
          this.moveTowardsPositionWheels(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_TREADS:
          this.moveTowardsPositionTreads(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_HOVER:
          this.moveTowardsPositionHover(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_WINGS:
          this.moveTowardsPositionWings(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_THRUST:
          this.moveTowardsPositionThrust(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
        case LocomotorAppearance.LOCO_OTHER:
        default:
          this.moveTowardsPositionOther(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
          break
      }
    }

    this.handleBehaviorZ(obj, physics, goalPos)
    // Objects that are braking don't follow the normal physics, so they end up at their destination exactly.
    obj.setStatus(STATUS_BRAKING, this.getFlag(Locomotor_LocoFlag.IS_BRAKING))

    if (wasBraking) {
      pos.set(obj.getPosition()!)
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        // Projectiles never stop braking once they start.  jba.
        obj.setStatus(STATUS_BRAKING)
        // Projectiles cheat in 3 dimensions.
        dist = WWMath.Sqrt(sum3(dx, dx, dy, dy, dz, dz))
        let vel = physics.getVelocityMagnitude()
        if (vel < MIN_VEL) vel = MIN_VEL
        if (vel > dist) vel = dist // do not overcompensate!
        // Normalize.
        if (dist > fround(0.001)) {
          dist = fround(1 / dist)
          dx = fround(dx * dist)
          dy = fround(dy * dist)
          dz = fround(dz * dist)
          pos.x = fround(pos.x + fround(dx * vel))
          pos.y = fround(pos.y + fround(dy * vel))
          pos.z = fround(pos.z + fround(dz * vel))
        }
      } else {
        // not projectiles only cheat in x & y.
        // Normalize.
        if (dist > fround(0.001)) {
          let vel = Math.abs(physics.getForwardSpeed2D())
          if (vel < MIN_VEL) vel = MIN_VEL
          if (vel > dist) vel = dist // do not overcompensate!
          dist = fround(1 / dist)
          dx = fround(dx * dist)
          dy = fround(dy * dist)
          pos.x = fround(pos.x + fround(dx * vel))
          pos.y = fround(pos.y + fround(dy * vel))
        }
      }
      obj.setPosition(pos)
    }
  }

  moveTowardsPositionTreads(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    const bdt = obj.getBodyModule()!.getDamageState()
    const maxSpeed = this.getMaxSpeedForCondition(bdt)
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    const maxAcceleration = this.getMaxAcceleration(bdt)

    // Locomotion for treaded vehicles, ie tanks.

    //
    // Orient toward goal position
    //
    const relAngle = moveTowardsPositionTreads_relAngle
    relAngle.value = 0 // The C++ leaves it unset, and rotateObjAroundLocoPivot too when it is very close to the goal.
    const rotating = this.rotateTowardsPosition(obj, goalPos, relAngle)
    physics.setTurning(rotating)

    //
    // Modulate speed according to turning. The more we have to turn, the slower we go
    //
    const QUAETERPI = fround(PI / 4)
    let angleCoeff = fround(Math.abs(relAngle.value) / QUAETERPI)
    if (angleCoeff > 1) angleCoeff = 1

    const dx = fround(obj.getPosition()!.x - goalPos.x)
    const dy = fround(obj.getPosition()!.y - goalPos.y)

    let goalSpeed = fround(fround(1 - angleCoeff) * desiredSpeed)

    const actualSpeed = physics.getForwardSpeed2D()
    const slowDownTime = fround(actualSpeed / this.getBraking())
    const slowDownDist = fround(fround(actualSpeed / 1.5) * slowDownTime)

    // 0.05 is a double in the C++
    if (fround(sqr(dx) + sqr(dy)) < sqr(fround(2 * PATHFIND_CELL_SIZE_F)) && angleCoeff > 0.05) {
      goalSpeed = fround(actualSpeed * fround(0.6))
    }

    if (onPathDistToGoal < slowDownDist && !this.getFlag(Locomotor_LocoFlag.IS_BRAKING) && !this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, true)
      this.m_brakingFactor = fround(1.1)
    }

    if (onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > 2 * slowDownDist) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
    }

    if (this.getFlag(Locomotor_LocoFlag.IS_BRAKING)) {
      this.m_brakingFactor = fround(slowDownDist / onPathDistToGoal)
      this.m_brakingFactor = fround(this.m_brakingFactor * this.m_brakingFactor)
      if (this.m_brakingFactor > MAX_BRAKING_FACTOR) {
        this.m_brakingFactor = MAX_BRAKING_FACTOR
      }
      if (slowDownDist > onPathDistToGoal) {
        goalSpeed = fround(actualSpeed - this.getBraking())
        if (goalSpeed < 0) goalSpeed = 0
      } else if (slowDownDist > fround(onPathDistToGoal * 0.75)) {
        goalSpeed = fround(actualSpeed - fround(this.getBraking() / 2))
        if (goalSpeed < 0) goalSpeed = 0
      } else {
        goalSpeed = actualSpeed
      }
    }

    //
    // Maintain goal speed
    //
    const speedDelta = fround(goalSpeed - actualSpeed)
    if (speedDelta !== 0) {
      const mass = physics.getMass()
      const acceleration = speedDelta > 0 ? maxAcceleration : fround(-this.m_brakingFactor * this.getBraking())
      let accelForce = fround(mass * acceleration)

      //
      // don't accelerate/brake more than necessary. do a quick calc to
      // see how much force we really need to achieve our goal speed...
      //
      const maxForceNeeded = fround(mass * speedDelta)
      if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

      const dir = obj.getUnitDirectionVector2D()!

      const force = moveTowardsPositionTreads_force
      force.x = fround(accelForce * dir.x)
      force.y = fround(accelForce * dir.y)
      force.z = 0

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  moveTowardsPositionWheels(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    const bdt = obj.getBodyModule()!.getDamageState()
    const maxSpeed = this.getMaxSpeedForCondition(bdt)
    const maxTurnRate = this.getMaxTurnRate(bdt)
    const maxAcceleration = this.getMaxAcceleration(bdt)

    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    // Locomotion for wheeled vehicles, ie trucks.
    //
    // See if we are turning.  If so, use the min turn speed.
    //
    let turnSpeed = this.finalTemplate.m_minTurnSpeed
    const angle = obj.getOrientation()
    let desiredAngle = WWMath.Atan2(fround(goalPos.y - obj.getPosition()!.y), fround(goalPos.x - obj.getPosition()!.x))
    let relAngle = stdAngleDiff(desiredAngle, angle)

    let moveBackwards = false

    // Wheeled vehicles can only turn while moving, so make sure the turn speed is reasonable.
    if (turnSpeed < fround(maxSpeed / 4)) {
      turnSpeed = fround(maxSpeed / 4)
    }

    let actualSpeed = physics.getForwardSpeed2D()
    let do3pointTurn = false
    if (actualSpeed === 0) {
      this.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, false)
      if (this.finalTemplate.m_canMoveBackward && Math.abs(relAngle) > fround(PI / 2)) {
        this.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, true)
        this.setFlag(Locomotor_LocoFlag.DOING_THREE_POINT_TURN, onPathDistToGoal > fround(5 * obj.getGeometryInfo().getMajorRadius()))
      }
    }
    if (this.getFlag(Locomotor_LocoFlag.MOVING_BACKWARDS)) {
      if (Math.abs(relAngle) < fround(PI / 2)) {
        moveBackwards = false
        this.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, false)
      } else {
        moveBackwards = true
        this.setFlag(Locomotor_LocoFlag.DOING_THREE_POINT_TURN, onPathDistToGoal > fround(5 * obj.getGeometryInfo().getMajorRadius()))
        do3pointTurn = this.getFlag(Locomotor_LocoFlag.DOING_THREE_POINT_TURN)
        if (!do3pointTurn) {
          desiredAngle = stdAngleDiff(desiredAngle, PI)
          relAngle = stdAngleDiff(desiredAngle, angle)
        }
      }
    }

    const SMALL_TURN = fround(PI / 20)
    if (Math.abs(relAngle) > SMALL_TURN) {
      if (desiredSpeed > turnSpeed) {
        desiredSpeed = turnSpeed
      }
    }

    let goalSpeed = desiredSpeed
    if (moveBackwards) {
      actualSpeed = -actualSpeed
    }

    const slowDownTime = fround(fround(actualSpeed / this.getBraking()) + 1)
    const slowDownDist = fround(fround(fround(actualSpeed / 1.5) * slowDownTime) + actualSpeed)
    let effectiveSlowDownDist = slowDownDist
    if (effectiveSlowDownDist < 1 * PATHFIND_CELL_SIZE) {
      effectiveSlowDownDist = 1 * PATHFIND_CELL_SIZE
    }

    const FIFTEEN_DEGREES = fround(PI / 12)
    const PROJECT_FRAMES = LOGICFRAMES_PER_SECOND / 2 // Project out 1/2 second.
    if (Math.abs(relAngle) > FIFTEEN_DEGREES) {
      // If we're turning more than 10 degrees, check & see if we're moving into "impassable territory"
      const distance = fround(fround(PROJECT_FRAMES * fround(goalSpeed + actualSpeed)) / 2)
      let targetAngle = obj.getOrientation()
      let turnFactor = fround(fround(fround(goalSpeed + actualSpeed) / 2) / turnSpeed)
      if (turnFactor > 1) turnFactor = 1
      const turnAmount = fround(fround(fround(PROJECT_FRAMES * turnFactor) * maxTurnRate) / 4)
      if (relAngle < 0) {
        targetAngle = fround(targetAngle - turnAmount)
      } else {
        targetAngle = fround(targetAngle + turnAmount)
      }
      const offset_x = fround(Cos(targetAngle) * distance)
      const offset_y = fround(Sin(targetAngle) * distance)

      const pos = obj.getPosition()!

      const nextPos = moveTowardsPositionWheels_nextPos
      nextPos.x = fround(pos.x + offset_x)
      nextPos.y = fround(pos.y + offset_y)
      nextPos.z = pos.z

      const halfPos = moveTowardsPositionWheels_halfPos
      halfPos.x = fround(pos.x + fround(offset_x / 2))
      halfPos.y = fround(pos.y + fround(offset_y / 2))
      halfPos.z = pos.z

      if (!G.TheAI!.pathfinder()!.validMovementTerrain(obj.getLayer(), this, halfPos) || !G.TheAI!.pathfinder()!.validMovementTerrain(obj.getLayer(), this, nextPos)) {
        const rotating = this.rotateTowardsPosition(obj, goalPos)
        physics.setTurning(rotating)

        // apply a zero force to object so that it acts "driven"
        const force = moveTowardsPositionWheels_force
        force.zero()
        physics.applyMotiveForce(force)
        return
      }
    }

    if (onPathDistToGoal < effectiveSlowDownDist && !this.getFlag(Locomotor_LocoFlag.IS_BRAKING) && !this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, true)
      this.m_brakingFactor = fround(1.1)
    }

    if (onPathDistToGoal > PATHFIND_CELL_SIZE_F && onPathDistToGoal > 2 * slowDownDist) {
      this.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
    }

    if (onPathDistToGoal > DONUT_DISTANCE) {
      this.m_donutTimer = donutTime()
    } else {
      if (this.m_donutTimer < G.TheGameLogic!.getFrame()) {
        this.setFlag(Locomotor_LocoFlag.IS_BRAKING, true)
      }
    }

    if (this.getFlag(Locomotor_LocoFlag.IS_BRAKING)) {
      // The C++ computes it as for treads first, and then throws that away.
      this.m_brakingFactor = 1
      if (slowDownDist > onPathDistToGoal) {
        goalSpeed = fround(actualSpeed - this.getBraking())
        if (goalSpeed < 0) goalSpeed = 0
      } else if (slowDownDist > fround(onPathDistToGoal * 0.75)) {
        goalSpeed = fround(actualSpeed - fround(this.getBraking() / 2))
        if (goalSpeed < 0) goalSpeed = 0
      } else {
        goalSpeed = actualSpeed
      }
    }

    // Wheeled can only turn while moving.
    let turnFactor = fround(actualSpeed / turnSpeed)
    if (turnFactor < 0) {
      turnFactor = -turnFactor // in case we're sliding backwards in a 3 pt turn.
    }
    if (turnFactor > 1) turnFactor = 1
    const turnAmount = fround(turnFactor * maxTurnRate)

    let rotating: PhysicsTurningType
    if (moveBackwards && !do3pointTurn) {
      const backwardPos = moveTowardsPositionWheels_backwardPos.set(obj.getPosition()!)
      backwardPos.x = fround(backwardPos.x + -fround(goalPos.x - obj.getPosition()!.x))
      backwardPos.y = fround(backwardPos.y + -fround(goalPos.y - obj.getPosition()!.y))
      rotating = this.rotateObjAroundLocoPivot(obj, backwardPos, turnAmount)
    } else {
      rotating = this.rotateObjAroundLocoPivot(obj, goalPos, turnAmount)
    }

    physics.setTurning(rotating)

    //
    // Maintain goal speed
    //
    let speedDelta = fround(goalSpeed - actualSpeed)
    if (moveBackwards) {
      speedDelta = fround(-goalSpeed + actualSpeed)
    }
    if (speedDelta !== 0) {
      const mass = physics.getMass()
      let acceleration: number
      if (moveBackwards) {
        acceleration = speedDelta < 0 ? -maxAcceleration : fround(this.m_brakingFactor * this.getBraking())
      } else {
        acceleration = speedDelta > 0 ? maxAcceleration : fround(-this.m_brakingFactor * this.getBraking())
      }
      let accelForce = fround(mass * acceleration)

      //
      // don't accelerate/brake more than necessary. do a quick calc to
      // see how much force we really need to achieve our goal speed...
      //
      const maxForceNeeded = fround(mass * speedDelta)
      if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

      const dir = obj.getUnitDirectionVector2D()!

      const force = moveTowardsPositionWheels_force
      force.x = fround(accelForce * dir.x)
      force.y = fround(accelForce * dir.y)
      force.z = 0

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  fixInvalidPosition(obj: Object, physics: PhysicsBehavior): boolean {
    if (obj.isKindOf(KindOfType.KINDOF_DOZER)) {
      // don't fix him.
      return false
    }
    let dx = 0
    let dy = 0
    for (let j = -1; j < 2; j++) {
      for (let i = -1; i < 2; i++) {
        const thePos = fixInvalidPosition_thePos.set(obj.getPosition()!)
        thePos.x = fround(thePos.x + fround(i * PATHFIND_CELL_SIZE_F))
        thePos.y = fround(thePos.y + fround(j * PATHFIND_CELL_SIZE_F))
        if (!G.TheAI!.pathfinder()!.validMovementTerrain(obj.getLayer(), this, thePos)) {
          if (i < 0) dx += 1
          if (i > 0) dx -= 1
          if (j < 0) dy += 1
          if (j > 0) dy -= 1
        }
      }
    }
    if (dx || dy) {
      const correction = fixInvalidPosition_correction
      correction.x = fround(fround(dx * physics.getMass()) / 5)
      correction.y = fround(fround(dy * physics.getMass()) / 5)
      correction.z = 0

      const correctionNormalized = fixInvalidPosition_correctionNormalized.set(correction)
      correctionNormalized.normalize()

      // Kill current velocity	in the direction of the correction.
      const velocity = physics.getVelocity()!
      let dot = sum2(velocity.x, correctionNormalized.x, velocity.y, correctionNormalized.y)
      if (dot > 0.25) {
        // It was already leaving.
        return false
      }

      // Kill current accel
      if (dot < 0) {
        dot = WWMath.Sqrt(-dot)
        correctionNormalized.x = fround(correctionNormalized.x * fround(dot * physics.getMass()))
        correctionNormalized.y = fround(correctionNormalized.y * fround(dot * physics.getMass()))
        physics.applyMotiveForce(correctionNormalized)
      }

      // apply correction.
      physics.applyMotiveForce(correction)
      return true
    }
    return false
  }

  calcMinTurnRadius(condition: BodyDamageType, timeToTravelThatDist: Ref<number> | null): number {
    const minSpeed = this.getMinSpeed() // in dist/frame
    const maxTurnRate = this.getMaxTurnRate(condition) // in rads/frame

    /*
      our minimum circumference will be like so:

      Real minTurnCircum = maxSpeed * (2*PI / maxTurnRate);

      so therefore our minimum turn radius is:

      Real minTurnRadius = minTurnCircum / 2*PI;

      so we just eliminate the middleman:
    */
    // if we can't turn, return a huge-but-finite radius rather than NAN...
    const minTurnRadius = maxTurnRate > 0 ? fround(minSpeed / maxTurnRate) : BIGNUM

    if (timeToTravelThatDist) timeToTravelThatDist.value = minSpeed > 0 ? fround(minTurnRadius / minSpeed) : 0

    return minTurnRadius
  }

  moveTowardsPositionLegs(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    if (this.getIsDownhillOnly() && obj.getPosition()!.z < goalPos.z) {
      return
    }

    const maxAcceleration = this.getMaxAcceleration(obj.getBodyModule()!.getDamageState())

    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    const maxSpeed = this.getMaxSpeedForCondition(obj.getBodyModule()!.getDamageState())
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    // Locomotion for infantry.
    //
    // Orient toward goal position
    //
    const actualSpeed = physics.getForwardSpeed2D()
    const angle = obj.getOrientation()
    let desiredAngle = WWMath.Atan2(fround(goalPos.y - obj.getPosition()!.y), fround(goalPos.x - obj.getPosition()!.x))

    if (this.finalTemplate.m_wanderWidthFactor !== 0) {
      const angleLimit = fround(fround(PI / 8) * this.finalTemplate.m_wanderWidthFactor)
      // This is the wander offline code - it forces the desired angle away from the goal, so we wander back & forth.  jba.
      if (this.getFlag(Locomotor_LocoFlag.OFFSET_INCREASING)) {
        this.m_angleOffset = fround(this.m_angleOffset + fround(this.m_offsetIncrement * actualSpeed))
        if (this.m_angleOffset > angleLimit) {
          this.setFlag(Locomotor_LocoFlag.OFFSET_INCREASING, false)
        }
      } else {
        this.m_angleOffset = fround(this.m_angleOffset - fround(this.m_offsetIncrement * actualSpeed))
        if (this.m_angleOffset < -angleLimit) {
          this.setFlag(Locomotor_LocoFlag.OFFSET_INCREASING, true)
        }
      }
      desiredAngle = normalizeAngle(fround(desiredAngle + this.m_angleOffset))
    }

    const relAngle = stdAngleDiff(desiredAngle, angle)
    this.locoUpdate_moveTowardsAngle(obj, desiredAngle)

    //
    // Modulate speed according to turning. The more we have to turn, the slower we go
    //
    const QUARTERPI = fround(PI / 4)
    let angleCoeff = fround(Math.abs(relAngle) / QUARTERPI)
    if (angleCoeff > 1) angleCoeff = 1

    let goalSpeed = fround(fround(1 - angleCoeff) * desiredSpeed)

    const slowDownDist = calcSlowDownDist(actualSpeed, this.finalTemplate.m_minSpeed, this.getBraking())
    if (onPathDistToGoal < slowDownDist && !this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) {
      goalSpeed = this.finalTemplate.m_minSpeed
    }

    //
    // Maintain goal speed
    //
    const speedDelta = fround(goalSpeed - actualSpeed)
    if (speedDelta !== 0) {
      const mass = physics.getMass()
      const acceleration = speedDelta > 0 ? maxAcceleration : -this.getBraking()
      let accelForce = fround(mass * acceleration)

      //
      // don't accelerate/brake more than necessary. do a quick calc to
      // see how much force we really need to achieve our goal speed...
      //
      const maxForceNeeded = fround(mass * speedDelta)
      if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

      const dir = obj.getUnitDirectionVector2D()!

      const force = moveTowardsPositionLegs_force
      force.x = fround(accelForce * dir.x)
      force.y = fround(accelForce * dir.y)
      force.z = 0

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  moveTowardsPositionClimb(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    const maxAcceleration = this.getMaxAcceleration(obj.getBodyModule()!.getDamageState())

    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    const maxSpeed = this.getMaxSpeedForCondition(obj.getBodyModule()!.getDamageState())
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    // Locomotion for climbing infantry.

    let moveBackwards = false

    const pos = moveTowardsPositionClimb_pos.set(obj.getPosition()!)

    const dz = fround(pos.z - goalPos.z)
    if (fround(dz * dz) > sqr(PATHFIND_CELL_SIZE_F)) {
      this.setFlag(Locomotor_LocoFlag.CLIMBING, true)
    }
    if (Math.abs(dz) < 1) {
      this.setFlag(Locomotor_LocoFlag.CLIMBING, false)
    }

    if (this.getFlag(Locomotor_LocoFlag.CLIMBING)) {
      const delta = moveTowardsPositionClimb_delta.set(goalPos)
      delta.x = fround(delta.x - pos.x)
      delta.y = fround(delta.y - pos.y)
      delta.z = 0
      delta.normalize()
      delta.x = fround(delta.x + pos.x)
      delta.y = fround(delta.y + pos.y)
      delta.z = G.TheTerrainLogic!.getGroundHeight(delta.x, delta.y)
      // 0.1 is a double in the C++, and so is the difference
      if (delta.z < pos.z - 0.1) {
        moveBackwards = true
      }

      let groundSlope = Math.abs(fround(delta.z - pos.z))
      if (groundSlope < 1) groundSlope = 1

      if (groundSlope > 1) {
        desiredSpeed = fround(desiredSpeed / fround(groundSlope * 4))
      }
    }
    this.setFlag(Locomotor_LocoFlag.MOVING_BACKWARDS, moveBackwards)

    //
    // Orient toward goal position
    //
    const angle = obj.getOrientation()
    let desiredAngle = WWMath.Atan2(fround(goalPos.y - obj.getPosition()!.y), fround(goalPos.x - obj.getPosition()!.x))
    let relAngle = stdAngleDiff(desiredAngle, angle)

    if (moveBackwards) {
      desiredAngle = stdAngleDiff(desiredAngle, PI)
      relAngle = stdAngleDiff(desiredAngle, angle)
    }

    this.locoUpdate_moveTowardsAngle(obj, desiredAngle)

    //
    // Modulate speed according to turning. The more we have to turn, the slower we go
    //
    const QUARTERPI = fround(PI / 4)
    let angleCoeff = fround(Math.abs(relAngle) / QUARTERPI)
    if (angleCoeff > 1) angleCoeff = 1

    let goalSpeed = fround(fround(1 - angleCoeff) * desiredSpeed)

    let actualSpeed = physics.getForwardSpeed2D()

    if (moveBackwards) {
      actualSpeed = -actualSpeed
    }

    const slowDownDist = calcSlowDownDist(actualSpeed, this.finalTemplate.m_minSpeed, this.getBraking())
    if (onPathDistToGoal < slowDownDist && !this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) {
      goalSpeed = this.finalTemplate.m_minSpeed
    }

    //
    // Maintain goal speed
    //
    let speedDelta = fround(goalSpeed - actualSpeed)
    if (moveBackwards) {
      speedDelta = fround(-goalSpeed + actualSpeed)
    }
    if (speedDelta !== 0) {
      const mass = physics.getMass()
      let acceleration: number
      if (moveBackwards) {
        acceleration = speedDelta < 0 ? -maxAcceleration : this.getBraking()
      } else {
        acceleration = speedDelta > 0 ? maxAcceleration : -this.getBraking()
      }
      let accelForce = fround(mass * acceleration)

      //
      // don't accelerate/brake more than necessary. do a quick calc to
      // see how much force we really need to achieve our goal speed...
      //
      const maxForceNeeded = fround(mass * speedDelta)
      if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

      const dir = obj.getUnitDirectionVector2D()!

      const force = moveTowardsPositionClimb_force
      force.x = fround(accelForce * dir.x)
      force.y = fround(accelForce * dir.y)
      force.z = 0

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  moveTowardsPositionWings(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    // handle the 2D component.
    this.moveTowardsPositionOther(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)
  }

  moveTowardsPositionHover(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    // handle the 2D component.
    this.moveTowardsPositionOther(obj, physics, goalPos, onPathDistToGoal, desiredSpeed)

    // Only hover locomotors care about their OverWater special effects.  (OverWater also affects speed, so this is not a client thing)
    const newPosition = obj.getPosition()!
    if (G.TheTerrainLogic!.isUnderwater(newPosition.x, newPosition.y)) {
      if (!this.getFlag(Locomotor_LocoFlag.OVER_WATER)) {
        // Change my model condition because I used to not be over water, but now I am
        this.setFlag(Locomotor_LocoFlag.OVER_WATER, true)
        obj.setModelConditionState(ModelConditionFlagType.MODELCONDITION_OVER_WATER)
      }
    } else {
      if (this.getFlag(Locomotor_LocoFlag.OVER_WATER)) {
        // Here, I was, but now I'm not
        this.setFlag(Locomotor_LocoFlag.OVER_WATER, false)
        obj.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_OVER_WATER)
      }
    }
  }

  moveTowardsPositionThrust(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    const bdt = obj.getBodyModule()!.getDamageState()

    let maxForwardSpeed = this.getMaxSpeedForCondition(bdt)
    desiredSpeed = clamp(this.finalTemplate.m_minSpeed, desiredSpeed, maxForwardSpeed)
    const actualForwardSpeed = physics.getForwardSpeed3D()

    if (this.getBraking() > 0) {
      const slowDownDist = calcSlowDownDist(actualForwardSpeed, this.finalTemplate.m_minSpeed, this.getBraking())
      if (onPathDistToGoal < slowDownDist && !this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) desiredSpeed = this.finalTemplate.m_minSpeed
    }

    const localGoalPos = moveTowardsPositionThrust_localGoalPos.set(goalPos)

    // out of the handleBehaviorZ() function
    const pos = moveTowardsPositionThrust_pos.set(obj.getPosition()!)
    if (this.m_preferredHeight !== 0 && !this.getFlag(Locomotor_LocoFlag.PRECISE_Z_POS)) {
      // If we have a preferred flight height, and we haven't been told explicitly to ignore it...
      const surfaceHt = this.getSurfaceHtAtPt(pos.x, pos.y)
      localGoalPos.z = fround(this.m_preferredHeight + surfaceHt)
      let delta = fround(localGoalPos.z - pos.z)
      delta = fround(delta * this.getPreferredHeightDamping())
      localGoalPos.z = fround(pos.z + delta)
    }

    const forwardDir = obj.getTransformMatrix()!.Get_X_Vector(moveTowardsPositionThrust_forwardDir)

    // Maintain goal speed
    const forwardSpeedDelta = fround(desiredSpeed - actualForwardSpeed)
    const maxAccel = forwardSpeedDelta > 0 || this.getBraking() === 0 ? this.getMaxAcceleration(bdt) : -this.getBraking()
    let maxTurnRate = this.getMaxTurnRate(bdt)

    // what direction do we need to thrust in, in order to reach the goalpos?
    const desiredThrustDir = moveTowardsPositionThrust_desiredThrustDir
    calcDirectionToApplyThrust(obj, physics, localGoalPos, maxAccel, desiredThrustDir)

    // we might not be able to thrust in that dir, so thrust as closely as we can
    const maxThrustAngle = maxTurnRate > 0 ? this.finalTemplate.m_maxThrustAngle : 0
    const thrustDir = moveTowardsPositionThrust_thrustDir
    const thrustAngle = tryToRotateVector3D(maxThrustAngle, forwardDir, desiredThrustDir, thrustDir)

    // note that we are trying to orient in the direction of our vel, not the dir of our thrust.
    if (!isNearlyZero(physics.getVelocityMagnitude())) {
      const veltmp = physics.getVelocity()!
      const vel = moveTowardsPositionThrust_vel
      vel.Set(veltmp.x, veltmp.y, veltmp.z)
      let adjust = true
      if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_BRAKING)) {
        // align to target, cause that's where we're going anyway.

        vel.Set(fround(goalPos.x - pos.x), fround(goalPos.y - pos.y), fround(goalPos.z - pos.z))
        if (isNearlyZero(fround(fround(sqr(vel.X) + sqr(vel.Y)) + sqr(vel.Z)))) {
          // we are at target.
          adjust = false
        }
        maxTurnRate = fround(3 * maxTurnRate)
      }
      if (adjust) {
        tryToOrientInThisDirection3D(obj, maxTurnRate, vel)
      }
    }

    if (forwardSpeedDelta !== 0 || thrustAngle !== 0) {
      if (maxForwardSpeed <= 0) {
        maxForwardSpeed = fround(0.01) // In some cases, this is 0, hack for now.  jba.
      }
      const damping = clamp(0, fround(maxAccel / maxForwardSpeed), 1)
      const curVel = physics.getVelocity()!

      const accelVec_X = fround(fround(thrustDir.X * maxAccel) - fround(curVel.x * damping))
      const accelVec_Y = fround(fround(thrustDir.Y * maxAccel) - fround(curVel.y * damping))
      const accelVec_Z = fround(fround(thrustDir.Z * maxAccel) - fround(curVel.z * damping))

      const mass = physics.getMass()

      const force = moveTowardsPositionThrust_force
      force.x = fround(mass * accelVec_X)
      force.y = fround(mass * accelVec_Y)
      force.z = fround(mass * accelVec_Z)

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  getSurfaceHtAtPt(x: number, y: number): number {
    let ht = 0

    const z = getSurfaceHtAtPt_z
    const waterZ = getSurfaceHtAtPt_waterZ
    z.value = waterZ.value = 0
    if (G.TheTerrainLogic!.isUnderwater(x, y, waterZ, z)) {
      ht = fround(ht + waterZ.value)
    } else {
      ht = fround(ht + z.value)
    }

    return ht
  }

  /**
   * take the classic equation:
   *
   *   x = x0 + v*t + 0.5*a*t^2
   *
   * and solve for acceleration.
   */
  calcLiftToUseAtPt(obj: Object, physics: PhysicsBehavior, curZ: number, _surfaceAtPt: number, preferredHeight: number): number {
    const bdt = obj.getBodyModule()!.getDamageState()
    const maxGrossLift = this.getMaxLift(bdt)
    let maxNetLift = fround(maxGrossLift + G.TheWritableGlobalData!.m_gravity) // note that gravity is always negative.
    if (maxNetLift < 0) maxNetLift = 0
    const curVelZ = physics.getVelocity()!.z
    // going down, braking is limited by net lift; going up, braking is limited by gravity
    let maxAccel: number
    if (this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE)) maxAccel = curVelZ < 0 ? fround(2 * maxNetLift) : fround(-2 * maxNetLift)
    else maxAccel = curVelZ < 0 ? maxNetLift : G.TheWritableGlobalData!.m_gravity
    // see how far we need to slow to dead stop, given max braking
    let desiredAccel: number
    const TINY_ACCEL = fround(0.001)
    if (Math.abs(maxAccel) > TINY_ACCEL) {
      const deltaZ = fround(preferredHeight - curZ)
      // calc how far it will take for us to go from cur speed to zero speed, at max accel.
      // Real brakeDist = calcSlowDownDist(curVelZ, 0, maxAccel);
      // in theory, the above is the correct calculation, but in practice,
      // doesn't work in some situations (eg, opening of USA01 map). Why, I dunno.
      // But for now I have gone back to the old, looks-incorrect-to-me-but-works calc. (srj)
      const brakeDist = fround(sqr(curVelZ) / Math.abs(maxAccel))
      if (Math.abs(brakeDist) > Math.abs(deltaZ)) {
        // if the dist-to-accel (or dist-to-brake) is further than the dist-to-go,
        // use the max accel.
        desiredAccel = maxAccel
      } else if (Math.abs(curVelZ) > this.finalTemplate.m_speedLimitZ) {
        // or, if we're going too fast, limit it here.
        desiredAccel = fround(this.finalTemplate.m_speedLimitZ - curVelZ)
      } else {
        // ok, figure out the correct accel to use to get us there at zero.
        //
        // dz = v t + 0.5 a t^2
        //	thus
        // a = 2(dz - v t)/t^2
        //	and
        // t = (-v +- sqrt(v*v + 2*a*dz))/a
        //
        // but if we assume t=1, then
        //	a=2(dz-v)
        // then, plug it back in and see if t is really 1...
        desiredAccel = fround(2 * fround(deltaZ - curVelZ))
      }
    } else {
      desiredAccel = 0
    }
    let liftToUse = fround(desiredAccel - G.TheWritableGlobalData!.m_gravity)
    if (this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE)) {
      // in ultra-accurate mode, we allow cheating.
      const UP_FACTOR = 3
      if (liftToUse > fround(UP_FACTOR * maxGrossLift)) liftToUse = fround(UP_FACTOR * maxGrossLift)
      // srj sez: we used to clip lift to zero here (not allowing neg lift).
      // however, I now think that allowing neg lift in ultra-accurate mode is
      // a good and desirable thing; in particular, it enables jets to complete
      // "short" landings more accurately (previously they sometimes would "float"
      // down, which sucked.) if you need to bump this back to zero, check it carefully...
      else if (liftToUse < -maxGrossLift) liftToUse = -maxGrossLift
    } else {
      if (liftToUse > maxGrossLift) liftToUse = maxGrossLift
      else if (liftToUse < 0) liftToUse = 0
    }

    return liftToUse
  }

  rotateObjAroundLocoPivot(obj: Object, goalPos: Coord3D, maxTurnRate: number, relAngle: Ref<number> | null = null): PhysicsTurningType {
    const angle = obj.getOrientation()
    let offset = this.getTurnPivotOffset()

    let turn: PhysicsTurningType = PhysicsTurningType.TURN_NONE

    if (this.getFlag(Locomotor_LocoFlag.IS_BRAKING)) offset = 0 // When braking we do exact movement towards goal, instead of physics.
    // Rotating about pivot moves the object, and can make us miss our goal, so it is disabled.  jba.
    if (offset !== 0) {
      const radius = obj.getGeometryInfo().getBoundingCircleRadius()
      const turnPointOffset = fround(offset * radius)

      const turnPos = rotateObjAroundLocoPivot_turnPos.set(obj.getPosition()!)
      const dir = obj.getUnitDirectionVector2D()!
      turnPos.x = fround(turnPos.x + fround(dir.x * turnPointOffset))
      turnPos.y = fround(turnPos.y + fround(dir.y * turnPointOffset))
      const dx = fround(goalPos.x - turnPos.x)
      const dy = fround(goalPos.y - turnPos.y)
      // If we are very close to the goal, we twitch due to rounding error.  So just return. jba.
      if (Math.abs(dx) < fround(0.1) && Math.abs(dy) < fround(0.1)) return PhysicsTurningType.TURN_NONE
      const desiredAngle = WWMath.Atan2(dy, dx)
      let amount = stdAngleDiff(desiredAngle, angle)
      if (relAngle) relAngle.value = amount
      if (amount > maxTurnRate) {
        amount = maxTurnRate
        turn = PhysicsTurningType.TURN_POSITIVE
      } else if (amount < -maxTurnRate) {
        amount = -maxTurnRate
        turn = PhysicsTurningType.TURN_NEGATIVE
      } else {
        turn = PhysicsTurningType.TURN_NONE
      }

      /// @todo srj -- there's probably a more efficient & more direct way to do this. find it.
      const mtx = rotateObjAroundLocoPivot_mtx
      const tmp = rotateObjAroundLocoPivot_tmp
      tmp.Make_Identity()
      tmp.Translate(turnPos.x, turnPos.y, 0)
      tmp.In_Place_Pre_Rotate_Z(amount)
      tmp.Translate(-turnPos.x, -turnPos.y, 0)

      mtx.mul(tmp, obj.getTransformMatrix()!)

      obj.setTransformMatrix(mtx)
    } else {
      const desiredAngle = WWMath.Atan2(fround(goalPos.y - obj.getPosition()!.y), fround(goalPos.x - obj.getPosition()!.x))
      let amount = stdAngleDiff(desiredAngle, angle)
      if (relAngle) relAngle.value = amount
      if (amount > maxTurnRate) {
        amount = maxTurnRate
        turn = PhysicsTurningType.TURN_POSITIVE
      } else if (amount < -maxTurnRate) {
        amount = -maxTurnRate
        turn = PhysicsTurningType.TURN_NEGATIVE
      } else {
        turn = PhysicsTurningType.TURN_NONE
      }
      obj.setOrientation(normalizeAngle(fround(angle + amount)))
    }
    return turn
  }

  /**
   * return true if we can maintain the position without being called every frame (eg, we are
   * resting on the ground), false if not (eg, we are hovering or circling)
   *
   * The C++ says so, and does the opposite: true asks to be called every frame.
   */
  handleBehaviorZ(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D): boolean {
    let requiresConstantCalling = true

    // keep the agent aligned on the terrain
    switch (this.finalTemplate.m_behaviorZ) {
      case LocomotorBehaviorZ.Z_NO_Z_MOTIVE_FORCE:
        // nothing to do.
        requiresConstantCalling = false
        break

      case LocomotorBehaviorZ.Z_SEA_LEVEL:
        requiresConstantCalling = true
        if (!obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
          const pos = handleBehaviorZ_pos.set(obj.getPosition()!)
          const waterZ = handleBehaviorZ_waterZ
          waterZ.value = 0
          if (G.TheTerrainLogic!.isUnderwater(pos.x, pos.y, waterZ)) {
            pos.z = waterZ.value
          } else {
            pos.z = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, obj.getLayer())
          }
          obj.setPosition(pos)
        }
        break

      case LocomotorBehaviorZ.Z_FIXED_SURFACE_RELATIVE_HEIGHT:
      case LocomotorBehaviorZ.Z_FIXED_ABSOLUTE_HEIGHT:
        requiresConstantCalling = true
        {
          const pos = handleBehaviorZ_pos.set(obj.getPosition()!)
          const surfaceRel = this.finalTemplate.m_behaviorZ === LocomotorBehaviorZ.Z_FIXED_SURFACE_RELATIVE_HEIGHT
          const surfaceHt = surfaceRel ? this.getSurfaceHtAtPt(pos.x, pos.y) : 0
          pos.z = fround(this.m_preferredHeight + (surfaceRel ? surfaceHt : 0))
          obj.setPosition(pos)
        }
        break

      case LocomotorBehaviorZ.Z_RELATIVE_TO_GROUND_AND_BUILDINGS:
        requiresConstantCalling = true
        {
          // srj sez: use getGroundOrStructureHeight(), because someday it will cache building heights...
          const pos = handleBehaviorZ_pos.set(obj.getPosition()!)
          const surfaceHt = G.ThePartitionManager!.getGroundOrStructureHeight(pos.x, pos.y)

          pos.z = fround(this.m_preferredHeight + surfaceHt)

          obj.setPosition(pos)
        }
        break

      case LocomotorBehaviorZ.Z_SMOOTH_RELATIVE_TO_HIGHEST_LAYER:
        requiresConstantCalling = true
        {
          if (this.m_preferredHeight !== 0 || this.getFlag(Locomotor_LocoFlag.PRECISE_Z_POS)) {
            const pos = handleBehaviorZ_pos.set(obj.getPosition()!)

            // srj sez: if we aren't on the ground, never find the ground layer
            let layerAtDest = obj.getLayer()
            if (layerAtDest === PathfindLayerEnum.LAYER_GROUND) layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(pos)

            const normal = handleBehaviorZ_normal
            const clip = false // return the height, even if off the edge of the bridge proper.
            const surfaceHt = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layerAtDest, normal, clip)

            let preferredHeight = fround(this.m_preferredHeight + surfaceHt)
            if (this.getFlag(Locomotor_LocoFlag.PRECISE_Z_POS)) preferredHeight = goalPos.z

            let delta = fround(preferredHeight - pos.z)
            delta = fround(delta * this.getPreferredHeightDamping())
            preferredHeight = fround(pos.z + delta)

            const liftToUse = this.calcLiftToUseAtPt(obj, physics, pos.z, surfaceHt, preferredHeight)

            if (liftToUse !== 0) {
              const force = handleBehaviorZ_force
              force.x = 0
              force.y = 0
              force.z = fround(liftToUse * physics.getMass())
              physics.applyMotiveForce(force)
            }
          }
        }
        break

      case LocomotorBehaviorZ.Z_SURFACE_RELATIVE_HEIGHT:
      case LocomotorBehaviorZ.Z_ABSOLUTE_HEIGHT:
        requiresConstantCalling = true
        {
          if (this.m_preferredHeight !== 0 || this.getFlag(Locomotor_LocoFlag.PRECISE_Z_POS)) {
            const pos = handleBehaviorZ_pos.set(obj.getPosition()!)

            const surfaceRel = this.finalTemplate.m_behaviorZ === LocomotorBehaviorZ.Z_SURFACE_RELATIVE_HEIGHT
            const surfaceHt = surfaceRel ? this.getSurfaceHtAtPt(pos.x, pos.y) : 0
            let preferredHeight = fround(this.m_preferredHeight + (surfaceRel ? surfaceHt : 0))
            if (this.getFlag(Locomotor_LocoFlag.PRECISE_Z_POS)) preferredHeight = goalPos.z

            let delta = fround(preferredHeight - pos.z)
            delta = fround(delta * this.getPreferredHeightDamping())
            preferredHeight = fround(pos.z + delta)

            const liftToUse = this.calcLiftToUseAtPt(obj, physics, pos.z, surfaceHt, preferredHeight)

            if (liftToUse !== 0) {
              const force = handleBehaviorZ_force
              force.x = 0
              force.y = 0
              force.z = fround(liftToUse * physics.getMass())
              physics.applyMotiveForce(force)
            }
          }
        }
        break
    }

    return requiresConstantCalling
  }

  moveTowardsPositionOther(obj: Object, physics: PhysicsBehavior, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void {
    const bdt = obj.getBodyModule()!.getDamageState()
    const maxAcceleration = this.getMaxAcceleration(bdt)

    // sanity, we cannot use desired speed that is greater than our max speed we are capable of moving at
    const maxSpeed = this.getMaxSpeedForCondition(bdt)
    if (desiredSpeed > maxSpeed) desiredSpeed = maxSpeed

    let goalSpeed = desiredSpeed
    const actualSpeed = physics.getForwardSpeed2D()

    // Locomotion for other things, ie don't know what it is jba :)
    //
    // Orient toward goal position
    // exception: if very close (ie, we could get there in 2 frames or less),
    // and ULTRA_ACCURATE, just slide into place
    //
    const pos = obj.getPosition()!
    const dirToApplyForce = moveTowardsPositionOther_dirToApplyForce.set(obj.getUnitDirectionVector2D()!)

    if (
      this.getFlag(Locomotor_LocoFlag.ULTRA_ACCURATE) &&
      Math.abs(fround(goalPos.y - pos.y)) <= fround(goalSpeed * this.finalTemplate.m_ultraAccurateSlideIntoPlaceFactor) &&
      Math.abs(fround(goalPos.x - pos.x)) <= fround(goalSpeed * this.finalTemplate.m_ultraAccurateSlideIntoPlaceFactor)
    ) {
      // don't turn, just slide in the right direction
      physics.setTurning(PhysicsTurningType.TURN_NONE)
      dirToApplyForce.x = fround(goalPos.x - pos.x)
      dirToApplyForce.y = fround(goalPos.y - pos.y)
      dirToApplyForce.z = 0
      dirToApplyForce.normalize()
    } else {
      const rotating = this.rotateTowardsPosition(obj, goalPos)
      physics.setTurning(rotating)
    }

    if (!this.getFlag(Locomotor_LocoFlag.NO_SLOW_DOWN_AS_APPROACHING_DEST)) {
      const slowDownDist = calcSlowDownDist(actualSpeed, this.finalTemplate.m_minSpeed, this.getBraking())
      if (onPathDistToGoal < slowDownDist) {
        goalSpeed = this.finalTemplate.m_minSpeed
      }
    }

    //
    // Maintain goal speed
    //
    const speedDelta = fround(goalSpeed - actualSpeed)
    if (speedDelta !== 0) {
      const mass = physics.getMass()
      const acceleration = speedDelta > 0 ? maxAcceleration : -this.getBraking()
      let accelForce = fround(mass * acceleration)

      //
      // don't accelerate/brake more than necessary. do a quick calc to
      // see how much force we really need to achieve our goal speed...
      //
      const maxForceNeeded = fround(mass * speedDelta)
      if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

      const force = moveTowardsPositionOther_force
      force.x = fround(accelForce * dirToApplyForce.x)
      force.y = fround(accelForce * dirToApplyForce.y)
      force.z = 0

      // apply forces to object
      physics.applyMotiveForce(force)
    }
  }

  /**
   * Kill any current (2D) velocity (but stay at current position, or as close as possible)
   *
   * As with handleBehaviorZ, true asks to be called every frame, whatever the comment of the C++ says.
   */
  locoUpdate_maintainCurrentPosition(obj: Object | null): boolean {
    obj = obj!
    if (!this.getFlag(Locomotor_LocoFlag.MAINTAIN_POS_IS_VALID)) {
      this.m_maintainPos.set(obj.getPosition()!)
      this.setFlag(Locomotor_LocoFlag.MAINTAIN_POS_IS_VALID, true)
    }

    this.m_donutTimer = donutTime()
    this.setFlag(Locomotor_LocoFlag.IS_BRAKING, false)
    const physics = obj.getPhysics()
    if (physics === null) return true

    let requiresConstantCalling = true // assume the worst.
    switch (this.finalTemplate.m_appearance) {
      case LocomotorAppearance.LOCO_THRUST:
        this.maintainCurrentPositionThrust(obj, physics)
        requiresConstantCalling = true
        break
      case LocomotorAppearance.LOCO_LEGS_TWO:
        this.maintainCurrentPositionLegs(obj, physics)
        requiresConstantCalling = false
        break
      case LocomotorAppearance.LOCO_CLIMBER:
        this.maintainCurrentPositionLegs(obj, physics)
        requiresConstantCalling = false
        break
      case LocomotorAppearance.LOCO_WHEELS_FOUR:
      case LocomotorAppearance.LOCO_MOTORCYCLE:
        this.maintainCurrentPositionWheels(obj, physics)
        requiresConstantCalling = false
        break
      case LocomotorAppearance.LOCO_TREADS:
        this.maintainCurrentPositionTreads(obj, physics)
        requiresConstantCalling = false
        break
      case LocomotorAppearance.LOCO_HOVER:
        this.maintainCurrentPositionHover(obj, physics)
        requiresConstantCalling = true
        break
      case LocomotorAppearance.LOCO_WINGS:
        this.maintainCurrentPositionWings(obj, physics)
        requiresConstantCalling = true
        break
      case LocomotorAppearance.LOCO_OTHER:
      default:
        this.maintainCurrentPositionOther(obj, physics)
        requiresConstantCalling = true
        break
    }

    // but we do need to do this even if not moving, for hovering/Thrusting things.
    if (this.handleBehaviorZ(obj, physics, this.m_maintainPos)) requiresConstantCalling = true

    return requiresConstantCalling
  }

  maintainCurrentPositionThrust(obj: Object, physics: PhysicsBehavior): void {
    /// @todo srj -- should these also use the "circling radius" stuff, like wings?
    this.moveTowardsPositionThrust(obj, physics, this.m_maintainPos, 0, this.getMinSpeed())
  }

  maintainCurrentPositionWings(obj: Object, physics: PhysicsBehavior): void {
    physics.setTurning(PhysicsTurningType.TURN_NONE)
    // no need to stop something that isn't moving (or is just sitting on the ground)
    if (physics.isMotive() && obj.isAboveTerrain()) {
      // aim for the spot on the opposite side of the circle.
      const bdt = obj.getBodyModule()!.getDamageState()
      let turnRadius = this.finalTemplate.m_circlingRadius
      if (turnRadius === 0) turnRadius = this.calcMinTurnRadius(bdt, null)

      // find the direction towards our "maintain pos"
      const pos = obj.getPosition()!
      const dx = fround(this.m_maintainPos.x - pos.x)
      const dy = fround(this.m_maintainPos.y - pos.y)
      let angleTowardMaintainPos = isNearlyZero(dx) && isNearlyZero(dy) ? obj.getOrientation() : WWMath.Atan2(dy, dx)

      let aimDir = fround(PI - fround(PI / 8))
      if (turnRadius < 0) {
        turnRadius = -turnRadius
        aimDir = -aimDir
      }
      angleTowardMaintainPos = fround(angleTowardMaintainPos + aimDir)

      // project a spot "radius" dist away from it, in that dir
      const desiredPos = maintainCurrentPositionWings_desiredPos.set(this.m_maintainPos)
      desiredPos.x = fround(desiredPos.x + fround(Cos(angleTowardMaintainPos) * turnRadius))
      desiredPos.y = fround(desiredPos.y + fround(Sin(angleTowardMaintainPos) * turnRadius))
      this.moveTowardsPositionWings(obj, physics, desiredPos, 0, this.finalTemplate.m_minSpeed)
    }
  }

  maintainCurrentPositionHover(obj: Object, physics: PhysicsBehavior): void {
    physics.setTurning(PhysicsTurningType.TURN_NONE)
    // no need to stop something that isn't moving.
    if (physics.isMotive()) {
      const bdt = obj.getBodyModule()!.getDamageState()
      const maxAcceleration = this.getMaxAcceleration(bdt)
      const actualSpeed = physics.getForwardSpeed2D()
      //
      // Stop
      //
      const minSpeed = Math.max(fround(1e-10), this.finalTemplate.m_minSpeed)
      const speedDelta = fround(minSpeed - actualSpeed)
      if (Math.abs(speedDelta) > minSpeed) {
        const mass = physics.getMass()
        const acceleration = speedDelta > 0 ? maxAcceleration : -this.getBraking()
        let accelForce = fround(mass * acceleration)

        //
        // don't accelerate/brake more than necessary. do a quick calc to
        // see how much force we really need to achieve our goal speed...
        //
        const maxForceNeeded = fround(mass * speedDelta)
        if (Math.abs(accelForce) > Math.abs(maxForceNeeded)) accelForce = maxForceNeeded

        const dir = obj.getUnitDirectionVector2D()!

        const force = maintainCurrentPositionHover_force
        force.x = fround(accelForce * dir.x)
        force.y = fround(accelForce * dir.y)
        force.z = 0

        // apply forces to object
        physics.applyMotiveForce(force)
      }
    }
  }

  maintainCurrentPositionOther(_obj: Object, physics: PhysicsBehavior): void {
    physics.setTurning(PhysicsTurningType.TURN_NONE)
    // no need to stop something that isn't moving.
    if (physics.isMotive()) {
      physics.scrubVelocity2D(0) // stop.
    }
  }

  maintainCurrentPositionLegs(obj: Object, physics: PhysicsBehavior): void { this.maintainCurrentPositionOther(obj, physics) }
  maintainCurrentPositionWheels(obj: Object, physics: PhysicsBehavior): void { this.maintainCurrentPositionOther(obj, physics) }
  maintainCurrentPositionTreads(obj: Object, physics: PhysicsBehavior): void { this.maintainCurrentPositionOther(obj, physics) }
}

/**
 * The "store" used to hold all the LocomotorTemplates in existence. This is usually used when creating
 * an Object, but can be used at any time after that. (It is explicitly
 * OK to swap an Object's Locomotor out at any given time.)
 */
export class LocomotorStore extends SubsystemInterface {
  /** Its two walks do the same to each template, so their order does not matter. */
  m_locomotorTemplates: Map<NameKeyType, LocomotorTemplate> = new Map()

  override destroy(): void {
    // delete all the templates, then clear out the table.
    for (const it of this.m_locomotorTemplates.values()) {
      it.destroy()
    }

    this.m_locomotorTemplates.clear()
    super.destroy()
  }

  override init(): void {}

  override update(): void {}

  override reset(): void {
    // cleanup overrides.
    for (const [key, it] of this.m_locomotorTemplates) {
      const locoTemp = it.deleteOverrides()
      if (!locoTemp) {
        this.m_locomotorTemplates.delete(key)
      }
    }
  }

  /** Find the LocomotorTemplate with the given name. If no such LocomotorTemplate exists, return null. */
  findLocomotorTemplate(namekey: NameKeyType): LocomotorTemplate | null {
    if (namekey === NameKeyType.NAMEKEY_INVALID) return null

    return this.m_locomotorTemplates.get(namekey) ?? null
  }

  newLocomotor(tmpl: LocomotorTemplate | null): Locomotor {
    return new Locomotor(tmpl) // my, that was easy
  }

  /** locoTemplate is who we're overriding */
  newOverride(locoTemplate: LocomotorTemplate | null): LocomotorTemplate | null {
    if (locoTemplate === null) return null

    // allocate new template
    const newTemplate = new LocomotorTemplate()

    // copy data from final override to 'newTemplate' as a set of initial default values
    globalThis.Object.assign(newTemplate, locoTemplate)
    locoTemplate.setNextOverride(newTemplate)

    newTemplate.markAsOverride()

    // return the newly created override for us to set values with etc
    return newTemplate
  }

  static parseLocomotorTemplateDefinition(ini: INI): void {
    if (!G.TheLocomotorStore) throw new Error('INI_INVALID_DATA')

    let isOverride = false
    // read the Locomotor name
    const token = ini.getNextToken()
    const namekey = NAMEKEY(token)

    let loco = G.TheLocomotorStore.findLocomotorTemplate(namekey)
    if (loco) {
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        loco = G.TheLocomotorStore.newOverride(loco.friend_getFinalOverride())!
      }
      isOverride = true
    } else {
      loco = new LocomotorTemplate()
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
        loco.markAsOverride()
      }
    }

    loco.friend_setName(token)
    ini.initFromINI(loco, loco.getFieldParse())
    loco.validate()

    // if this is an override, then we want the pointer on the existing named locomotor to point us
    // to the override, so don't add it to the map.
    if (!isOverride) G.TheLocomotorStore.m_locomotorTemplates.set(namekey, loco)
  }
}

/** INI::parseLocomotorTemplateDefinition */
theTypeTable.Locomotor = LocomotorStore.parseLocomotorTemplateDefinition
