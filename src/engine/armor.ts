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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Armor.h. Take this line away when the file is translated.

import { DamageType, INI, NameKeyType, SubsystemInterface, untranslated } from './all.ts'

export class ArmorTemplate {
  m_damageCoefficient: (number)[] = Array.from({ length: 38 }, () => 0)
  constructor() {  }
  clear(): void { return untranslated('ArmorTemplate::clear') }
  adjustDamage(t: DamageType, damage: number): number { return untranslated('ArmorTemplate::adjustDamage') }
  static parseArmorCoefficients(ini: INI | null, instance: void | null, arg2: void | null, userData: void | null): void { return untranslated('ArmorTemplate::parseArmorCoefficients') }
}

export class Armor {
  m_template: ArmorTemplate | null = null
  constructor(tmpl?: ArmorTemplate | null) { untranslated('Armor::Armor') }
  adjustDamage(t: DamageType, damage: number): number { return untranslated('Armor::adjustDamage') }
  clear(): void { return untranslated('Armor::clear') }
}

export class ArmorStore extends SubsystemInterface {
  m_armorTemplates: Map<NameKeyType, ArmorTemplate> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ArmorStore::~ArmorStore') }
  override init(): void { return untranslated('ArmorStore::init') }
  override reset(): void { return untranslated('ArmorStore::reset') }
  override update(): void { return untranslated('ArmorStore::update') }
  findArmorTemplate(name: string): ArmorTemplate | null { return untranslated('ArmorStore::findArmorTemplate') }
  makeArmor(tmpl: ArmorTemplate | null): Armor { return untranslated('ArmorStore::makeArmor') }
  static parseArmorDefinition(ini: INI | null): void { return untranslated('ArmorStore::parseArmorDefinition') }
}
