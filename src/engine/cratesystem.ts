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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/CrateSystem.h. Take this line away when the file is translated.

import { type FieldParse, INI, KindOfMaskType, Overridable, ScienceType, SubsystemInterface, VeterancyLevel, untranslated } from './all.ts'

export class crateCreationEntry {
  crateName: string = ''
  crateChance: number = 0
}

export class CrateTemplate extends Overridable {
  static TheCrateTemplateFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_name: string = ''
  m_creationChance: number = 0
  m_veterancyLevel: VeterancyLevel = 0 as VeterancyLevel
  m_killedByTypeKindof: KindOfMaskType = null as unknown as KindOfMaskType
  m_killerScience: ScienceType = 0 as ScienceType
  m_possibleCrates: (crateCreationEntry)[] = []
  m_isOwnedByMaker: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('CrateTemplate::~CrateTemplate') }
  setName(name: string): void { return untranslated('CrateTemplate::setName') }
  getName(): string { return untranslated('CrateTemplate::getName') }
  getFieldParse(): FieldParse | null { return untranslated('CrateTemplate::getFieldParse') }
  static parseCrateCreationEntry(ini: INI | null, instance: void | null, store: void | null, arg3: void | null): void { return untranslated('CrateTemplate::parseCrateCreationEntry') }
}

export class CrateSystem extends SubsystemInterface {
  m_crateTemplateVector: (CrateTemplate | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('CrateSystem::~CrateSystem') }
  override init(): void { return untranslated('CrateSystem::init') }
  override reset(): void { return untranslated('CrateSystem::reset') }
  override update(): void { return untranslated('CrateSystem::update') }
  findCrateTemplate(name: string): CrateTemplate | null { return untranslated('CrateSystem::findCrateTemplate') }
  friend_findCrateTemplate(name: string): CrateTemplate | null { return untranslated('CrateSystem::friend_findCrateTemplate') }
  newCrateTemplate(name: string): CrateTemplate | null { return untranslated('CrateSystem::newCrateTemplate') }
  newCrateTemplateOverride(crateToOverride: CrateTemplate | null): CrateTemplate | null { return untranslated('CrateSystem::newCrateTemplateOverride') }
  static parseCrateTemplateDefinition(ini: INI | null): void { return untranslated('CrateSystem::parseCrateTemplateDefinition') }
}
