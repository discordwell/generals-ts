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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/NeutronMissileUpdate.h. Take this line away when the file is translated.

import { Coord3D, DamageInfo, DieModuleInterface, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, NeutronMissileUpdate_MissileStateType, Object, ObjectID, ParticleSystemTemplate, ProjectileUpdateInterface, RadiusDecal, RadiusDecalTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class NeutronMissileUpdateModuleData extends UpdateModuleData {
  m_initialDist: number = 0
  m_maxTurnRate: number = 0
  m_forwardDamping: number = 0
  m_relativeSpeed: number = 0
  m_targetFromDirectlyAbove: number = 0
  m_specialAccelFactor: number = 0
  m_specialSpeedTime: number = 0
  m_specialSpeedHeight: number = 0
  m_specialJitterDistance: number = 0
  m_launchFX: FXList | null = null
  m_ignitionFX: FXList | null = null
  m_deliveryDecalTemplate: RadiusDecalTemplate = blank(() => new RadiusDecalTemplate())
  m_deliveryDecalRadius: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('NeutronMissileUpdateModuleData::buildFieldParse') }
}

export class NeutronMissileUpdate extends UpdateModule implements DieModuleInterface, ProjectileUpdateInterface {
  m_state: NeutronMissileUpdate_MissileStateType = 0 as NeutronMissileUpdate_MissileStateType
  m_targetPos: Coord3D = blank(() => new Coord3D())
  m_intermedPos: Coord3D = blank(() => new Coord3D())
  m_launcherID: ObjectID = 0 as ObjectID
  m_attach_wslot: WeaponSlotType = 0 as WeaponSlotType
  m_attach_specificBarrelToUse: number = 0
  m_accel: Coord3D = blank(() => new Coord3D())
  m_vel: Coord3D = blank(() => new Coord3D())
  m_stateTimestamp: number = 0
  m_isLaunched: boolean = false
  m_isArmed: boolean = false
  m_noTurnDistLeft: number = 0
  m_reachedIntermediatePos: boolean = false
  m_frameAtLaunch: number = 0
  m_heightAtLaunch: number = 0
  m_deliveryDecal: RadiusDecal = blank(() => new RadiusDecal())
  m_exhaustSysTmpl: ParticleSystemTemplate | null = null
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('NeutronMissileUpdate::NeutronMissileUpdate') }
  override destroy(): void { return untranslated('NeutronMissileUpdate::~NeutronMissileUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('NeutronMissileUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('NeutronMissileUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('NeutronMissileUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('NeutronMissileUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('NeutronMissileUpdate::loadPostProcess') }
  getNeutronMissileUpdateModuleData(): NeutronMissileUpdateModuleData | null { return untranslated('NeutronMissileUpdate::getNeutronMissileUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('NeutronMissileUpdate::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('NeutronMissileUpdate::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('NeutronMissileUpdate::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('NeutronMissileUpdate::onDie') }
  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('NeutronMissileUpdate::getProjectileUpdateInterface') }
  projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('NeutronMissileUpdate::projectileLaunchAtObjectOrPosition') }
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('NeutronMissileUpdate::projectileFireAtObjectOrPosition') }
  projectileIsArmed(): boolean { return untranslated('NeutronMissileUpdate::projectileIsArmed') }
  projectileGetLauncherID(): ObjectID { return untranslated('NeutronMissileUpdate::projectileGetLauncherID') }
  projectileHandleCollision(other: Object | null): boolean { return untranslated('NeutronMissileUpdate::projectileHandleCollision') }
  getVelocity(): Coord3D | null { return untranslated('NeutronMissileUpdate::getVelocity') }
  setFramesTillCountermeasureDiversionOccurs(frames: number): void { return untranslated('NeutronMissileUpdate::setFramesTillCountermeasureDiversionOccurs') }
  projectileNowJammed(): void { return untranslated('NeutronMissileUpdate::projectileNowJammed') }
  override update(): UpdateSleepTime { return untranslated('NeutronMissileUpdate::update') }
  override onDelete(): void { return untranslated('NeutronMissileUpdate::onDelete') }
  doLaunch(): void { return untranslated('NeutronMissileUpdate::doLaunch') }
  doAttack(): void { return untranslated('NeutronMissileUpdate::doAttack') }
  detonate(): void { return untranslated('NeutronMissileUpdate::detonate') }
}
