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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/PhysicsUpdate.h. Take this line away when the file is translated.

import { type AudioEventRTS, CollideModuleInterface, Coord3D, DisabledMaskType, type DynamicAudioEventRTS, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, PhysicsBehavior_PhysicsFlagsType, PhysicsTurningType, ProjectileUpdateInterface, SleepyUpdatePhase, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class PhysicsBehaviorModuleData extends UpdateModuleData {
  m_mass: number = 0
  m_shockResistance: number = 0
  m_shockMaxYaw: number = 0
  m_shockMaxPitch: number = 0
  m_shockMaxRoll: number = 0
  m_forwardFriction: number = 0
  m_lateralFriction: number = 0
  m_ZFriction: number = 0
  m_aerodynamicFriction: number = 0
  m_centerOfMassOffset: number = 0
  m_killWhenRestingOnGround: boolean = false
  m_allowBouncing: boolean = false
  m_allowCollideForce: boolean = false
  m_minFallSpeedForDamage: number = 0
  m_fallHeightDamageFactor: number = 0
  m_pitchRollYawFactor: number = 0
  m_vehicleCrashesIntoBuildingWeaponTemplate: WeaponTemplate | null = null
  m_vehicleCrashesIntoNonBuildingWeaponTemplate: WeaponTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('PhysicsBehaviorModuleData::buildFieldParse') }
}

export class PhysicsBehavior extends UpdateModule implements CollideModuleInterface {
  m_yawRate: number = 0
  m_rollRate: number = 0
  m_pitchRate: number = 0
  m_bounceSound: DynamicAudioEventRTS | null = null
  m_accel: Coord3D = blank(() => new Coord3D())
  m_prevAccel: Coord3D = blank(() => new Coord3D())
  m_vel: Coord3D = blank(() => new Coord3D())
  m_turning: PhysicsTurningType = 0 as PhysicsTurningType
  m_ignoreCollisionsWith: ObjectID = 0 as ObjectID
  m_flags: number = 0
  m_mass: number = 0
  m_currentOverlap: ObjectID = 0 as ObjectID
  m_previousOverlap: ObjectID = 0 as ObjectID
  m_lastCollidee: ObjectID = 0 as ObjectID
  m_motiveForceExpires: number = 0
  m_extraBounciness: number = 0
  m_extraFriction: number = 0
  m_pui: ProjectileUpdateInterface | null = null
  m_velMag: number = 0
  m_originalAllowBounce: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('PhysicsBehavior::PhysicsBehavior') }
  override destroy(): void { return untranslated('PhysicsBehavior::~PhysicsBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('PhysicsBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('PhysicsBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('PhysicsBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PhysicsBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('PhysicsBehavior::loadPostProcess') }
  getPhysicsBehaviorModuleData(): PhysicsBehaviorModuleData | null { return untranslated('PhysicsBehavior::getPhysicsBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('PhysicsBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('PhysicsBehavior::getInterfaceMask') }
  override onObjectCreated(): void { return untranslated('PhysicsBehavior::onObjectCreated') }
  override getCollide(): CollideModuleInterface | null { return untranslated('PhysicsBehavior::getCollide') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('PhysicsBehavior::onCollide') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('PhysicsBehavior::wouldLikeToCollideWith') }
  isCarBombCrateCollide(): boolean { return untranslated('PhysicsBehavior::isCarBombCrateCollide') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('PhysicsBehavior::isHijackedVehicleCrateCollide') }
  isRailroad(): boolean { return untranslated('PhysicsBehavior::isRailroad') }
  isSalvageCrateCollide(): boolean { return untranslated('PhysicsBehavior::isSalvageCrateCollide') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('PhysicsBehavior::isSabotageBuildingCrateCollide') }
  override update(): UpdateSleepTime { return untranslated('PhysicsBehavior::update') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('PhysicsBehavior::getDisabledTypesToProcess') }
  applyForce(force: Coord3D | null): void { return untranslated('PhysicsBehavior::applyForce') }
  applyShock(force: Coord3D | null): void { return untranslated('PhysicsBehavior::applyShock') }
  applyRandomRotation(): void { return untranslated('PhysicsBehavior::applyRandomRotation') }
  addVelocityTo(vel: Coord3D | null): void { return untranslated('PhysicsBehavior::addVelocityTo') }
  applyMotiveForce(force: Coord3D | null): void { return untranslated('PhysicsBehavior::applyMotiveForce') }
  clearAcceleration(): void { return untranslated('PhysicsBehavior::clearAcceleration') }
  transferVelocityTo(that: PhysicsBehavior | null): void { return untranslated('PhysicsBehavior::transferVelocityTo') }
  setAngles(yaw: number, pitch: number, roll: number): void { return untranslated('PhysicsBehavior::setAngles') }
  getMass(): number { return untranslated('PhysicsBehavior::getMass') }
  setMass(mass: number): void { return untranslated('PhysicsBehavior::setMass') }
  getCenterOfMassOffset(): number { return untranslated('PhysicsBehavior::getCenterOfMassOffset') }
  getAcceleration(): Coord3D | null { return untranslated('PhysicsBehavior::getAcceleration') }
  getVelocity(): Coord3D | null { return untranslated('PhysicsBehavior::getVelocity') }
  getVelocityMagnitude(): number { return untranslated('PhysicsBehavior::getVelocityMagnitude') }
  getForwardSpeed2D(): number { return untranslated('PhysicsBehavior::getForwardSpeed2D') }
  getForwardSpeed3D(): number { return untranslated('PhysicsBehavior::getForwardSpeed3D') }
  getCurrentOverlap(): ObjectID { return untranslated('PhysicsBehavior::getCurrentOverlap') }
  getPreviousOverlap(): ObjectID { return untranslated('PhysicsBehavior::getPreviousOverlap') }
  getLastCollidee(): ObjectID { return untranslated('PhysicsBehavior::getLastCollidee') }
  isCurrentlyOverlapped(obj: Object | null): boolean { return untranslated('PhysicsBehavior::isCurrentlyOverlapped') }
  wasPreviouslyOverlapped(obj: Object | null): boolean { return untranslated('PhysicsBehavior::wasPreviouslyOverlapped') }
  addOverlap(obj: Object | null): void { return untranslated('PhysicsBehavior::addOverlap') }
  isMotive(): boolean { return untranslated('PhysicsBehavior::isMotive') }
  getTurning(): PhysicsTurningType { return untranslated('PhysicsBehavior::getTurning') }
  setTurning(turning: PhysicsTurningType): void { return untranslated('PhysicsBehavior::setTurning') }
  scrubVelocity2D(desiredVelocity: number): void { return untranslated('PhysicsBehavior::scrubVelocity2D') }
  scrubVelocityZ(desiredVelocity: number): void { return untranslated('PhysicsBehavior::scrubVelocityZ') }
  setPitchRate(pitch: number): void { return untranslated('PhysicsBehavior::setPitchRate') }
  setRollRate(roll: number): void { return untranslated('PhysicsBehavior::setRollRate') }
  setYawRate(yaw: number): void { return untranslated('PhysicsBehavior::setYawRate') }
  setAllowToFall(allow: boolean): void { return untranslated('PhysicsBehavior::setAllowToFall') }
  setStickToGround(allow: boolean): void { return untranslated('PhysicsBehavior::setStickToGround') }
  setAllowBouncing(allow: boolean): void { return untranslated('PhysicsBehavior::setAllowBouncing') }
  setAllowCollideForce(allow: boolean): void { return untranslated('PhysicsBehavior::setAllowCollideForce') }
  setAllowAirborneFriction(allow: boolean): void { return untranslated('PhysicsBehavior::setAllowAirborneFriction') }
  setImmuneToFallingDamage(allow: boolean): void { return untranslated('PhysicsBehavior::setImmuneToFallingDamage') }
  setStunned(allow: boolean): void { return untranslated('PhysicsBehavior::setStunned') }
  getAllowToFall(): boolean { return untranslated('PhysicsBehavior::getAllowToFall') }
  setIsInFreeFall(allow: boolean): void { return untranslated('PhysicsBehavior::setIsInFreeFall') }
  getIsInFreeFall(): boolean { return untranslated('PhysicsBehavior::getIsInFreeFall') }
  getIsStunned(): boolean { return untranslated('PhysicsBehavior::getIsStunned') }
  setExtraBounciness(b: number): void { return untranslated('PhysicsBehavior::setExtraBounciness') }
  setExtraFriction(b: number): void { return untranslated('PhysicsBehavior::setExtraFriction') }
  setBounceSound(bounceSound: AudioEventRTS | null): void { return untranslated('PhysicsBehavior::setBounceSound') }
  getBounceSound(): AudioEventRTS | null { return untranslated('PhysicsBehavior::getBounceSound') }
  resetDynamicPhysics(): void { return untranslated('PhysicsBehavior::resetDynamicPhysics') }
  setIgnoreCollisionsWith(obj: Object | null): void { return untranslated('PhysicsBehavior::setIgnoreCollisionsWith') }
  isIgnoringCollisionsWith(id: ObjectID): boolean { return untranslated('PhysicsBehavior::isIgnoringCollisionsWith') }
  getAllowCollideForce(): boolean { return untranslated('PhysicsBehavior::getAllowCollideForce') }
  override getUpdatePhase(): SleepyUpdatePhase { return untranslated('PhysicsBehavior::getUpdatePhase') }
  getAerodynamicFriction(): number { return untranslated('PhysicsBehavior::getAerodynamicFriction') }
  getForwardFriction(): number { return untranslated('PhysicsBehavior::getForwardFriction') }
  getLateralFriction(): number { return untranslated('PhysicsBehavior::getLateralFriction') }
  getZFriction(): number { return untranslated('PhysicsBehavior::getZFriction') }
  applyGravitationalForces(): void { return untranslated('PhysicsBehavior::applyGravitationalForces') }
  applyFrictionalForces(): void { return untranslated('PhysicsBehavior::applyFrictionalForces') }
  handleBounce(oldZ: number, newZ: number, groundZ: number, bounceForce: Coord3D | null): boolean { return untranslated('PhysicsBehavior::handleBounce') }
  applyYPRDamping(factor: number): void { return untranslated('PhysicsBehavior::applyYPRDamping') }
  calcSleepTime(): UpdateSleepTime { return untranslated('PhysicsBehavior::calcSleepTime') }
  doBounceSound(prevPos: Coord3D): void { return untranslated('PhysicsBehavior::doBounceSound') }
  checkForOverlapCollision(other: Object | null): boolean { return untranslated('PhysicsBehavior::checkForOverlapCollision') }
  testStunnedUnitForDestruction(): void { return untranslated('PhysicsBehavior::testStunnedUnitForDestruction') }
  setFlag(f: PhysicsBehavior_PhysicsFlagsType, set: boolean): void { return untranslated('PhysicsBehavior::setFlag') }
  getFlag(f: PhysicsBehavior_PhysicsFlagsType): boolean { return untranslated('PhysicsBehavior::getFlag') }
}
