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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/CustomMatchPreferences.h. Take this line away when the file is translated.

import { Money, UserPreferences, untranslated } from './all.ts'

export class CustomMatchPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('CustomMatchPreferences::~CustomMatchPreferences') }
  setLastLadder(addr: string, port: number): void { return untranslated('CustomMatchPreferences::setLastLadder') }
  getLastLadderAddr(): string { return untranslated('CustomMatchPreferences::getLastLadderAddr') }
  getLastLadderPort(): number { return untranslated('CustomMatchPreferences::getLastLadderPort') }
  getPreferredFaction(): number { return untranslated('CustomMatchPreferences::getPreferredFaction') }
  setPreferredFaction(val: number): void { return untranslated('CustomMatchPreferences::setPreferredFaction') }
  getPreferredColor(): number { return untranslated('CustomMatchPreferences::getPreferredColor') }
  setPreferredColor(val: number): void { return untranslated('CustomMatchPreferences::setPreferredColor') }
  getChatSizeSlider(): number { return untranslated('CustomMatchPreferences::getChatSizeSlider') }
  setChatSizeSlider(val: number): void { return untranslated('CustomMatchPreferences::setChatSizeSlider') }
  getPreferredMap(): string { return untranslated('CustomMatchPreferences::getPreferredMap') }
  setPreferredMap(val: string): void { return untranslated('CustomMatchPreferences::setPreferredMap') }
  usesSystemMapDir(): boolean { return untranslated('CustomMatchPreferences::usesSystemMapDir') }
  setUsesSystemMapDir(val: boolean): void { return untranslated('CustomMatchPreferences::setUsesSystemMapDir') }
  usesLongGameList(): boolean { return untranslated('CustomMatchPreferences::usesLongGameList') }
  setUsesLongGameList(val: boolean): void { return untranslated('CustomMatchPreferences::setUsesLongGameList') }
  allowsObservers(): boolean { return untranslated('CustomMatchPreferences::allowsObservers') }
  setAllowsObserver(val: boolean): void { return untranslated('CustomMatchPreferences::setAllowsObserver') }
  getDisallowAsianText(): boolean { return untranslated('CustomMatchPreferences::getDisallowAsianText') }
  setDisallowAsianText(val: boolean): void { return untranslated('CustomMatchPreferences::setDisallowAsianText') }
  getDisallowNonAsianText(): boolean { return untranslated('CustomMatchPreferences::getDisallowNonAsianText') }
  setDisallowNonAsianText(val: boolean): void { return untranslated('CustomMatchPreferences::setDisallowNonAsianText') }
  getSuperweaponRestricted(): boolean { return untranslated('CustomMatchPreferences::getSuperweaponRestricted') }
  setSuperweaponRestricted(superweaponRestricted: boolean): void { return untranslated('CustomMatchPreferences::setSuperweaponRestricted') }
  getStartingCash(): Money { return untranslated('CustomMatchPreferences::getStartingCash') }
  setStartingCash(startingCash: Money): void { return untranslated('CustomMatchPreferences::setStartingCash') }
  getFactionsLimited(): boolean { return untranslated('CustomMatchPreferences::getFactionsLimited') }
  setFactionsLimited(factionsLimited: boolean): void { return untranslated('CustomMatchPreferences::setFactionsLimited') }
  getUseStats(): boolean { return untranslated('CustomMatchPreferences::getUseStats') }
  setUseStats(useStats: boolean): void { return untranslated('CustomMatchPreferences::setUseStats') }
}
