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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/SlowDeathBehavior.h. Take this line away when the file is translated.

import { DamageInfo, DieModuleInterface, DieMuxData, DisabledMaskType, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectCreationList, SlowDeathPhaseType, Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponTemplate, Xfer, blank, untranslated } from './all.ts'

export class SlowDeathBehaviorModuleData extends UpdateModuleData {
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  m_sinkRate: number = 0
  m_probabilityModifier: number = 0
  m_modifierBonusPerOverkillPercent: number = 0
  m_sinkDelay: number = 0
  m_sinkDelayVariance: number = 0
  m_destructionAltitude: number = 0
  m_destructionDelay: number = 0
  m_destructionDelayVariance: number = 0
  m_fx: ((FXList | null)[])[] = Array.from({ length: 3 }, () => [])
  m_ocls: ((ObjectCreationList | null)[])[] = Array.from({ length: 3 }, () => [])
  m_weapons: ((WeaponTemplate | null)[])[] = Array.from({ length: 3 }, () => [])
  m_flingForce: number = 0
  m_flingForceVariance: number = 0
  m_flingPitch: number = 0
  m_flingPitchVariance: number = 0
  m_maskOfLoadedEffects: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('SlowDeathBehaviorModuleData::buildFieldParse') }
  hasNonLodEffects(): boolean { return untranslated('SlowDeathBehaviorModuleData::hasNonLodEffects') }
}

export class SlowDeathBehaviorInterface {
  beginSlowDeath(damageInfo: DamageInfo | null): void { return untranslated('SlowDeathBehaviorInterface::beginSlowDeath = 0') }
  getProbabilityModifier(damageInfo: DamageInfo | null): number { return untranslated('SlowDeathBehaviorInterface::getProbabilityModifier = 0') }
  isDieApplicable(damageInfo: DamageInfo | null): boolean { return untranslated('SlowDeathBehaviorInterface::isDieApplicable = 0') }
}

export class SlowDeathBehavior extends UpdateModule implements DieModuleInterface, SlowDeathBehaviorInterface {
  m_sinkFrame: number = 0
  m_midpointFrame: number = 0
  m_destructionFrame: number = 0
  m_acceleratedTimeScale: number = 0
  m_flags: number = 0
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('SlowDeathBehavior::SlowDeathBehavior') }
  override destroy(): void { return untranslated('SlowDeathBehavior::~SlowDeathBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('SlowDeathBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('SlowDeathBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('SlowDeathBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SlowDeathBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('SlowDeathBehavior::loadPostProcess') }
  getSlowDeathBehaviorModuleData(): SlowDeathBehaviorModuleData | null { return untranslated('SlowDeathBehavior::getSlowDeathBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('SlowDeathBehavior::friend_newModuleData') }
  static override getInterfaceMask(): number { return untranslated('SlowDeathBehavior::getInterfaceMask') }
  override getDie(): DieModuleInterface | null { return untranslated('SlowDeathBehavior::getDie') }
  override update(): UpdateSleepTime { return untranslated('SlowDeathBehavior::update') }
  override getSlowDeathBehaviorInterface(): SlowDeathBehaviorInterface | null { return untranslated('SlowDeathBehavior::getSlowDeathBehaviorInterface') }
  override getDisabledTypesToProcess(): DisabledMaskType { return untranslated('SlowDeathBehavior::getDisabledTypesToProcess') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('SlowDeathBehavior::onDie') }
  beginSlowDeath(damageInfo: DamageInfo | null): void { return untranslated('SlowDeathBehavior::beginSlowDeath') }
  getProbabilityModifier(damageInfo: DamageInfo | null): number { return untranslated('SlowDeathBehavior::getProbabilityModifier') }
  isDieApplicable(damageInfo: DamageInfo | null): boolean { return untranslated('SlowDeathBehavior::isDieApplicable') }
  doPhaseStuff(sdphase: SlowDeathPhaseType): void { return untranslated('SlowDeathBehavior::doPhaseStuff') }
  isSlowDeathActivated(): boolean { return untranslated('SlowDeathBehavior::isSlowDeathActivated') }
  getDestructionFrame(): number { return untranslated('SlowDeathBehavior::getDestructionFrame') }
}
