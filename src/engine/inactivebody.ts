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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/InactiveBody.h. Take this line away when the file is translated.

import { ArmorSetType, BodyDamageType, BodyModule, DamageInfo, DamageInfoInput, Module, ModuleData, NameKeyType, Thing, VeterancyLevel, Xfer, untranslated } from './all.ts'

export class InactiveBody extends BodyModule {
  m_dieCalled: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof BodyModule>)); untranslated('InactiveBody::InactiveBody') }
  override destroy(): void { return untranslated('InactiveBody::~InactiveBody') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('InactiveBody::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('InactiveBody::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('InactiveBody::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('InactiveBody::xfer') }
  override loadPostProcess(): void { return untranslated('InactiveBody::loadPostProcess') }
  override attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('InactiveBody::attemptDamage') }
  override attemptHealing(damageInfo: DamageInfo | null): void { return untranslated('InactiveBody::attemptHealing') }
  override estimateDamage(damageInfo: DamageInfoInput): number { return untranslated('InactiveBody::estimateDamage') }
  override getHealth(): number { return untranslated('InactiveBody::getHealth') }
  override getDamageState(): BodyDamageType { return untranslated('InactiveBody::getDamageState') }
  override setDamageState(newState: BodyDamageType): void { return untranslated('InactiveBody::setDamageState') }
  override setAflame(setting: boolean): void { return untranslated('InactiveBody::setAflame') }
  override onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback: boolean): void { return untranslated('InactiveBody::onVeterancyLevelChanged') }
  override setArmorSetFlag(ast: ArmorSetType): void { return untranslated('InactiveBody::setArmorSetFlag') }
  override clearArmorSetFlag(ast: ArmorSetType): void { return untranslated('InactiveBody::clearArmorSetFlag') }
  override testArmorSetFlag(ast: ArmorSetType): boolean { return untranslated('InactiveBody::testArmorSetFlag') }
  override internalChangeHealth(delta: number): void { return untranslated('InactiveBody::internalChangeHealth') }
}
