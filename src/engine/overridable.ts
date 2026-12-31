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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Overridable.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class Overridable {
  m_nextOverride: Overridable | null = null
  m_isOverride: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('Overridable::~Overridable') }
  getNextOverride(): Overridable | null { return untranslated('Overridable::getNextOverride') }
  getFinalOverride(): Overridable | null { return untranslated('Overridable::getFinalOverride') }
  setNextOverride(nextOverridable: Overridable | null): void { return untranslated('Overridable::setNextOverride') }
  friend_getNextOverride(): Overridable | null { return untranslated('Overridable::friend_getNextOverride') }
  friend_getFinalOverride(): Overridable | null { return untranslated('Overridable::friend_getFinalOverride') }
  markAsOverride(): void { return untranslated('Overridable::markAsOverride') }
  deleteOverrides(): Overridable | null { return untranslated('Overridable::deleteOverrides') }
}
