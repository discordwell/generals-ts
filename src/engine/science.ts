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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Science.h. Take this line away when the file is translated.

import { INI, Overridable, Player, type Ref, ScienceType, SubsystemInterface, untranslated } from './all.ts'

export class ScienceInfo extends Overridable {
  m_science: ScienceType = 0 as ScienceType
  m_name: string = ''
  m_description: string = ''
  m_rootSciences: (ScienceType)[] = []
  m_prereqSciences: (ScienceType)[] = []
  m_sciencePurchasePointCost: number = 0
  m_grantable: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('ScienceInfo::~ScienceInfo') }
  addRootSciences(v: (ScienceType)[]): void { return untranslated('ScienceInfo::addRootSciences') }
}

export class ScienceStore extends SubsystemInterface {
  m_sciences: (ScienceInfo | null)[] = []
  override destroy(): void { return untranslated('ScienceStore::~ScienceStore') }
  override init(): void { return untranslated('ScienceStore::init') }
  override reset(): void { return untranslated('ScienceStore::reset') }
  override update(): void { return untranslated('ScienceStore::update') }
  isValidScience(st: ScienceType): boolean { return untranslated('ScienceStore::isValidScience') }
  isScienceGrantable(st: ScienceType): boolean { return untranslated('ScienceStore::isScienceGrantable') }
  getNameAndDescription(st: ScienceType, name: Ref<string>, description: Ref<string>): boolean { return untranslated('ScienceStore::getNameAndDescription') }
  playerHasPrereqsForScience(player: Player | null, st: ScienceType): boolean { return untranslated('ScienceStore::playerHasPrereqsForScience') }
  playerHasRootPrereqsForScience(player: Player | null, st: ScienceType): boolean { return untranslated('ScienceStore::playerHasRootPrereqsForScience') }
  getSciencePurchaseCost(science: ScienceType): number { return untranslated('ScienceStore::getSciencePurchaseCost') }
  getScienceFromInternalName(name: string): ScienceType { return untranslated('ScienceStore::getScienceFromInternalName') }
  getInternalNameForScience(science: ScienceType): string { return untranslated('ScienceStore::getInternalNameForScience') }
  getPurchasableSciences(player: Player | null, purchasable: (ScienceType)[], potentiallyPurchasable: (ScienceType)[]): void { return untranslated('ScienceStore::getPurchasableSciences') }
  friend_lookupScience(scienceName: string | null): ScienceType { return untranslated('ScienceStore::friend_lookupScience') }
  static friend_parseScienceDefinition(ini: INI | null): void { return untranslated('ScienceStore::friend_parseScienceDefinition') }
  friend_getScienceNames(): (string)[] { return untranslated('ScienceStore::friend_getScienceNames') }
  findScienceInfo(st: ScienceType): ScienceInfo | null { return untranslated('ScienceStore::findScienceInfo') }
}
