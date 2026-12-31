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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BunkerBusterBehavior.h. Take this line away when the file is translated.

import { BehaviorModuleData, DamageInfo, DieModuleInterface, FXList, INI, Module, ModuleData, MultiIniFieldParse, NameKeyType, ObjectID, Thing, UpdateModule, UpdateSleepTime, type UpgradeTemplate, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class BunkerBusterBehaviorModuleData extends BehaviorModuleData {
  m_upgradeRequired: string = ''
  m_detonationFX: FXList | null = null
  m_crashThroughBunkerFX: FXList | null = null
  m_crashThroughBunkerFXFrequency: number = 0
  m_seismicEffectRadius: number = 0
  m_seismicEffectMagnitude: number = 0
  m_shockwaveWeaponTemplate: WeaponTemplate | null = null
  m_occupantDamageWeaponTemplate: WeaponTemplate | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof BehaviorModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('BunkerBusterBehaviorModuleData::buildFieldParse') }
}

export class BunkerBusterBehavior extends UpdateModule implements DieModuleInterface {
  m_upgradeRequired: UpgradeTemplate | null = null
  m_victimID: ObjectID = 0 as ObjectID
  constructor(thing: Thing | null, modData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('BunkerBusterBehavior::BunkerBusterBehavior') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BunkerBusterBehavior::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BunkerBusterBehavior::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BunkerBusterBehavior::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BunkerBusterBehavior::xfer') }
  override loadPostProcess(): void { return untranslated('BunkerBusterBehavior::loadPostProcess') }
  getBunkerBusterBehaviorModuleData(): BunkerBusterBehaviorModuleData | null { return untranslated('BunkerBusterBehavior::getBunkerBusterBehaviorModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('BunkerBusterBehavior::friend_newModuleData') }
  override destroy(): void { return untranslated('BunkerBusterBehavior::~BunkerBusterBehavior') }
  static override getInterfaceMask(): number { return untranslated('BunkerBusterBehavior::getInterfaceMask') }
  override update(): UpdateSleepTime { return untranslated('BunkerBusterBehavior::update') }
  override onObjectCreated(): void { return untranslated('BunkerBusterBehavior::onObjectCreated') }
  override getDie(): DieModuleInterface | null { return untranslated('BunkerBusterBehavior::getDie') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('BunkerBusterBehavior::onDie') }
  bustTheBunker(): void { return untranslated('BunkerBusterBehavior::bustTheBunker') }
}
