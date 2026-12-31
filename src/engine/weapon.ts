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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Weapon.h. Take this line away when the file is translated.

import { type AudioEventRTS, type Bool, Coord2D, Coord3D, DamageType, DeathType, FXList, type FieldParse, INI, Matrix3D, NameKeyType, Object, ObjectCreationList, ObjectID, ObjectStatusTypes, ParticleSystemTemplate, Snapshot, SubsystemInterface, ThingTemplate, VeterancyLevel, WeaponBonus_Field, WeaponPrefireType, WeaponReloadType, WeaponSlotType, WeaponStatus, Xfer, blank, untranslated } from './all.ts'

export class WeaponBonus {
  m_field: (number)[] = Array.from({ length: 5 }, () => 0)
  constructor() {  }
  clear(): void { return untranslated('WeaponBonus::clear') }
  getField(f: WeaponBonus_Field): number { return untranslated('WeaponBonus::getField') }
  setField(f: WeaponBonus_Field, v: number): void { return untranslated('WeaponBonus::setField') }
  appendBonuses(bonus: WeaponBonus): void { return untranslated('WeaponBonus::appendBonuses') }
}

export class WeaponBonusSet {
  m_bonus: (WeaponBonus)[] = Array.from({ length: 27 }, () => blank(() => new WeaponBonus()))
  destroy(): void { return untranslated('WeaponBonusSet::~WeaponBonusSet') }
  appendBonuses(flags: number, bonus: WeaponBonus): void { return untranslated('WeaponBonusSet::appendBonuses') }
  parseWeaponBonusSet(ini: INI | null): void { return untranslated('WeaponBonusSet::parseWeaponBonusSet') }
  static parseWeaponBonusSet_INI_void_void_void(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('WeaponBonusSet::parseWeaponBonusSet(INI *, void *, void *, const void *)') }
  static parseWeaponBonusSetPtr(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('WeaponBonusSet::parseWeaponBonusSetPtr') }
}

export class HistoricWeaponDamageInfo {
  frame: number = 0
  location: Coord3D = blank(() => new Coord3D())
  constructor(f: number, l: Coord3D) { untranslated('HistoricWeaponDamageInfo::HistoricWeaponDamageInfo') }
}

export class WeaponTemplate {
  m_nextTemplate: WeaponTemplate | null = null
  static TheWeaponTemplateFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_name: string = ''
  m_nameKey: NameKeyType = 0 as NameKeyType
  m_projectileStreamName: string = ''
  m_laserName: string = ''
  m_laserBoneName: string = ''
  m_primaryDamage: number = 0
  m_primaryDamageRadius: number = 0
  m_secondaryDamage: number = 0
  m_secondaryDamageRadius: number = 0
  m_shockWaveAmount: number = 0
  m_shockWaveRadius: number = 0
  m_shockWaveTaperOff: number = 0
  m_attackRange: number = 0
  m_minimumAttackRange: number = 0
  m_requestAssistRange: number = 0
  m_aimDelta: number = 0
  m_scatterRadius: number = 0
  m_scatterTargetScalar: number = 0
  m_scatterTargets: (Coord2D)[] = []
  m_damageType: DamageType = 0 as DamageType
  m_deathType: DeathType = 0 as DeathType
  m_weaponSpeed: number = 0
  m_minWeaponSpeed: number = 0
  m_isScaleWeaponSpeed: boolean = false
  m_weaponRecoil: number = 0
  m_minTargetPitch: number = 0
  m_maxTargetPitch: number = 0
  m_radiusDamageAngle: number = 0
  m_projectileName: string = ''
  m_projectileTmpl: ThingTemplate | null = null
  m_fireOCLNames: (string)[] = Array.from({ length: 4 }, () => '')
  m_projectileDetonationOCLNames: (string)[] = Array.from({ length: 4 }, () => '')
  m_projectileExhausts: (ParticleSystemTemplate | null)[] = Array.from({ length: 4 }, () => null)
  m_fireOCLs: (ObjectCreationList | null)[] = Array.from({ length: 4 }, () => null)
  m_projectileDetonationOCLs: (ObjectCreationList | null)[] = Array.from({ length: 4 }, () => null)
  m_fireFXs: (FXList | null)[] = Array.from({ length: 4 }, () => null)
  m_projectileDetonateFXs: (FXList | null)[] = Array.from({ length: 4 }, () => null)
  m_fireSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_fireSoundLoopTime: number = 0
  m_extraBonus: WeaponBonusSet | null = null
  m_clipSize: number = 0
  m_clipReloadTime: number = 0
  m_minDelayBetweenShots: number = 0
  m_maxDelayBetweenShots: number = 0
  m_continuousFireOneShotsNeeded: number = 0
  m_continuousFireTwoShotsNeeded: number = 0
  m_continuousFireCoastFrames: number = 0
  m_autoReloadWhenIdleFrames: number = 0
  m_shotsPerBarrel: number = 0
  m_antiMask: number = 0
  m_affectsMask: number = 0
  m_collideMask: number = 0
  m_damageDealtAtSelfPosition: boolean = false
  m_reloadType: WeaponReloadType = 0 as WeaponReloadType
  m_prefireType: WeaponPrefireType = 0 as WeaponPrefireType
  m_historicBonusTime: number = 0
  m_historicBonusRadius: number = 0
  m_historicBonusCount: number = 0
  m_historicBonusWeapon: WeaponTemplate | null = null
  m_leechRangeWeapon: boolean = false
  m_capableOfFollowingWaypoint: boolean = false
  m_isShowsAmmoPips: boolean = false
  m_allowAttackGarrisonedBldgs: boolean = false
  m_playFXWhenStealthed: boolean = false
  m_preAttackDelay: number = 0
  m_continueAttackRange: number = 0
  m_infantryInaccuracyDist: number = 0
  m_damageStatusType: ObjectStatusTypes = 0 as ObjectStatusTypes
  m_suspendFXDelay: number = 0
  m_dieOnDetonate: boolean = false
  m_historicDamage: (HistoricWeaponDamageInfo)[] = []
  constructor() {  }
  destroy(): void { return untranslated('WeaponTemplate::~WeaponTemplate') }
  reset(): void { return untranslated('WeaponTemplate::reset') }
  friend_setNextTemplate(nextTemplate: WeaponTemplate | null): void { return untranslated('WeaponTemplate::friend_setNextTemplate') }
  friend_clearNextTemplate(): WeaponTemplate | null { return untranslated('WeaponTemplate::friend_clearNextTemplate') }
  isOverride(): boolean { return untranslated('WeaponTemplate::isOverride') }
  getFieldParse(): FieldParse | null { return untranslated('WeaponTemplate::getFieldParse') }
  fireWeaponTemplate(sourceObj: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, victimObj: Object | null, victimPos: Coord3D | null, bonus: WeaponBonus, isProjectileDetonation: boolean, ignoreRanges: boolean, firingWeapon: Weapon | null, projectileID: ObjectID | null, inflictDamage: boolean): number { return untranslated('WeaponTemplate::fireWeaponTemplate') }
  estimateWeaponTemplateDamage(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null, bonus: WeaponBonus): number { return untranslated('WeaponTemplate::estimateWeaponTemplateDamage') }
  getAttackRange(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getAttackRange') }
  getUnmodifiedAttackRange(): number { return untranslated('WeaponTemplate::getUnmodifiedAttackRange') }
  getMinimumAttackRange(): number { return untranslated('WeaponTemplate::getMinimumAttackRange') }
  getDelayBetweenShots(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getDelayBetweenShots') }
  getClipReloadTime(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getClipReloadTime') }
  getPrimaryDamage(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getPrimaryDamage') }
  getPrimaryDamageRadius(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getPrimaryDamageRadius') }
  getSecondaryDamage(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getSecondaryDamage') }
  getSecondaryDamageRadius(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getSecondaryDamageRadius') }
  getPreAttackDelay(bonus: WeaponBonus): number { return untranslated('WeaponTemplate::getPreAttackDelay') }
  isContactWeapon(): boolean { return untranslated('WeaponTemplate::isContactWeapon') }
  getShockWaveAmount(): number { return untranslated('WeaponTemplate::getShockWaveAmount') }
  getShockWaveRadius(): number { return untranslated('WeaponTemplate::getShockWaveRadius') }
  getShockWaveTaperOff(): number { return untranslated('WeaponTemplate::getShockWaveTaperOff') }
  getRequestAssistRange(): number { return untranslated('WeaponTemplate::getRequestAssistRange') }
  getName(): string { return untranslated('WeaponTemplate::getName') }
  getProjectileStreamName(): string { return untranslated('WeaponTemplate::getProjectileStreamName') }
  getLaserName(): string { return untranslated('WeaponTemplate::getLaserName') }
  getLaserBoneName(): string { return untranslated('WeaponTemplate::getLaserBoneName') }
  getNameKey(): NameKeyType { return untranslated('WeaponTemplate::getNameKey') }
  getWeaponSpeed(): number { return untranslated('WeaponTemplate::getWeaponSpeed') }
  getMinWeaponSpeed(): number { return untranslated('WeaponTemplate::getMinWeaponSpeed') }
  isScaleWeaponSpeed(): boolean { return untranslated('WeaponTemplate::isScaleWeaponSpeed') }
  getWeaponRecoilAmount(): number { return untranslated('WeaponTemplate::getWeaponRecoilAmount') }
  getMinTargetPitch(): number { return untranslated('WeaponTemplate::getMinTargetPitch') }
  getMaxTargetPitch(): number { return untranslated('WeaponTemplate::getMaxTargetPitch') }
  getRadiusDamageAngle(): number { return untranslated('WeaponTemplate::getRadiusDamageAngle') }
  getDamageType(): DamageType { return untranslated('WeaponTemplate::getDamageType') }
  getDamageStatusType(): ObjectStatusTypes { return untranslated('WeaponTemplate::getDamageStatusType') }
  getDeathType(): DeathType { return untranslated('WeaponTemplate::getDeathType') }
  getContinueAttackRange(): number { return untranslated('WeaponTemplate::getContinueAttackRange') }
  getInfantryInaccuracyDist(): number { return untranslated('WeaponTemplate::getInfantryInaccuracyDist') }
  getAimDelta(): number { return untranslated('WeaponTemplate::getAimDelta') }
  getScatterRadius(): number { return untranslated('WeaponTemplate::getScatterRadius') }
  getScatterTargetScalar(): number { return untranslated('WeaponTemplate::getScatterTargetScalar') }
  getProjectileTemplate(): ThingTemplate | null { return untranslated('WeaponTemplate::getProjectileTemplate') }
  getDamageDealtAtSelfPosition(): boolean { return untranslated('WeaponTemplate::getDamageDealtAtSelfPosition') }
  getAffectsMask(): number { return untranslated('WeaponTemplate::getAffectsMask') }
  getProjectileCollideMask(): number { return untranslated('WeaponTemplate::getProjectileCollideMask') }
  getReloadType(): WeaponReloadType { return untranslated('WeaponTemplate::getReloadType') }
  getPrefireType(): WeaponPrefireType { return untranslated('WeaponTemplate::getPrefireType') }
  getAutoReloadsClip(): boolean { return untranslated('WeaponTemplate::getAutoReloadsClip') }
  getClipSize(): number { return untranslated('WeaponTemplate::getClipSize') }
  getContinuousFireOneShotsNeeded(): number { return untranslated('WeaponTemplate::getContinuousFireOneShotsNeeded') }
  getContinuousFireTwoShotsNeeded(): number { return untranslated('WeaponTemplate::getContinuousFireTwoShotsNeeded') }
  getContinuousFireCoastFrames(): number { return untranslated('WeaponTemplate::getContinuousFireCoastFrames') }
  getAutoReloadWhenIdleFrames(): number { return untranslated('WeaponTemplate::getAutoReloadWhenIdleFrames') }
  getSuspendFXDelay(): number { return untranslated('WeaponTemplate::getSuspendFXDelay') }
  getFireFX(v: VeterancyLevel): FXList | null { return untranslated('WeaponTemplate::getFireFX') }
  getProjectileDetonateFX(v: VeterancyLevel): FXList | null { return untranslated('WeaponTemplate::getProjectileDetonateFX') }
  getFireOCL(v: VeterancyLevel): ObjectCreationList | null { return untranslated('WeaponTemplate::getFireOCL') }
  getProjectileDetonationOCL(v: VeterancyLevel): ObjectCreationList | null { return untranslated('WeaponTemplate::getProjectileDetonationOCL') }
  getProjectileExhaust(v: VeterancyLevel): ParticleSystemTemplate | null { return untranslated('WeaponTemplate::getProjectileExhaust') }
  getFireSound(): AudioEventRTS { return untranslated('WeaponTemplate::getFireSound') }
  getFireSoundLoopTime(): number { return untranslated('WeaponTemplate::getFireSoundLoopTime') }
  getScatterTargetsVector(): (Coord2D)[] { return untranslated('WeaponTemplate::getScatterTargetsVector') }
  getExtraBonus(): WeaponBonusSet | null { return untranslated('WeaponTemplate::getExtraBonus') }
  getShotsPerBarrel(): number { return untranslated('WeaponTemplate::getShotsPerBarrel') }
  getAntiMask(): number { return untranslated('WeaponTemplate::getAntiMask') }
  isLeechRangeWeapon(): boolean { return untranslated('WeaponTemplate::isLeechRangeWeapon') }
  isCapableOfFollowingWaypoint(): boolean { return untranslated('WeaponTemplate::isCapableOfFollowingWaypoint') }
  isShowsAmmoPips(): boolean { return untranslated('WeaponTemplate::isShowsAmmoPips') }
  isPlayFXWhenStealthed(): boolean { return untranslated('WeaponTemplate::isPlayFXWhenStealthed') }
  getDieOnDetonate(): boolean { return untranslated('WeaponTemplate::getDieOnDetonate') }
  shouldProjectileCollideWith(projectileLauncher: Object | null, projectile: Object | null, thingWeCollidedWith: Object | null, intendedVictimID: ObjectID): boolean { return untranslated('WeaponTemplate::shouldProjectileCollideWith') }
  postProcessLoad(): void { return untranslated('WeaponTemplate::postProcessLoad') }
  dealDamageInternal(sourceID: ObjectID, victimID: ObjectID, pos: Coord3D | null, bonus: WeaponBonus, isProjectileDetonation: boolean): void { return untranslated('WeaponTemplate::dealDamageInternal') }
  trimOldHistoricDamage(): void { return untranslated('WeaponTemplate::trimOldHistoricDamage') }
  static parseWeaponBonusSet(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('WeaponTemplate::parseWeaponBonusSet') }
  static parseScatterTarget(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('WeaponTemplate::parseScatterTarget') }
  static parseShotDelay(ini: INI | null, instance: void | null, arg2: void | null, arg3: void | null): void { return untranslated('WeaponTemplate::parseShotDelay') }
}

export class Weapon extends Snapshot {
  m_template: WeaponTemplate | null = null
  m_wslot: WeaponSlotType = 0 as WeaponSlotType
  m_status: WeaponStatus = 0 as WeaponStatus
  m_ammoInClip: number = 0
  m_whenWeCanFireAgain: number = 0
  m_whenPreAttackFinished: number = 0
  m_whenLastReloadStarted: number = 0
  m_lastFireFrame: number = 0
  m_suspendFXFrame: number = 0
  m_projectileStreamID: ObjectID = 0 as ObjectID
  m_maxShotCount: number = 0
  m_curBarrel: number = 0
  m_numShotsForCurBarrel: number = 0
  m_scatterTargetsUnused: (number)[] = []
  m_pitchLimited: boolean = false
  m_leechWeaponRangeActive: boolean = false
  /** The C++ has others: (const WeaponTemplate *, WeaponSlotType) */
  constructor(that: Weapon) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Weapon::Weapon') }
  override destroy(): void { return untranslated('Weapon::~Weapon') }
  set(that: Weapon): Weapon { return untranslated('Weapon::operator=') }
  override crc(xfer: Xfer | null): void { return untranslated('Weapon::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Weapon::xfer') }
  override loadPostProcess(): void { return untranslated('Weapon::loadPostProcess') }
  fireWeapon(source: Object | null, target: Object | null, projectileID?: ObjectID | null): boolean { return untranslated('Weapon::fireWeapon') }
  fireWeapon_Object_Coord3D_ObjectID(source: Object | null, pos: Coord3D | null, projectileID?: ObjectID | null): boolean { return untranslated('Weapon::fireWeapon(const Object *, const Coord3D *, ObjectID *)') }
  fireProjectileDetonationWeapon(source: Object | null, target: Object | null, extraBonusFlags: number, inflictDamage?: boolean): void { return untranslated('Weapon::fireProjectileDetonationWeapon') }
  fireProjectileDetonationWeapon_Object_Coord3D_WeaponBonusConditionFlags_Bool(source: Object | null, pos: Coord3D | null, extraBonusFlags: number, inflictDamage?: boolean): void { return untranslated('Weapon::fireProjectileDetonationWeapon(const Object *, const Coord3D *, WeaponBonusConditionFlags, Bool)') }
  preFireWeapon(source: Object | null, victim: Object | null): void { return untranslated('Weapon::preFireWeapon') }
  forceFireWeapon(source: Object | null, pos: Coord3D | null): Object | null { return untranslated('Weapon::forceFireWeapon') }
  estimateWeaponDamage(source: Object | null, target: Object | null): number { return untranslated('Weapon::estimateWeaponDamage') }
  estimateWeaponDamage_Object_Coord3D(source: Object | null, pos: Coord3D | null): number { return untranslated('Weapon::estimateWeaponDamage(const Object *, const Coord3D *)') }
  onWeaponBonusChange(source: Object | null): void { return untranslated('Weapon::onWeaponBonusChange') }
  isWithinAttackRange(source: Object | null, target: Object | null): boolean { return untranslated('Weapon::isWithinAttackRange') }
  isWithinAttackRange_Object_Coord3D(source: Object | null, pos: Coord3D | null): boolean { return untranslated('Weapon::isWithinAttackRange(const Object *, const Coord3D *)') }
  isTooClose(source: Object | null, target: Object | null): boolean { return untranslated('Weapon::isTooClose') }
  isTooClose_Object_Coord3D(source: Object | null, pos: Coord3D | null): boolean { return untranslated('Weapon::isTooClose(const Object *, const Coord3D *)') }
  isGoalPosWithinAttackRange(source: Object | null, goalPos: Coord3D | null, target: Object | null, targetPos: Coord3D | null): boolean { return untranslated('Weapon::isGoalPosWithinAttackRange') }
  isSourceObjectWithGoalPositionWithinAttackRange(source: Object | null, goalPos: Coord3D | null, target: Object | null, targetPos: Coord3D | null): boolean { return untranslated('Weapon::isSourceObjectWithGoalPositionWithinAttackRange') }
  computeApproachTarget(source: Object | null, target: Object | null, pos: Coord3D | null, angleOffset: number, approachTargetPos: Coord3D): boolean { return untranslated('Weapon::computeApproachTarget') }
  loadAmmoNow(source: Object | null): void { return untranslated('Weapon::loadAmmoNow') }
  reloadAmmo(source: Object | null): void { return untranslated('Weapon::reloadAmmo') }
  getStatus(): WeaponStatus { return untranslated('Weapon::getStatus') }
  getPossibleNextShotFrame(): number { return untranslated('Weapon::getPossibleNextShotFrame') }
  getPreAttackFinishedFrame(): number { return untranslated('Weapon::getPreAttackFinishedFrame') }
  getLastReloadStartedFrame(): number { return untranslated('Weapon::getLastReloadStartedFrame') }
  getPercentReadyToFire(): number { return untranslated('Weapon::getPercentReadyToFire') }
  setPossibleNextShotFrame(frameNum: number): void { return untranslated('Weapon::setPossibleNextShotFrame') }
  setPreAttackFinishedFrame(frameNum: number): void { return untranslated('Weapon::setPreAttackFinishedFrame') }
  setLastReloadStartedFrame(frameNum: number): void { return untranslated('Weapon::setLastReloadStartedFrame') }
  transferNextShotStatsFrom(weapon: Weapon): void { return untranslated('Weapon::transferNextShotStatsFrom') }
  getAttackRange(source: Object | null): number { return untranslated('Weapon::getAttackRange') }
  getAttackDistance(source: Object | null, victim: Object | null, victimPos: Coord3D | null): number { return untranslated('Weapon::getAttackDistance') }
  newProjectileFired(sourceObj: Object | null, projectile: Object | null, victimObj: Object | null, victimPos: Coord3D | null): void { return untranslated('Weapon::newProjectileFired') }
  isLaser(): boolean { return untranslated('Weapon::isLaser') }
  createLaser(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null): void { return untranslated('Weapon::createLaser') }
  getTemplate(): WeaponTemplate | null { return untranslated('Weapon::getTemplate') }
  getWeaponSlot(): WeaponSlotType { return untranslated('Weapon::getWeaponSlot') }
  getName(): string { return untranslated('Weapon::getName') }
  getLastShotFrame(): number { return untranslated('Weapon::getLastShotFrame') }
  getRemainingAmmo(): number { return untranslated('Weapon::getRemainingAmmo') }
  getReloadType(): WeaponReloadType { return untranslated('Weapon::getReloadType') }
  getAutoReloadsClip(): boolean { return untranslated('Weapon::getAutoReloadsClip') }
  getAimDelta(): number { return untranslated('Weapon::getAimDelta') }
  getScatterRadius(): number { return untranslated('Weapon::getScatterRadius') }
  getScatterTargetScalar(): number { return untranslated('Weapon::getScatterTargetScalar') }
  getAntiMask(): number { return untranslated('Weapon::getAntiMask') }
  isCapableOfFollowingWaypoint(): boolean { return untranslated('Weapon::isCapableOfFollowingWaypoint') }
  getContinuousFireOneShotsNeeded(): number { return untranslated('Weapon::getContinuousFireOneShotsNeeded') }
  getContinuousFireTwoShotsNeeded(): number { return untranslated('Weapon::getContinuousFireTwoShotsNeeded') }
  getContinuousFireCoastFrames(): number { return untranslated('Weapon::getContinuousFireCoastFrames') }
  getAutoReloadWhenIdleFrames(): number { return untranslated('Weapon::getAutoReloadWhenIdleFrames') }
  getFireSound(): AudioEventRTS { return untranslated('Weapon::getFireSound') }
  getFireSoundLoopTime(): number { return untranslated('Weapon::getFireSoundLoopTime') }
  getDamageType(): DamageType { return untranslated('Weapon::getDamageType') }
  getDeathType(): DeathType { return untranslated('Weapon::getDeathType') }
  getContinueAttackRange(): number { return untranslated('Weapon::getContinueAttackRange') }
  isShowsAmmoPips(): boolean { return untranslated('Weapon::isShowsAmmoPips') }
  getClipSize(): number { return untranslated('Weapon::getClipSize') }
  isContactWeapon(): boolean { return untranslated('Weapon::isContactWeapon') }
  getClipReloadTime(source: Object | null): number { return untranslated('Weapon::getClipReloadTime') }
  getPrimaryDamageRadius(source: Object | null): number { return untranslated('Weapon::getPrimaryDamageRadius') }
  getPreAttackDelay(source: Object | null, victim: Object | null): number { return untranslated('Weapon::getPreAttackDelay') }
  isDamageWeapon(): boolean { return untranslated('Weapon::isDamageWeapon') }
  isPitchLimited(): boolean { return untranslated('Weapon::isPitchLimited') }
  isWithinTargetPitch(source: Object | null, victim: Object | null): boolean { return untranslated('Weapon::isWithinTargetPitch') }
  setLeechRangeActive(active: boolean): void { return untranslated('Weapon::setLeechRangeActive') }
  hasLeechRange(): boolean { return untranslated('Weapon::hasLeechRange') }
  setMaxShotCount(maxShots: number): void { return untranslated('Weapon::setMaxShotCount') }
  getMaxShotCount(): number { return untranslated('Weapon::getMaxShotCount') }
  isClearFiringLineOfSightTerrain(source: Object | null, victim: Object | null): boolean { return untranslated('Weapon::isClearFiringLineOfSightTerrain') }
  isClearFiringLineOfSightTerrain_Object_Coord3D(source: Object | null, victimPos: Coord3D): boolean { return untranslated('Weapon::isClearFiringLineOfSightTerrain(const Object *, const Coord3D &)') }
  isClearGoalFiringLineOfSightTerrain(source: Object | null, goalPos: Coord3D, victim: Object | null): boolean { return untranslated('Weapon::isClearGoalFiringLineOfSightTerrain') }
  isClearGoalFiringLineOfSightTerrain_Object_Coord3D_Coord3D(source: Object | null, goalPos: Coord3D, victimPos: Coord3D): boolean { return untranslated('Weapon::isClearGoalFiringLineOfSightTerrain(const Object *, const Coord3D &, const Coord3D &)') }
  static calcProjectileLaunchPosition(launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, worldTransform: Matrix3D, worldPos: Coord3D): void { return untranslated('Weapon::calcProjectileLaunchPosition') }
  static positionProjectileForLaunch(projectile: Object | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number): void { return untranslated('Weapon::positionProjectileForLaunch') }
  setClipPercentFull(percent: number, allowReduction: boolean): void { return untranslated('Weapon::setClipPercentFull') }
  getSuspendFXFrame(): number { return untranslated('Weapon::getSuspendFXFrame') }
  privateFireWeapon(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null, isProjectileDetonation: boolean, ignoreRanges: boolean, extraBonusFlags: number, projectileID: ObjectID | null, inflictDamage: boolean): boolean { return untranslated('Weapon::privateFireWeapon') }
  estimateWeaponDamage_Object_Object_Coord3D(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null): number { return untranslated('Weapon::estimateWeaponDamage(const Object *, const Object *, const Coord3D *)') }
  reloadWithBonus(source: Object | null, bonus: WeaponBonus, loadInstantly: boolean): void { return untranslated('Weapon::reloadWithBonus') }
  processRequestAssistance(requestingObject: Object | null, victimObject: Object | null): void { return untranslated('Weapon::processRequestAssistance') }
  getFiringLineOfSightOrigin(source: Object | null, origin: Coord3D): void { return untranslated('Weapon::getFiringLineOfSightOrigin') }
  computeBonus(source: Object | null, extraBonusFlags: number, bonus: WeaponBonus): void { return untranslated('Weapon::computeBonus') }
  rebuildScatterTargets(): void { return untranslated('Weapon::rebuildScatterTargets') }
  setStatus(status: WeaponStatus): void { return untranslated('Weapon::setStatus') }
}

export class WeaponStore extends SubsystemInterface {
  m_weaponTemplateVector: (WeaponTemplate | null)[] = []
  m_weaponDDI: (WeaponStore_WeaponDelayedDamageInfo)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('WeaponStore::~WeaponStore') }
  override init(): void { return untranslated('WeaponStore::init') }
  override postProcessLoad(): void { return untranslated('WeaponStore::postProcessLoad') }
  override reset(): void { return untranslated('WeaponStore::reset') }
  override update(): void { return untranslated('WeaponStore::update') }
  findWeaponTemplate(name: string): WeaponTemplate | null { return untranslated('WeaponStore::findWeaponTemplate') }
  findWeaponTemplateByNameKey(key: NameKeyType): WeaponTemplate | null { return untranslated('WeaponStore::findWeaponTemplateByNameKey') }
  allocateNewWeapon(tmpl: WeaponTemplate | null, wslot: WeaponSlotType): Weapon | null { return untranslated('WeaponStore::allocateNewWeapon') }
  createAndFireTempWeapon(w: WeaponTemplate | null, source: Object | null, pos: Coord3D | null): void { return untranslated('WeaponStore::createAndFireTempWeapon') }
  createAndFireTempWeapon_WeaponTemplate_Object_Object(w: WeaponTemplate | null, source: Object | null, target: Object | null): void { return untranslated('WeaponStore::createAndFireTempWeapon(const WeaponTemplate *, const Object *, Object *)') }
  handleProjectileDetonation(w: WeaponTemplate | null, source: Object | null, pos: Coord3D | null, extraBonusFlags: number, inflictDamage?: boolean): void { return untranslated('WeaponStore::handleProjectileDetonation') }
  static parseWeaponTemplateDefinition(ini: INI | null): void { return untranslated('WeaponStore::parseWeaponTemplateDefinition') }
  findWeaponTemplatePrivate(key: NameKeyType): WeaponTemplate | null { return untranslated('WeaponStore::findWeaponTemplatePrivate') }
  newWeaponTemplate(name: string): WeaponTemplate | null { return untranslated('WeaponStore::newWeaponTemplate') }
  newOverride(weaponTemplate: WeaponTemplate | null): WeaponTemplate | null { return untranslated('WeaponStore::newOverride') }
  deleteAllDelayedDamage(): void { return untranslated('WeaponStore::deleteAllDelayedDamage') }
  resetWeaponTemplates(): void { return untranslated('WeaponStore::resetWeaponTemplates') }
  setDelayedDamage(weapon: WeaponTemplate | null, pos: Coord3D | null, whichFrame: number, sourceID: ObjectID, victimID: ObjectID, bonus: WeaponBonus): void { return untranslated('WeaponStore::setDelayedDamage') }
}

export class WeaponStore_WeaponDelayedDamageInfo {
  m_delayedWeapon: WeaponTemplate | null = null
  m_delayDamagePos: Coord3D = blank(() => new Coord3D())
  m_delayDamageFrame: number = 0
  m_delaySourceID: ObjectID = 0 as ObjectID
  m_delayIntendedVictimID: ObjectID = 0 as ObjectID
  m_bonus: WeaponBonus = blank(() => new WeaponBonus())
}
