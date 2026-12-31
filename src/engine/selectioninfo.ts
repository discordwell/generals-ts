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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/SelectionInfo.h. Take this line away when the file is translated.

import { Drawable, KindOfMaskType, untranslated } from './all.ts'

export class SelectionInfo {
  currentCountEnemies: number = 0
  currentCountCivilians: number = 0
  currentCountMine: number = 0
  currentCountMineInfantry: number = 0
  currentCountMineBuildings: number = 0
  currentCountFriends: number = 0
  newCountEnemies: number = 0
  newCountCivilians: number = 0
  newCountMine: number = 0
  newCountMineBuildings: number = 0
  newCountFriends: number = 0
  newCountGarrisonableBuildings: number = 0
  newCountCrates: number = 0
  selectEnemies: boolean = false
  selectCivilians: boolean = false
  selectMine: boolean = false
  selectMineBuildings: boolean = false
  selectFriends: boolean = false
  constructor() {  }
}

export class PickDrawableStruct {
  drawableListToFill: (Drawable | null)[] | null = null
  forceAttackMode: boolean = false
  kindofsToMatch: KindOfMaskType = null as unknown as KindOfMaskType
  constructor() {  }
}

export function contextCommandForNewSelection(currentlySelectedDrawables: (Drawable | null)[] | null, newlySelectedDrawables: (Drawable | null)[] | null, outSelectionInfo: SelectionInfo | null, selectionIsPoint: boolean): boolean { return untranslated('contextCommandForNewSelection') }

export function getPickTypesForContext(forceAttackMode: boolean): number { return untranslated('getPickTypesForContext') }

export function getPickTypesForCurrentSelection(forceAttackMode: boolean): number { return untranslated('getPickTypesForCurrentSelection') }

export function translatePickTypesToKindof(pickTypes: number, outmask: KindOfMaskType): void { return untranslated('translatePickTypesToKindof') }

export function addDrawableToList(draw: Drawable | null, userData: void | null): boolean { return untranslated('addDrawableToList') }
