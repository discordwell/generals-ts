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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/QuickmatchPreferences.h. Take this line away when the file is translated.

import { UserPreferences, untranslated } from './all.ts'

export class QuickMatchPreferences extends UserPreferences {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UserPreferences>));  }
  override destroy(): void { return untranslated('QuickMatchPreferences::~QuickMatchPreferences') }
  setMapSelected(mapName: string, selected: boolean): void { return untranslated('QuickMatchPreferences::setMapSelected') }
  isMapSelected(mapName: string): boolean { return untranslated('QuickMatchPreferences::isMapSelected') }
  setLastLadder(addr: string, port: number): void { return untranslated('QuickMatchPreferences::setLastLadder') }
  getLastLadderAddr(): string { return untranslated('QuickMatchPreferences::getLastLadderAddr') }
  getLastLadderPort(): number { return untranslated('QuickMatchPreferences::getLastLadderPort') }
  setMaxDisconnects(val: number): void { return untranslated('QuickMatchPreferences::setMaxDisconnects') }
  getMaxDisconnects(): number { return untranslated('QuickMatchPreferences::getMaxDisconnects') }
  setMaxPoints(val: number): void { return untranslated('QuickMatchPreferences::setMaxPoints') }
  getMaxPoints(): number { return untranslated('QuickMatchPreferences::getMaxPoints') }
  setMinPoints(val: number): void { return untranslated('QuickMatchPreferences::setMinPoints') }
  getMinPoints(): number { return untranslated('QuickMatchPreferences::getMinPoints') }
  setWaitTime(val: number): void { return untranslated('QuickMatchPreferences::setWaitTime') }
  getWaitTime(): number { return untranslated('QuickMatchPreferences::getWaitTime') }
  setNumPlayers(val: number): void { return untranslated('QuickMatchPreferences::setNumPlayers') }
  getNumPlayers(): number { return untranslated('QuickMatchPreferences::getNumPlayers') }
  setMaxPing(val: number): void { return untranslated('QuickMatchPreferences::setMaxPing') }
  getMaxPing(): number { return untranslated('QuickMatchPreferences::getMaxPing') }
  setColor(val: number): void { return untranslated('QuickMatchPreferences::setColor') }
  getColor(): number { return untranslated('QuickMatchPreferences::getColor') }
  setSide(val: number): void { return untranslated('QuickMatchPreferences::setSide') }
  getSide(): number { return untranslated('QuickMatchPreferences::getSide') }
}
