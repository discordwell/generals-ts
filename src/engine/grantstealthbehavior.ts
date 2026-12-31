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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/GrantStealthBehavior.h. Take this line away when the file is translated.

import { INI, KindOfMaskType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ParticleSystemID, ParticleSystemTemplate, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Xfer, untranslated } from './all.ts'

export class GrantStealthBehaviorModuleData extends UpdateModuleData {
  m_initiallyActive: boolean = false
  m_singleBurst: boolean = false
  m_healingAmount: number = 0
  m_startRadius: number = 0
  m_finalRadius: number = 0
  m_radiusGrowRate: number = 0
  m_kindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_radiusParticleSystemTmpl: ParticleSystemTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('GrantStealthBehaviorModuleData::buildFieldParse') }
}

export class GrantStealthBehavior extends UpdateModule {
  m_radiusParticleSystemID: ParticleSystemID = 0 as ParticleSystemID
  m_currentScanRadius: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('GrantStealthBehavior::GrantStealthBehavior') }
  override destroy(): void { return untranslated('GrantStealthBehavior::~GrantStealthBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('GrantStealthBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('GrantStealthBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('GrantStealthBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GrantStealthBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('GrantStealthBehavior::loadPostProcess') }
  getGrantStealthBehaviorModuleData(): GrantStealthBehaviorModuleData | null { return untranslated('GrantStealthBehavior::getGrantStealthBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('GrantStealthBehavior::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('GrantStealthBehavior::update') }
  grantStealthToObject(obj: Object | null): void { return untranslated('GrantStealthBehavior::grantStealthToObject') }
}
