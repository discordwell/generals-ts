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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/BoneFXDamage.h. Take this line away when the file is translated.

import { BodyDamageType, DamageInfo, DamageModule, Module, ModuleData, NameKeyType, Thing, Xfer, untranslated } from './all.ts'

export class BoneFXDamage extends DamageModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof DamageModule>)); untranslated('BoneFXDamage::BoneFXDamage') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('BoneFXDamage::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('BoneFXDamage::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('BoneFXDamage::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('BoneFXDamage::xfer') }
  override loadPostProcess(): void { return untranslated('BoneFXDamage::loadPostProcess') }
  override destroy(): void { return untranslated('BoneFXDamage::~BoneFXDamage') }
  override onDamage(damageInfo: DamageInfo | null): void { return untranslated('BoneFXDamage::onDamage') }
  override onHealing(damageInfo: DamageInfo | null): void { return untranslated('BoneFXDamage::onHealing') }
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('BoneFXDamage::onBodyDamageStateChange') }
  override onObjectCreated(): void { return untranslated('BoneFXDamage::onObjectCreated') }
}
