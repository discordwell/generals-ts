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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/SkirmishPreferences.h. Take this line away when the file is translated.

import { Money, UserPreferences, untranslated } from './all.ts'

export class SkirmishPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('SkirmishPreferences::~SkirmishPreferences') }
  override write(): boolean { return untranslated('SkirmishPreferences::write') }
  getSlotList(): string { return untranslated('SkirmishPreferences::getSlotList') }
  setSlotList(): void { return untranslated('SkirmishPreferences::setSlotList') }
  getUserName(): string { return untranslated('SkirmishPreferences::getUserName') }
  getPreferredFaction(): number { return untranslated('SkirmishPreferences::getPreferredFaction') }
  getPreferredColor(): number { return untranslated('SkirmishPreferences::getPreferredColor') }
  getPreferredMap(): string { return untranslated('SkirmishPreferences::getPreferredMap') }
  usesSystemMapDir(): boolean { return untranslated('SkirmishPreferences::usesSystemMapDir') }
  getSuperweaponRestricted(): boolean { return untranslated('SkirmishPreferences::getSuperweaponRestricted') }
  setSuperweaponRestricted(superweaponRestricted: boolean): void { return untranslated('SkirmishPreferences::setSuperweaponRestricted') }
  getStartingCash(): Money { return untranslated('SkirmishPreferences::getStartingCash') }
  setStartingCash(startingCash: Money): void { return untranslated('SkirmishPreferences::setStartingCash') }
}
