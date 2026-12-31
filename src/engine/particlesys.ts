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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/ParticleSys.h. Take this line away when the file is translated.

import { Coord3D, DebugDisplayInterface, Drawable, DrawableID, type FieldParse, GameClientRandomVariable, INI, Matrix3D, Object, ObjectID, ParticlePriorityType, ParticleSystemID, ParticleSystemInfo_EmissionVelocityType, ParticleSystemInfo_EmissionVolumeType, ParticleSystemInfo_ParticleShaderType, ParticleSystemInfo_ParticleType, ParticleSystemInfo_WindMotion, RGBColor, type Ref, Snapshot, SubsystemInterface, TimeOfDay, Xfer, blank, untranslated } from './all.ts'

export class Keyframe {
  value: number = 0
  frame: number = 0
}

export class RGBColorKeyframe {
  color: RGBColor = blank(() => new RGBColor())
  frame: number = 0
}

export class ParticleInfo extends Snapshot {
  m_vel: Coord3D = blank(() => new Coord3D())
  m_pos: Coord3D = blank(() => new Coord3D())
  m_emitterPos: Coord3D = blank(() => new Coord3D())
  m_velDamping: number = 0
  m_angleZ: number = 0
  m_angularRateZ: number = 0
  m_angularDamping: number = 0
  m_lifetime: number = 0
  m_size: number = 0
  m_sizeRate: number = 0
  m_sizeRateDamping: number = 0
  m_alphaKey: (Keyframe)[] = Array.from({ length: 8 }, () => blank(() => new Keyframe()))
  m_colorKey: (RGBColorKeyframe)[] = Array.from({ length: 8 }, () => blank(() => new RGBColorKeyframe()))
  m_colorScale: number = 0
  m_windRandomness: number = 0
  m_particleUpTowardsEmitter: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override crc(xfer: Xfer | null): void { return untranslated('ParticleInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParticleInfo::xfer') }
  override loadPostProcess(): void { return untranslated('ParticleInfo::loadPostProcess') }
}

export class Particle extends ParticleInfo {
  m_systemNext: Particle | null = null
  m_systemPrev: Particle | null = null
  m_overallNext: Particle | null = null
  m_overallPrev: Particle | null = null
  m_system: ParticleSystem | null = null
  m_personality: number = 0
  m_accel: Coord3D = blank(() => new Coord3D())
  m_lastPos: Coord3D = blank(() => new Coord3D())
  m_lifetimeLeft: number = 0
  m_createTimestamp: number = 0
  m_alpha: number = 0
  m_alphaRate: number = 0
  m_alphaTargetKey: number = 0
  m_color: RGBColor = blank(() => new RGBColor())
  m_colorRate: RGBColor = blank(() => new RGBColor())
  m_colorTargetKey: number = 0
  m_isCulled: boolean = false
  m_inSystemList: boolean = false
  m_inOverallList: boolean = false
  constructor(system: ParticleSystem | null, data: ParticleInfo | null) { super(...([] as unknown as ConstructorParameters<typeof ParticleInfo>)); untranslated('Particle::Particle') }
  override destroy(): void { return untranslated('Particle::~Particle') }
  update(): boolean { return untranslated('Particle::update') }
  doWindMotion(): void { return untranslated('Particle::doWindMotion') }
  applyForce(force: Coord3D | null): void { return untranslated('Particle::applyForce') }
  getPosition(): Coord3D | null { return untranslated('Particle::getPosition') }
  getSize(): number { return untranslated('Particle::getSize') }
  getAngle(): number { return untranslated('Particle::getAngle') }
  getAlpha(): number { return untranslated('Particle::getAlpha') }
  getColor(): RGBColor | null { return untranslated('Particle::getColor') }
  setColor(color: RGBColor | null): void { return untranslated('Particle::setColor') }
  isInvisible(): boolean { return untranslated('Particle::isInvisible') }
  isCulled(): boolean { return untranslated('Particle::isCulled') }
  setIsCulled(enable: boolean): void { return untranslated('Particle::setIsCulled') }
  controlParticleSystem(sys: ParticleSystem | null): void { return untranslated('Particle::controlParticleSystem') }
  detachControlledParticleSystem(): void { return untranslated('Particle::detachControlledParticleSystem') }
  getPriority(): ParticlePriorityType { return untranslated('Particle::getPriority') }
  getPersonality(): number { return untranslated('Particle::getPersonality') }
  setPersonality(p: number): void { return untranslated('Particle::setPersonality') }
  override crc(xfer: Xfer | null): void { return untranslated('Particle::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Particle::xfer') }
  override loadPostProcess(): void { return untranslated('Particle::loadPostProcess') }
  computeAlphaRate(): void { return untranslated('Particle::computeAlphaRate') }
  computeColorRate(): void { return untranslated('Particle::computeColorRate') }
}

export class ParticleSystemInfo extends Snapshot {
  m_isOneShot: boolean = false
  m_shaderType: ParticleSystemInfo_ParticleShaderType = 0 as ParticleSystemInfo_ParticleShaderType
  m_particleType: ParticleSystemInfo_ParticleType = 0 as ParticleSystemInfo_ParticleType
  m_particleTypeName: string = ''
  m_angleZ: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_angularRateZ: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_angularDamping: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_velDamping: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_lifetime: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_systemLifetime: number = 0
  m_startSize: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_startSizeRate: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_sizeRate: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_sizeRateDamping: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_volumeParticleDepth: number = 0
  m_alphaKey: (ParticleSystemInfo_RandomKeyframe)[] = Array.from({ length: 8 }, () => blank(() => new ParticleSystemInfo_RandomKeyframe()))
  m_colorKey: (RGBColorKeyframe)[] = Array.from({ length: 8 }, () => blank(() => new RGBColorKeyframe()))
  m_colorScale: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_burstDelay: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_burstCount: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_initialDelay: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  m_driftVelocity: Coord3D = blank(() => new Coord3D())
  m_gravity: number = 0
  m_slaveSystemName: string = ''
  m_slavePosOffset: Coord3D = blank(() => new Coord3D())
  m_attachedSystemName: string = ''
  m_emissionVelocityType: ParticleSystemInfo_EmissionVelocityType = 0 as ParticleSystemInfo_EmissionVelocityType
  m_priority: ParticlePriorityType = 0 as ParticlePriorityType
  m_emissionVelocity: ParticleSystemInfo_emissionVelocityUnion = new ParticleSystemInfo_emissionVelocityUnion()
  m_emissionVolumeType: ParticleSystemInfo_EmissionVolumeType = 0 as ParticleSystemInfo_EmissionVolumeType
  m_emissionVolume: ParticleSystemInfo_emissionVolumeUnion = new ParticleSystemInfo_emissionVolumeUnion()
  m_isEmissionVolumeHollow: boolean = false
  m_isGroundAligned: boolean = false
  m_isEmitAboveGroundOnly: boolean = false
  m_isParticleUpTowardsEmitter: boolean = false
  m_windMotion: ParticleSystemInfo_WindMotion = 0 as ParticleSystemInfo_WindMotion
  m_windAngle: number = 0
  m_windAngleChange: number = 0
  m_windAngleChangeMin: number = 0
  m_windAngleChangeMax: number = 0
  m_windMotionStartAngle: number = 0
  m_windMotionStartAngleMin: number = 0
  m_windMotionStartAngleMax: number = 0
  m_windMotionEndAngle: number = 0
  m_windMotionEndAngleMin: number = 0
  m_windMotionEndAngleMax: number = 0
  m_windMotionMovingToEndAngle: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override crc(xfer: Xfer | null): void { return untranslated('ParticleSystemInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParticleSystemInfo::xfer') }
  override loadPostProcess(): void { return untranslated('ParticleSystemInfo::loadPostProcess') }
  tintAllColors(tintColor: number): void { return untranslated('ParticleSystemInfo::tintAllColors') }
}

export class ParticleSystemInfo_RandomKeyframe {
  var: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  frame: number = 0
}

export class ParticleSystemInfo_emissionVolumeUnion {
  line = { start: new Coord3D(), end: new Coord3D() }
  box = { halfSize: new Coord3D() }
  sphere = { radius: 0 }
  cylinder = { radius: 0, length: 0 }
}

/** The union has no name in the C++. */
export class ParticleSystemInfo_emissionVelocityUnion {
  ortho = { x: new GameClientRandomVariable(), y: new GameClientRandomVariable(), z: new GameClientRandomVariable() }
  spherical = { speed: new GameClientRandomVariable() }
  hemispherical = { speed: new GameClientRandomVariable() }
  cylindrical = { radial: new GameClientRandomVariable(), normal: new GameClientRandomVariable() }
  outward = { speed: new GameClientRandomVariable(), otherSpeed: new GameClientRandomVariable() }
}

export class ParticleSystemTemplate extends ParticleSystemInfo {
  static m_fieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_name: string = ''
  m_slaveTemplate: ParticleSystemTemplate | null = null
  constructor(name: string) { super(...([] as unknown as ConstructorParameters<typeof ParticleSystemInfo>)); untranslated('ParticleSystemTemplate::ParticleSystemTemplate') }
  override destroy(): void { return untranslated('ParticleSystemTemplate::~ParticleSystemTemplate') }
  getName(): string { return untranslated('ParticleSystemTemplate::getName') }
  createSlaveSystem(createSlaves?: boolean): ParticleSystem | null { return untranslated('ParticleSystemTemplate::createSlaveSystem') }
  getFieldParse(): readonly FieldParse<ParticleSystemTemplate>[] { return untranslated('ParticleSystemTemplate::getFieldParse') }
  static parseRGBColorKeyframe(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ParticleSystemTemplate::parseRGBColorKeyframe') }
  static parseRandomKeyframe(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ParticleSystemTemplate::parseRandomKeyframe') }
  static parseRandomRGBColor(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ParticleSystemTemplate::parseRandomRGBColor') }
  static parseRandomRGBColorRate(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('ParticleSystemTemplate::parseRandomRGBColorRate') }
}

export class ParticleSystem extends ParticleSystemInfo {
  m_systemParticlesHead: Particle | null = null
  m_systemParticlesTail: Particle | null = null
  m_particleCount: number = 0
  m_systemID: ParticleSystemID = 0 as ParticleSystemID
  m_attachedToDrawableID: DrawableID = 0 as DrawableID
  m_attachedToObjectID: ObjectID = 0 as ObjectID
  m_localTransform: Matrix3D = blank(() => new Matrix3D())
  m_transform: Matrix3D = blank(() => new Matrix3D())
  m_burstDelayLeft: number = 0
  m_delayLeft: number = 0
  m_startTimestamp: number = 0
  m_systemLifetimeLeft: number = 0
  m_personalityStore: number = 0
  m_accumulatedSizeBonus: number = 0
  m_velCoeff: Coord3D = blank(() => new Coord3D())
  m_countCoeff: number = 0
  m_delayCoeff: number = 0
  m_sizeCoeff: number = 0
  m_pos: Coord3D = blank(() => new Coord3D())
  m_lastPos: Coord3D = blank(() => new Coord3D())
  m_slaveSystem: ParticleSystem | null = null
  m_slaveSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_masterSystem: ParticleSystem | null = null
  m_masterSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_template: ParticleSystemTemplate | null = null
  m_controlParticle: Particle | null = null
  m_isLocalIdentity: boolean = false
  m_isIdentity: boolean = false
  m_isForever: boolean = false
  m_isStopped: boolean = false
  m_isDestroyed: boolean = false
  m_isFirstPos: boolean = false
  m_isSaveable: boolean = false
  m_skipParentXfrm: boolean = false
  constructor(sysTemplate: ParticleSystemTemplate | null, id: ParticleSystemID, createSlaves: boolean) { super(...([] as unknown as ConstructorParameters<typeof ParticleSystemInfo>)); untranslated('ParticleSystem::ParticleSystem') }
  override destroy(): void { return untranslated('ParticleSystem::~ParticleSystem') }
  getSystemID(): ParticleSystemID { return untranslated('ParticleSystem::getSystemID') }
  setPosition(pos: Coord3D | null): void { return untranslated('ParticleSystem::setPosition') }
  getPosition(pos: Coord3D | null): void { return untranslated('ParticleSystem::getPosition') }
  setLocalTransform(matrix: Matrix3D | null): void { return untranslated('ParticleSystem::setLocalTransform') }
  rotateLocalTransformX(x: number): void { return untranslated('ParticleSystem::rotateLocalTransformX') }
  rotateLocalTransformY(y: number): void { return untranslated('ParticleSystem::rotateLocalTransformY') }
  rotateLocalTransformZ(z: number): void { return untranslated('ParticleSystem::rotateLocalTransformZ') }
  setSkipParentXfrm(enable: boolean): void { return untranslated('ParticleSystem::setSkipParentXfrm') }
  getDriftVelocity(): Coord3D | null { return untranslated('ParticleSystem::getDriftVelocity') }
  attachToDrawable(draw: Drawable | null): void { return untranslated('ParticleSystem::attachToDrawable') }
  attachToObject(obj: Object | null): void { return untranslated('ParticleSystem::attachToObject') }
  update(localPlayerIndex: number): boolean { return untranslated('ParticleSystem::update') }
  updateWindMotion(): void { return untranslated('ParticleSystem::updateWindMotion') }
  setControlParticle(p: Particle | null): void { return untranslated('ParticleSystem::setControlParticle') }
  start(): void { return untranslated('ParticleSystem::start') }
  stop(): void { return untranslated('ParticleSystem::stop') }
  destroy_ParticleSystem(): void { return untranslated('ParticleSystem::destroy') }
  setVelocityMultiplier(value: Coord3D | null): void { return untranslated('ParticleSystem::setVelocityMultiplier') }
  getVelocityMultiplier(): Coord3D | null { return untranslated('ParticleSystem::getVelocityMultiplier') }
  setBurstCountMultiplier(value: number): void { return untranslated('ParticleSystem::setBurstCountMultiplier') }
  getBurstCountMultiplier(): number { return untranslated('ParticleSystem::getBurstCountMultiplier') }
  setBurstDelayMultiplier(value: number): void { return untranslated('ParticleSystem::setBurstDelayMultiplier') }
  getBurstDelayMultiplier(): number { return untranslated('ParticleSystem::getBurstDelayMultiplier') }
  setSizeMultiplier(value: number): void { return untranslated('ParticleSystem::setSizeMultiplier') }
  getSizeMultiplier(): number { return untranslated('ParticleSystem::getSizeMultiplier') }
  trigger(): void { return untranslated('ParticleSystem::trigger') }
  setInitialDelay(delay: number): void { return untranslated('ParticleSystem::setInitialDelay') }
  getParticleTypeName(): string { return untranslated('ParticleSystem::getParticleTypeName') }
  isUsingDrawables(): boolean { return untranslated('ParticleSystem::isUsingDrawables') }
  isUsingStreak(): boolean { return untranslated('ParticleSystem::isUsingStreak') }
  isUsingSmudge(): boolean { return untranslated('ParticleSystem::isUsingSmudge') }
  getVolumeParticleDepth(): number { return untranslated('ParticleSystem::getVolumeParticleDepth') }
  shouldBillboard(): boolean { return untranslated('ParticleSystem::shouldBillboard') }
  getShaderType(): ParticleSystemInfo_ParticleShaderType { return untranslated('ParticleSystem::getShaderType') }
  setSlave(slave: ParticleSystem | null): void { return untranslated('ParticleSystem::setSlave') }
  getSlave(): ParticleSystem | null { return untranslated('ParticleSystem::getSlave') }
  setMaster(master: ParticleSystem | null): void { return untranslated('ParticleSystem::setMaster') }
  getMaster(): ParticleSystem | null { return untranslated('ParticleSystem::getMaster') }
  getSlavePositionOffset(): Coord3D | null { return untranslated('ParticleSystem::getSlavePositionOffset') }
  setSystemLifetime(frames: number): void { return untranslated('ParticleSystem::setSystemLifetime') }
  setLifetimeRange(min: number, max: number): void { return untranslated('ParticleSystem::setLifetimeRange') }
  isSystemForever(): boolean { return untranslated('ParticleSystem::isSystemForever') }
  getStartFrame(): number { return untranslated('ParticleSystem::getStartFrame') }
  isDestroyed(): boolean { return untranslated('ParticleSystem::isDestroyed') }
  setSaveable(b: boolean): void { return untranslated('ParticleSystem::setSaveable') }
  isSaveable(): boolean { return untranslated('ParticleSystem::isSaveable') }
  detachControlParticle(p: Particle | null): void { return untranslated('ParticleSystem::detachControlParticle') }
  static mergeRelatedParticleSystems(masterParticleSystem: ParticleSystem | null, slaveParticleSystem: ParticleSystem | null, slaveNeedsFullPromotion: boolean): ParticleInfo { return untranslated('ParticleSystem::mergeRelatedParticleSystems') }
  getTemplate(): ParticleSystemTemplate | null { return untranslated('ParticleSystem::getTemplate') }
  getFirstParticle(): Particle | null { return untranslated('ParticleSystem::getFirstParticle') }
  addParticle(particleToAdd: Particle | null): void { return untranslated('ParticleSystem::addParticle') }
  removeParticle(p: Particle | null): void { return untranslated('ParticleSystem::removeParticle') }
  getParticleCount(): number { return untranslated('ParticleSystem::getParticleCount') }
  getAttachedObject(): ObjectID { return untranslated('ParticleSystem::getAttachedObject') }
  getAttachedDrawable(): DrawableID { return untranslated('ParticleSystem::getAttachedDrawable') }
  setEmissionVolumeSphereRadius(newRadius: number): void { return untranslated('ParticleSystem::setEmissionVolumeSphereRadius') }
  setEmissionVolumeCylinderRadius(newRadius: number): void { return untranslated('ParticleSystem::setEmissionVolumeCylinderRadius') }
  getEmisionVolumeType(): ParticleSystemInfo_EmissionVolumeType { return untranslated('ParticleSystem::getEmisionVolumeType') }
  getPriority(): ParticlePriorityType { return untranslated('ParticleSystem::getPriority') }
  getWindAngle(): number { return untranslated('ParticleSystem::getWindAngle') }
  getWindMotion(): ParticleSystemInfo_WindMotion { return untranslated('ParticleSystem::getWindMotion') }
  override crc(xfer: Xfer | null): void { return untranslated('ParticleSystem::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ParticleSystem::xfer') }
  override loadPostProcess(): void { return untranslated('ParticleSystem::loadPostProcess') }
  createParticle(data: ParticleInfo | null, priority: ParticlePriorityType, forceCreate?: boolean): Particle | null { return untranslated('ParticleSystem::createParticle') }
  generateParticleInfo(particleNum: number, particleCount: number): ParticleInfo | null { return untranslated('ParticleSystem::generateParticleInfo') }
  computeParticlePosition(): Coord3D | null { return untranslated('ParticleSystem::computeParticlePosition') }
  computeParticleVelocity(pos: Coord3D | null): Coord3D | null { return untranslated('ParticleSystem::computeParticleVelocity') }
  computePointOnUnitSphere(): Coord3D | null { return untranslated('ParticleSystem::computePointOnUnitSphere') }
}

export class ParticleSystemManager extends SubsystemInterface implements Snapshot {
  m_allParticlesHead: (Particle | null)[] = Array.from({ length: 14 }, () => null)
  m_allParticlesTail: (Particle | null)[] = Array.from({ length: 14 }, () => null)
  m_uniqueSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_allParticleSystemList: (ParticleSystem | null)[] = []
  m_particleCount: number = 0
  m_fieldParticleCount: number = 0
  m_particleSystemCount: number = 0
  m_onScreenParticleCount: number = 0
  m_lastLogicFrameUpdate: number = 0
  m_localPlayerIndex: number = 0
  m_templateMap: Map<string, ParticleSystemTemplate | null> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ParticleSystemManager::~ParticleSystemManager') }
  override init(): void { return untranslated('ParticleSystemManager::init') }
  override reset(): void { return untranslated('ParticleSystemManager::reset') }
  override update(): void { return untranslated('ParticleSystemManager::update') }
  getOnScreenParticleCount(): number { return untranslated('ParticleSystemManager::getOnScreenParticleCount = 0') }
  setOnScreenParticleCount(count: number): void { return untranslated('ParticleSystemManager::setOnScreenParticleCount') }
  findTemplate(name: string): ParticleSystemTemplate | null { return untranslated('ParticleSystemManager::findTemplate') }
  findParentTemplate(name: string, parentNum: number): ParticleSystemTemplate | null { return untranslated('ParticleSystemManager::findParentTemplate') }
  newTemplate(name: string): ParticleSystemTemplate | null { return untranslated('ParticleSystemManager::newTemplate') }
  createParticleSystem(sysTemplate: ParticleSystemTemplate | null, createSlaves?: boolean): ParticleSystem | null { return untranslated('ParticleSystemManager::createParticleSystem') }
  createAttachedParticleSystemID(sysTemplate: ParticleSystemTemplate | null, attachTo: Object | null, createSlaves?: boolean): ParticleSystemID { return untranslated('ParticleSystemManager::createAttachedParticleSystemID') }
  findParticleSystem(id: ParticleSystemID): ParticleSystem | null { return untranslated('ParticleSystemManager::findParticleSystem') }
  destroyParticleSystemByID(id: ParticleSystemID): void { return untranslated('ParticleSystemManager::destroyParticleSystemByID') }
  beginParticleSystemTemplate(): IterableIterator<[string, ParticleSystemTemplate | null]> { return untranslated('ParticleSystemManager::beginParticleSystemTemplate') }
  endParticleSystemTemplate(): unknown { return untranslated('ParticleSystemManager::endParticleSystemTemplate') }
  destroyAttachedSystems(obj: Object | null): void { return untranslated('ParticleSystemManager::destroyAttachedSystems') }
  setLocalPlayerIndex(index: number): void { return untranslated('ParticleSystemManager::setLocalPlayerIndex') }
  addParticle(particleToAdd: Particle | null, priority: ParticlePriorityType): void { return untranslated('ParticleSystemManager::addParticle') }
  removeParticle(particleToRemove: Particle | null): void { return untranslated('ParticleSystemManager::removeParticle') }
  removeOldestParticles(count: number, priorityCap: ParticlePriorityType): number { return untranslated('ParticleSystemManager::removeOldestParticles') }
  getParticleCount(): number { return untranslated('ParticleSystemManager::getParticleCount') }
  getFieldParticleCount(): number { return untranslated('ParticleSystemManager::getFieldParticleCount') }
  getParticleSystemCount(): number { return untranslated('ParticleSystemManager::getParticleSystemCount') }
  getAllParticleSystems(): (ParticleSystem | null)[] { return untranslated('ParticleSystemManager::getAllParticleSystems') }
  doParticles(rinfo: Ref<unknown>): void { return untranslated('ParticleSystemManager::doParticles = 0') }
  queueParticleRender(): void { return untranslated('ParticleSystemManager::queueParticleRender = 0') }
  preloadAssets(timeOfDay: TimeOfDay): void { return untranslated('ParticleSystemManager::preloadAssets') }
  friend_addParticleSystem(particleSystemToAdd: ParticleSystem | null): void { return untranslated('ParticleSystemManager::friend_addParticleSystem') }
  friend_removeParticleSystem(particleSystemToRemove: ParticleSystem | null): void { return untranslated('ParticleSystemManager::friend_removeParticleSystem') }
  crc(xfer: Xfer | null): void { return untranslated('ParticleSystemManager::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('ParticleSystemManager::xfer') }
  loadPostProcess(): void { return untranslated('ParticleSystemManager::loadPostProcess') }
}

export function ParticleSystemDebugDisplay(dd: DebugDisplayInterface | null, arg1: void | null, fp?: unknown): void { return untranslated('ParticleSystemDebugDisplay') }
