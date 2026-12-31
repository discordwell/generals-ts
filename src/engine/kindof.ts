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

// Translated to TypeScript and changed: KindOf.cpp and KindOf.h. The list of names is in bitflags.ts, the masks are in masks.ts.

import { KINDOFMASK_FS, type KindOfMaskType, KindOfType } from './all.ts'

export function TEST_KINDOFMASK(m: KindOfMaskType, t: KindOfType): boolean {
  return m.test(t)
}

export function TEST_KINDOFMASK_ANY(m: KindOfMaskType, mask: KindOfMaskType): boolean {
  return m.anyIntersectionWith(mask)
}

export function TEST_KINDOFMASK_MULTI(m: KindOfMaskType, mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): boolean {
  return m.testSetAndClear(mustBeSet, mustBeClear)
}

export function KINDOFMASK_ANY_SET(m: KindOfMaskType): boolean {
  return m.any()
}

export function CLEAR_KINDOFMASK(m: KindOfMaskType): void {
  m.clear()
}

export function SET_ALL_KINDOFMASK_BITS(m: KindOfMaskType): void {
  m.clear()
  m.flip()
}

export function FLIP_KINDOFMASK(m: KindOfMaskType): void {
  m.flip()
}

/** Changes nothing: masks.ts makes KINDOFMASK_FS with these bits, as the reference does. */
export function initKindOfMasks(): void {
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_FACTORY)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_BASE_DEFENSE)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_TECHNOLOGY)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_SUPPLY_DROPZONE)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_SUPERWEAPON)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_BLACK_MARKET)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_SUPPLY_CENTER)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_STRATEGY_CENTER)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_FAKE)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_INTERNET_CENTER)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_ADVANCED_TECH)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_BARRACKS)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_WARFACTORY)
  KINDOFMASK_FS.set(KindOfType.KINDOF_FS_AIRFIELD)
}
