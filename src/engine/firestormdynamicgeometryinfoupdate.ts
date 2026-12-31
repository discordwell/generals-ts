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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/FirestormDynamicGeometryInfoUpdate.h. Take this line away when the file is translated.

import { DynamicGeometryInfoUpdate, DynamicGeometryInfoUpdateModuleData, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ParticleSystemID, ParticleSystemTemplate, Thing, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class FirestormDynamicGeometryInfoUpdateModuleData extends DynamicGeometryInfoUpdateModuleData {
  m_fxList: FXList | null = null
  m_particleSystem: (ParticleSystemTemplate | null)[] = Array.from({ length: 16 }, () => null)
  m_particleOffsetZ: number = 0
  m_scorchSize: number = 0
  m_delayBetweenDamageFrames: number = 0
  m_damageAmount: number = 0
  m_maxHeightForDamage: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof DynamicGeometryInfoUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('FirestormDynamicGeometryInfoUpdateModuleData::buildFieldParse') }
}

export class FirestormDynamicGeometryInfoUpdate extends DynamicGeometryInfoUpdate {
  m_myParticleSystemID: (ParticleSystemID)[] = Array.from({ length: 16 }, () => 0 as ParticleSystemID)
  m_effectsFired: boolean = false
  m_scorchPlaced: boolean = false
  m_lastDamageFrame: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DynamicGeometryInfoUpdate>)); untranslated('FirestormDynamicGeometryInfoUpdate::FirestormDynamicGeometryInfoUpdate') }
  override destroy(): void { return untranslated('FirestormDynamicGeometryInfoUpdate::~FirestormDynamicGeometryInfoUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('FirestormDynamicGeometryInfoUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('FirestormDynamicGeometryInfoUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('FirestormDynamicGeometryInfoUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('FirestormDynamicGeometryInfoUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('FirestormDynamicGeometryInfoUpdate::loadPostProcess') }
  getFirestormDynamicGeometryInfoUpdateModuleData(): FirestormDynamicGeometryInfoUpdateModuleData | null { return untranslated('FirestormDynamicGeometryInfoUpdate::getFirestormDynamicGeometryInfoUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('FirestormDynamicGeometryInfoUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('FirestormDynamicGeometryInfoUpdate::update') }
  doDamageScan(): void { return untranslated('FirestormDynamicGeometryInfoUpdate::doDamageScan') }
}
