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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/TransitionDamageFX.h. Take this line away when the file is translated.

import { BodyDamageType, Coord3D, DamageInfo, DamageModule, DamageModuleData, DamageTypeFlags, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, ParticleSystemID, ParticleSystemTemplate, Thing, Xfer, blank, untranslated } from './all.ts'

export class FXLocInfo {
  locType: unknown = null
  boneName: string = ''
  randomBone: boolean = false
  loc: Coord3D = blank(() => new Coord3D())
}

export class FXDamageFXListInfo {
  fx: FXList | null = null
  locInfo: FXLocInfo = blank(() => new FXLocInfo())
}

export class FXDamageOCLInfo {
  ocl: ObjectCreationList | null = null
  locInfo: FXLocInfo = blank(() => new FXLocInfo())
}

export class FXDamageParticleSystemInfo {
  particleSysTemplate: ParticleSystemTemplate | null = null
  locInfo: FXLocInfo = blank(() => new FXLocInfo())
}

export class TransitionDamageFXModuleData extends DamageModuleData {
  m_damageFXTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_fxList: ((FXDamageFXListInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => blank(() => new FXDamageFXListInfo())))
  m_damageOCLTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_OCL: ((FXDamageOCLInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => blank(() => new FXDamageOCLInfo())))
  m_damageParticleTypes: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_particleSystem: ((FXDamageParticleSystemInfo)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => blank(() => new FXDamageParticleSystemInfo())))
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DamageModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('TransitionDamageFXModuleData::buildFieldParse') }
  static parseFXList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TransitionDamageFXModuleData::parseFXList') }
  static parseObjectCreationList(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TransitionDamageFXModuleData::parseObjectCreationList') }
  static parseParticleSystem(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('TransitionDamageFXModuleData::parseParticleSystem') }
}

export class TransitionDamageFX extends DamageModule {
  m_particleSystemID: ((ParticleSystemID)[])[] = Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => 0 as ParticleSystemID))
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DamageModule>)); untranslated('TransitionDamageFX::TransitionDamageFX') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('TransitionDamageFX::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('TransitionDamageFX::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('TransitionDamageFX::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TransitionDamageFX::xfer') }
  override loadPostProcess(): void { return untranslated('TransitionDamageFX::loadPostProcess') }
  getTransitionDamageFXModuleData(): TransitionDamageFXModuleData | null { return untranslated('TransitionDamageFX::getTransitionDamageFXModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('TransitionDamageFX::friend_newModuleData') }
  override destroy(): void { return untranslated('TransitionDamageFX::~TransitionDamageFX') }
  override onDamage(damageInfo: DamageInfo | null): void { return untranslated('TransitionDamageFX::onDamage') }
  override onHealing(damageInfo: DamageInfo | null): void { return untranslated('TransitionDamageFX::onHealing') }
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('TransitionDamageFX::onBodyDamageStateChange') }
}
