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

// Translated to TypeScript and changed: DisabledTypes.h and DisabledTypes.cpp.

import { DISABLEDMASK_ALL, DisabledMaskType, DisabledType } from './all.ts'

export function TEST_DISABLEDMASK(m: DisabledMaskType, t: DisabledType): boolean {
  return m.test(t)
}

export function TEST_DISABLEDMASK_ANY(m: DisabledMaskType, mask: DisabledMaskType): boolean {
  return m.anyIntersectionWith(mask)
}

export function TEST_DISABLEDMASK_MULTI(m: DisabledMaskType, mustBeSet: DisabledMaskType, mustBeClear: DisabledMaskType): boolean {
  return m.testSetAndClear(mustBeSet, mustBeClear)
}

export function DISABLEDMASK_ANY_SET(m: DisabledMaskType): boolean {
  return m.any()
}

export function CLEAR_DISABLEDMASK(m: DisabledMaskType): void {
  m.clear()
}

export function SET_ALL_DISABLEDMASK_BITS(m: DisabledMaskType): void {
  m.clear()
  m.flip()
}

export function FLIP_DISABLEDMASK(m: DisabledMaskType): void {
  m.flip()
}

/** DISABLEDMASK_ALL has its bits from the start here, as in the reference. */
export function initDisabledMasks(): void {
  SET_ALL_DISABLEDMASK_BITS(DISABLEDMASK_ALL)
}
