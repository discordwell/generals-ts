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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Locomotor.h. Take this line away when the file is translated.

import { BodyDamageType, Coord3D, type FieldParse, INI, LocomotorAppearance, LocomotorBehaviorZ, LocomotorPriority, Locomotor_LocoFlag, NameKeyType, Object, Overridable, PhysicsBehavior, PhysicsTurningType, type Ref, Snapshot, SubsystemInterface, Xfer, blank, untranslated } from './all.ts'

export class LocomotorTemplate extends Overridable {
  m_name: string = ''
  m_surfaces: number = 0
  m_maxSpeed: number = 0
  m_maxSpeedDamaged: number = 0
  m_minSpeed: number = 0
  m_maxTurnRate: number = 0
  m_maxTurnRateDamaged: number = 0
  m_acceleration: number = 0
  m_accelerationDamaged: number = 0
  m_lift: number = 0
  m_liftDamaged: number = 0
  m_braking: number = 0
  m_minTurnSpeed: number = 0
  m_preferredHeight: number = 0
  m_preferredHeightDamping: number = 0
  m_circlingRadius: number = 0
  m_speedLimitZ: number = 0
  m_extra2DFriction: number = 0
  m_maxThrustAngle: number = 0
  m_behaviorZ: LocomotorBehaviorZ = 0 as LocomotorBehaviorZ
  m_appearance: LocomotorAppearance = 0 as LocomotorAppearance
  m_movePriority: LocomotorPriority = 0 as LocomotorPriority
  m_accelPitchLimit: number = 0
  m_decelPitchLimit: number = 0
  m_bounceKick: number = 0
  m_pitchStiffness: number = 0
  m_rollStiffness: number = 0
  m_pitchDamping: number = 0
  m_rollDamping: number = 0
  m_pitchByZVelCoef: number = 0
  m_thrustRoll: number = 0
  m_wobbleRate: number = 0
  m_minWobble: number = 0
  m_maxWobble: number = 0
  m_forwardVelCoef: number = 0
  m_lateralVelCoef: number = 0
  m_forwardAccelCoef: number = 0
  m_lateralAccelCoef: number = 0
  m_uniformAxialDamping: number = 0
  m_turnPivotOffset: number = 0
  m_airborneTargetingHeight: number = 0
  m_closeEnoughDist: number = 0
  m_isCloseEnoughDist3D: boolean = false
  m_ultraAccurateSlideIntoPlaceFactor: number = 0
  m_locomotorWorksWhenDead: boolean = false
  m_allowMotiveForceWhileAirborne: boolean = false
  m_apply2DFrictionWhenAirborne: boolean = false
  m_downhillOnly: boolean = false
  m_stickToGround: boolean = false
  m_canMoveBackward: boolean = false
  m_hasSuspension: boolean = false
  m_maximumWheelExtension: number = 0
  m_maximumWheelCompression: number = 0
  m_wheelTurnAngle: number = 0
  m_wanderWidthFactor: number = 0
  m_wanderLengthFactor: number = 0
  m_wanderAboutPointRadius: number = 0
  m_rudderCorrectionDegree: number = 0
  m_rudderCorrectionRate: number = 0
  m_elevatorCorrectionDegree: number = 0
  m_elevatorCorrectionRate: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('LocomotorTemplate::~LocomotorTemplate') }
  getFieldParse(): FieldParse | null { return untranslated('LocomotorTemplate::getFieldParse') }
  friend_setName(n: string): void { return untranslated('LocomotorTemplate::friend_setName') }
  validate(): void { return untranslated('LocomotorTemplate::validate') }
}

export class Locomotor extends Snapshot {
  m_template: LocomotorTemplate | null = null
  m_maintainPos: Coord3D = blank(() => new Coord3D())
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
  m_donutTimer: number = 0
  /** The C++ has others: (const Locomotor &) */
  constructor(tmpl: LocomotorTemplate | null) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Locomotor::Locomotor') }
  override destroy(): void { return untranslated('Locomotor::~Locomotor') }
  setPhysicsOptions(obj: Object | null): void { return untranslated('Locomotor::setPhysicsOptions') }
  locoUpdate_moveTowardsPosition(obj: Object | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number, blocked: Ref<boolean> | null): void { return untranslated('Locomotor::locoUpdate_moveTowardsPosition') }
  locoUpdate_moveTowardsAngle(obj: Object | null, angle: number): void { return untranslated('Locomotor::locoUpdate_moveTowardsAngle') }
  locoUpdate_maintainCurrentPosition(obj: Object | null): boolean { return untranslated('Locomotor::locoUpdate_maintainCurrentPosition') }
  getMaxSpeedForCondition(condition: BodyDamageType): number { return untranslated('Locomotor::getMaxSpeedForCondition') }
  getMaxTurnRate(condition: BodyDamageType): number { return untranslated('Locomotor::getMaxTurnRate') }
  getMaxAcceleration(condition: BodyDamageType): number { return untranslated('Locomotor::getMaxAcceleration') }
  getMaxLift(condition: BodyDamageType): number { return untranslated('Locomotor::getMaxLift') }
  getBraking(): number { return untranslated('Locomotor::getBraking') }
  getPreferredHeight(): number { return untranslated('Locomotor::getPreferredHeight') }
  restorePreferredHeightFromTemplate(): void { return untranslated('Locomotor::restorePreferredHeightFromTemplate') }
  getPreferredHeightDamping(): number { return untranslated('Locomotor::getPreferredHeightDamping') }
  getAppearance(): LocomotorAppearance { return untranslated('Locomotor::getAppearance') }
  getMovePriority(): LocomotorPriority { return untranslated('Locomotor::getMovePriority') }
  getLegalSurfaces(): number { return untranslated('Locomotor::getLegalSurfaces') }
  getTemplateName(): string { return untranslated('Locomotor::getTemplateName') }
  getMinSpeed(): number { return untranslated('Locomotor::getMinSpeed') }
  getAccelPitchLimit(): number { return untranslated('Locomotor::getAccelPitchLimit') }
  getDecelPitchLimit(): number { return untranslated('Locomotor::getDecelPitchLimit') }
  getBounceKick(): number { return untranslated('Locomotor::getBounceKick') }
  getPitchStiffness(): number { return untranslated('Locomotor::getPitchStiffness') }
  getRollStiffness(): number { return untranslated('Locomotor::getRollStiffness') }
  getPitchDamping(): number { return untranslated('Locomotor::getPitchDamping') }
  getRollDamping(): number { return untranslated('Locomotor::getRollDamping') }
  getPitchByZVelCoef(): number { return untranslated('Locomotor::getPitchByZVelCoef') }
  getThrustRoll(): number { return untranslated('Locomotor::getThrustRoll') }
  getWobbleRate(): number { return untranslated('Locomotor::getWobbleRate') }
  getMaxWobble(): number { return untranslated('Locomotor::getMaxWobble') }
  getMinWobble(): number { return untranslated('Locomotor::getMinWobble') }
  getForwardVelCoef(): number { return untranslated('Locomotor::getForwardVelCoef') }
  getLateralVelCoef(): number { return untranslated('Locomotor::getLateralVelCoef') }
  getForwardAccelCoef(): number { return untranslated('Locomotor::getForwardAccelCoef') }
  getLateralAccelCoef(): number { return untranslated('Locomotor::getLateralAccelCoef') }
  getUniformAxialDamping(): number { return untranslated('Locomotor::getUniformAxialDamping') }
  getTurnPivotOffset(): number { return untranslated('Locomotor::getTurnPivotOffset') }
  getApply2DFrictionWhenAirborne(): boolean { return untranslated('Locomotor::getApply2DFrictionWhenAirborne') }
  getIsDownhillOnly(): boolean { return untranslated('Locomotor::getIsDownhillOnly') }
  getAllowMotiveForceWhileAirborne(): boolean { return untranslated('Locomotor::getAllowMotiveForceWhileAirborne') }
  getAirborneTargetingHeight(): number { return untranslated('Locomotor::getAirborneTargetingHeight') }
  getLocomotorWorksWhenDead(): boolean { return untranslated('Locomotor::getLocomotorWorksWhenDead') }
  getStickToGround(): boolean { return untranslated('Locomotor::getStickToGround') }
  getCloseEnoughDist(): number { return untranslated('Locomotor::getCloseEnoughDist') }
  isCloseEnoughDist3D(): boolean { return untranslated('Locomotor::isCloseEnoughDist3D') }
  hasSuspension(): boolean { return untranslated('Locomotor::hasSuspension') }
  canMoveBackwards(): boolean { return untranslated('Locomotor::canMoveBackwards') }
  getMaxWheelExtension(): number { return untranslated('Locomotor::getMaxWheelExtension') }
  getMaxWheelCompression(): number { return untranslated('Locomotor::getMaxWheelCompression') }
  getWheelTurnAngle(): number { return untranslated('Locomotor::getWheelTurnAngle') }
  getRudderCorrectionDegree(): number { return untranslated('Locomotor::getRudderCorrectionDegree') }
  getRudderCorrectionRate(): number { return untranslated('Locomotor::getRudderCorrectionRate') }
  getElevatorCorrectionDegree(): number { return untranslated('Locomotor::getElevatorCorrectionDegree') }
  getElevatorCorrectionRate(): number { return untranslated('Locomotor::getElevatorCorrectionRate') }
  getWanderWidthFactor(): number { return untranslated('Locomotor::getWanderWidthFactor') }
  getWanderAboutPointRadius(): number { return untranslated('Locomotor::getWanderAboutPointRadius') }
  calcMinTurnRadius(condition: BodyDamageType, timeToTravelThatDist: Ref<number> | null): number { return untranslated('Locomotor::calcMinTurnRadius') }
  setMaxLift(lift: number): void { return untranslated('Locomotor::setMaxLift') }
  setMaxSpeed(speed: number): void { return untranslated('Locomotor::setMaxSpeed') }
  setMaxAcceleration(accel: number): void { return untranslated('Locomotor::setMaxAcceleration') }
  setMaxBraking(braking: number): void { return untranslated('Locomotor::setMaxBraking') }
  setMaxTurnRate(turn: number): void { return untranslated('Locomotor::setMaxTurnRate') }
  setAllowInvalidPosition(allow: boolean): void { return untranslated('Locomotor::setAllowInvalidPosition') }
  setCloseEnoughDist(dist: number): void { return untranslated('Locomotor::setCloseEnoughDist') }
  setCloseEnoughDist3D(setting: boolean): void { return untranslated('Locomotor::setCloseEnoughDist3D') }
  isInvalidPositionAllowed(): boolean { return untranslated('Locomotor::isInvalidPositionAllowed') }
  setPreferredHeight(height: number): void { return untranslated('Locomotor::setPreferredHeight') }
  setUsePreciseZPos(u: boolean): void { return untranslated('Locomotor::setUsePreciseZPos') }
  setNoSlowDownAsApproachingDest(u: boolean): void { return untranslated('Locomotor::setNoSlowDownAsApproachingDest') }
  setUltraAccurate(u: boolean): void { return untranslated('Locomotor::setUltraAccurate') }
  isUltraAccurate(): boolean { return untranslated('Locomotor::isUltraAccurate') }
  isMovingBackwards(): boolean { return untranslated('Locomotor::isMovingBackwards') }
  startMove(): void { return untranslated('Locomotor::startMove') }
  moveTowardsPositionLegs(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionLegs') }
  moveTowardsPositionLegsWander(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionLegsWander') }
  moveTowardsPositionClimb(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionClimb') }
  moveTowardsPositionWheels(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionWheels') }
  moveTowardsPositionTreads(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionTreads') }
  moveTowardsPositionOther(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionOther') }
  moveTowardsPositionHover(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionHover') }
  moveTowardsPositionThrust(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionThrust') }
  moveTowardsPositionWings(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D, onPathDistToGoal: number, desiredSpeed: number): void { return untranslated('Locomotor::moveTowardsPositionWings') }
  maintainCurrentPositionThrust(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionThrust') }
  maintainCurrentPositionOther(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionOther') }
  maintainCurrentPositionLegs(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionLegs') }
  maintainCurrentPositionWheels(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionWheels') }
  maintainCurrentPositionTreads(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionTreads') }
  maintainCurrentPositionHover(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionHover') }
  maintainCurrentPositionWings(obj: Object | null, physics: PhysicsBehavior | null): void { return untranslated('Locomotor::maintainCurrentPositionWings') }
  rotateTowardsPosition(obj: Object | null, goalPos: Coord3D, relAngle?: Ref<number> | null): PhysicsTurningType { return untranslated('Locomotor::rotateTowardsPosition') }
  handleBehaviorZ(obj: Object | null, physics: PhysicsBehavior | null, goalPos: Coord3D): boolean { return untranslated('Locomotor::handleBehaviorZ') }
  rotateObjAroundLocoPivot(obj: Object | null, goalPos: Coord3D, maxTurnRate: number, relAngle?: Ref<number> | null): PhysicsTurningType { return untranslated('Locomotor::rotateObjAroundLocoPivot') }
  getSurfaceHtAtPt(x: number, y: number): number { return untranslated('Locomotor::getSurfaceHtAtPt') }
  calcLiftToUseAtPt(obj: Object | null, physics: PhysicsBehavior | null, curZ: number, surfaceAtPt: number, preferredHeight: number): number { return untranslated('Locomotor::calcLiftToUseAtPt') }
  fixInvalidPosition(obj: Object | null, physics: PhysicsBehavior | null): boolean { return untranslated('Locomotor::fixInvalidPosition') }
  override crc(xfer: Xfer | null): void { return untranslated('Locomotor::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Locomotor::xfer') }
  override loadPostProcess(): void { return untranslated('Locomotor::loadPostProcess') }
  set(that: Locomotor): Locomotor { return untranslated('Locomotor::operator=') }
  getFlag(f: Locomotor_LocoFlag): boolean { return untranslated('Locomotor::getFlag') }
  setFlag(f: Locomotor_LocoFlag, b: boolean): void { return untranslated('Locomotor::setFlag') }
}

export class LocomotorStore extends SubsystemInterface {
  m_locomotorTemplates: Map<NameKeyType, LocomotorTemplate | null> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('LocomotorStore::~LocomotorStore') }
  override init(): void { return untranslated('LocomotorStore::init') }
  override reset(): void { return untranslated('LocomotorStore::reset') }
  override update(): void { return untranslated('LocomotorStore::update') }
  findLocomotorTemplate(namekey: NameKeyType): LocomotorTemplate | null { return untranslated('LocomotorStore::findLocomotorTemplate') }
  newLocomotor(tmpl: LocomotorTemplate | null): Locomotor | null { return untranslated('LocomotorStore::newLocomotor') }
  newOverride(locoTemplate: LocomotorTemplate | null): LocomotorTemplate | null { return untranslated('LocomotorStore::newOverride') }
  static parseLocomotorTemplateDefinition(ini: INI | null): void { return untranslated('LocomotorStore::parseLocomotorTemplateDefinition') }
}
