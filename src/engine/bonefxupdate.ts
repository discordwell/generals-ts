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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BoneFXUpdate.h. Take this line away when the file is translated.

import { BodyDamageType, Coord3D, DamageTypeFlags, FXList, GameClientRandomVariable, GameLogicRandomVariable, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, ParticleSystemID, ParticleSystemTemplate, type Ref, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class BoneLocInfo {
  boneName: string = ''
}

export class BaseBoneListInfo {
  locInfo: BoneLocInfo = blank(() => new BoneLocInfo())
  gameClientDelay: GameClientRandomVariable = blank(() => new GameClientRandomVariable())
  gameLogicDelay: GameLogicRandomVariable = blank(() => new GameLogicRandomVariable())
  onlyOnce: boolean = false
}

export class BoneFXListInfo extends BaseBoneListInfo {
  fx: FXList | null = null
}

export class BoneOCLInfo extends BaseBoneListInfo {
  ocl: ObjectCreationList | null = null
}

export class BoneParticleSystemInfo extends BaseBoneListInfo {
  particleSysTemplate: ParticleSystemTemplate | null = null
}

export class BoneFXUpdateModuleData extends UpdateModuleData {
  m_damageFXTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_fxList: ((BoneFXListInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new BoneFXListInfo())))
  m_damageOCLTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_OCL: ((BoneOCLInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new BoneOCLInfo())))
  m_damageParticleTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_particleSystem: ((BoneParticleSystemInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new BoneParticleSystemInfo())))
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BoneFXUpdateModuleData::buildFieldParse') }
  static parseFXList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('BoneFXUpdateModuleData::parseFXList') }
  static parseObjectCreationList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('BoneFXUpdateModuleData::parseObjectCreationList') }
  static parseParticleSystem(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('BoneFXUpdateModuleData::parseParticleSystem') }
}

export class BoneFXUpdate extends UpdateModule {
  m_particleSystemIDs: (ParticleSystemID)[] = []
  m_nextFXFrame: ((number)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => 0))
  m_nextOCLFrame: ((number)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => 0))
  m_nextParticleSystemFrame: ((number)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => 0))
  m_FXBonePositions: ((Coord3D)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new Coord3D())))
  m_OCLBonePositions: ((Coord3D)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new Coord3D())))
  m_PSBonePositions: ((Coord3D)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 8 }, () => blank(() => new Coord3D())))
  m_curBodyState: BodyDamageType = 0 as BodyDamageType
  m_bonesResolved: (boolean)[] = Array.from({ length: 4 }, () => false)
  m_active: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('BoneFXUpdate::BoneFXUpdate') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BoneFXUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BoneFXUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BoneFXUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BoneFXUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('BoneFXUpdate::loadPostProcess') }
  getBoneFXUpdateModuleData(): BoneFXUpdateModuleData | null { return untranslated('BoneFXUpdate::getBoneFXUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BoneFXUpdate::friend_newModuleData') }
  override destroy(): void { return untranslated('BoneFXUpdate::~BoneFXUpdate') }
  changeBodyDamageState(oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('BoneFXUpdate::changeBodyDamageState') }
  stopAllBoneFX(): void { return untranslated('BoneFXUpdate::stopAllBoneFX') }
  override update(): UpdateSleepTime { return untranslated('BoneFXUpdate::update') }
  override onObjectCreated(): void { return untranslated('BoneFXUpdate::onObjectCreated') }
  resolveBoneLocations(): void { return untranslated('BoneFXUpdate::resolveBoneLocations') }
  doFXListAtBone(fxList: FXList | null, bonePosition: Coord3D | null): void { return untranslated('BoneFXUpdate::doFXListAtBone') }
  doOCLAtBone(ocl: ObjectCreationList | null, bonePosition: Coord3D | null): void { return untranslated('BoneFXUpdate::doOCLAtBone') }
  doParticleSystemAtBone(particleSystemTemplate: ParticleSystemTemplate | null, bonePosition: Coord3D | null): void { return untranslated('BoneFXUpdate::doParticleSystemAtBone') }
  killRunningParticleSystems(): void { return untranslated('BoneFXUpdate::killRunningParticleSystems') }
  computeNextClientFXTime(info: BaseBoneListInfo | null, nextFrame: Ref<number>): void { return untranslated('BoneFXUpdate::computeNextClientFXTime') }
  computeNextLogicFXTime(info: BaseBoneListInfo | null, nextFrame: Ref<number>): void { return untranslated('BoneFXUpdate::computeNextLogicFXTime') }
  initTimes(): void { return untranslated('BoneFXUpdate::initTimes') }
}
