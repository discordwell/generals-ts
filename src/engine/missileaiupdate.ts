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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/MissileAIUpdate.h. Take this line away when the file is translated.

import { AIUpdateInterface, AIUpdateModuleData, Coord3D, FXList, INI, KindOfMaskType, MissileAIUpdate_MissileStateType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemID, ParticleSystemTemplate, PhysicsBehavior, ProjectileUpdateInterface, Thing, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class MissileAIUpdateModuleData extends AIUpdateModuleData {
  m_tryToFollowTarget: boolean = false
  m_fuelLifetime: number = 0
  m_ignitionDelay: number = 0
  m_initialVel: number = 0
  m_initialDist: number = 0
  m_diveDistance: number = 0
  m_ignitionFX: FXList | null = null
  m_useWeaponSpeed: boolean = false
  m_detonateOnNoFuel: boolean = false
  m_garrisonHitKillCount: number = 0
  m_garrisonHitKillKindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_garrisonHitKillKindofNot: KindOfMaskType = null as unknown as KindOfMaskType
  m_garrisonHitKillFX: FXList | null = null
  m_distanceScatterWhenJammed: number = 0
  m_lockDistance: number = 0
  m_detonateCallsKill: boolean = false
  m_killSelfDelay: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('MissileAIUpdateModuleData::buildFieldParse') }
}

export class MissileAIUpdate extends AIUpdateInterface implements ProjectileUpdateInterface {
  m_state: MissileAIUpdate_MissileStateType = 0 as MissileAIUpdate_MissileStateType
  m_stateTimestamp: number = 0
  m_nextTargetTrackTime: number = 0
  m_launcherID: ObjectID = 0 as ObjectID
  m_victimID: ObjectID = 0 as ObjectID
  m_fuelExpirationDate: number = 0
  m_noTurnDistLeft: number = 0
  m_maxAccel: number = 0
  m_originalTargetPos: Coord3D = blank(() => new Coord3D())
  m_prevPos: Coord3D = blank(() => new Coord3D())
  m_extraBonusFlags: number = 0
  m_detonationWeaponTmpl: WeaponTemplate | null = null
  m_exhaustSysTmpl: ParticleSystemTemplate | null = null
  m_exhaustID: ParticleSystemID = 0 as ParticleSystemID
  m_framesTillDecoyed: number = 0
  m_isTrackingTarget: boolean = false
  m_isArmed: boolean = false
  m_noDamage: boolean = false
  m_isJammed: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('MissileAIUpdate::MissileAIUpdate') }
  override destroy(): void { return untranslated('MissileAIUpdate::~MissileAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('MissileAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('MissileAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('MissileAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('MissileAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('MissileAIUpdate::loadPostProcess') }
  getMissileAIUpdateModuleData(): MissileAIUpdateModuleData | null { return untranslated('MissileAIUpdate::getMissileAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('MissileAIUpdate::friend_newModuleData') }
  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('MissileAIUpdate::getProjectileUpdateInterface') }
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('MissileAIUpdate::projectileFireAtObjectOrPosition') }
  projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('MissileAIUpdate::projectileLaunchAtObjectOrPosition') }
  projectileHandleCollision(other: Object | null): boolean { return untranslated('MissileAIUpdate::projectileHandleCollision') }
  projectileIsArmed(): boolean { return untranslated('MissileAIUpdate::projectileIsArmed') }
  projectileGetLauncherID(): ObjectID { return untranslated('MissileAIUpdate::projectileGetLauncherID') }
  setFramesTillCountermeasureDiversionOccurs(frames: number): void { return untranslated('MissileAIUpdate::setFramesTillCountermeasureDiversionOccurs') }
  projectileNowJammed(): void { return untranslated('MissileAIUpdate::projectileNowJammed') }
  override processCollision(physics: PhysicsBehavior | null, other: Object | null): boolean { return untranslated('MissileAIUpdate::processCollision') }
  override update(): UpdateSleepTime { return untranslated('MissileAIUpdate::update') }
  override onDelete(): void { return untranslated('MissileAIUpdate::onDelete') }
  detonate(): void { return untranslated('MissileAIUpdate::detonate') }
  doPrelaunchState(): void { return untranslated('MissileAIUpdate::doPrelaunchState') }
  doLaunchState(): void { return untranslated('MissileAIUpdate::doLaunchState') }
  doIgnitionState(): void { return untranslated('MissileAIUpdate::doIgnitionState') }
  doAttackState(turnOK: boolean): void { return untranslated('MissileAIUpdate::doAttackState') }
  doKillState(): void { return untranslated('MissileAIUpdate::doKillState') }
  doKillSelfState(): void { return untranslated('MissileAIUpdate::doKillSelfState') }
  doDeadState(): void { return untranslated('MissileAIUpdate::doDeadState') }
  airborneTargetGone(): void { return untranslated('MissileAIUpdate::airborneTargetGone') }
  tossExhaust(): void { return untranslated('MissileAIUpdate::tossExhaust') }
  switchToState(s: MissileAIUpdate_MissileStateType): void { return untranslated('MissileAIUpdate::switchToState') }
}
