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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/DumbProjectileBehavior.h. Take this line away when the file is translated.

import { Coord3D, FXList, INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, ParticleSystemTemplate, ProjectileUpdateInterface, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponSlotType, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class DumbProjectileBehaviorModuleData extends UpdateModuleData {
  m_firstHeight: number = 0
  m_secondHeight: number = 0
  m_firstPercentIndent: number = 0
  m_secondPercentIndent: number = 0
  m_maxLifespan: number = 0
  m_tumbleRandomly: boolean = false
  m_orientToFlightPath: boolean = false
  m_detonateCallsKill: boolean = false
  m_garrisonHitKillCount: number = 0
  m_garrisonHitKillKindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_garrisonHitKillKindofNot: KindOfMaskType = null as unknown as KindOfMaskType
  m_garrisonHitKillFX: FXList | null = null
  m_flightPathAdjustDistPerFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('DumbProjectileBehaviorModuleData::buildFieldParse') }
}

export class DumbProjectileBehavior extends UpdateModule implements ProjectileUpdateInterface {
  m_launcherID: ObjectID = 0 as ObjectID
  m_victimID: ObjectID = 0 as ObjectID
  m_detonationWeaponTmpl: WeaponTemplate | null = null
  m_lifespanFrame: number = 0
  m_flightPath: (Coord3D)[] = []
  m_flightPathStart: Coord3D = blank(() => new Coord3D())
  m_flightPathEnd: Coord3D = blank(() => new Coord3D())
  m_flightPathSpeed: number = 0
  m_flightPathSegments: number = 0
  m_currentFlightPathStep: number = 0
  m_extraBonusFlags: number = 0
  m_hasDetonated: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('DumbProjectileBehavior::DumbProjectileBehavior') }
  override destroy(): void { return untranslated('DumbProjectileBehavior::~DumbProjectileBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('DumbProjectileBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('DumbProjectileBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('DumbProjectileBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DumbProjectileBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('DumbProjectileBehavior::loadPostProcess') }
  getDumbProjectileBehaviorModuleData(): DumbProjectileBehaviorModuleData | null { return untranslated('DumbProjectileBehavior::getDumbProjectileBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('DumbProjectileBehavior::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('DumbProjectileBehavior::update') }
  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('DumbProjectileBehavior::getProjectileUpdateInterface') }
  projectileLaunchAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('DumbProjectileBehavior::projectileLaunchAtObjectOrPosition') }
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void { return untranslated('DumbProjectileBehavior::projectileFireAtObjectOrPosition') }
  projectileHandleCollision(other: Object | null): boolean { return untranslated('DumbProjectileBehavior::projectileHandleCollision') }
  projectileIsArmed(): boolean { return untranslated('DumbProjectileBehavior::projectileIsArmed') }
  projectileGetLauncherID(): ObjectID { return untranslated('DumbProjectileBehavior::projectileGetLauncherID') }
  setFramesTillCountermeasureDiversionOccurs(frames: number): void { return untranslated('DumbProjectileBehavior::setFramesTillCountermeasureDiversionOccurs') }
  projectileNowJammed(): void { return untranslated('DumbProjectileBehavior::projectileNowJammed') }
  positionForLaunch(launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number): void { return untranslated('DumbProjectileBehavior::positionForLaunch') }
  detonate(): void { return untranslated('DumbProjectileBehavior::detonate') }
  calcFlightPath(recalcNumSegments: boolean): boolean { return untranslated('DumbProjectileBehavior::calcFlightPath') }
}
