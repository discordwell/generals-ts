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

// Translated to TypeScript and changed: ObjectStatusTypes.h, ObjectStatusTypes.cpp. Its names stand in bitflags.ts, OBJECT_STATUS_MASK_NONE in masks.ts.

import type { ObjectStatusMaskType, ObjectStatusTypes } from './all.ts'

export function TEST_OBJECT_STATUS_MASK(m: ObjectStatusMaskType, t: ObjectStatusTypes): boolean {
  return m.test(t)
}

export function TEST_OBJECT_STATUS_MASK_ANY(m: ObjectStatusMaskType, mask: ObjectStatusMaskType): boolean {
  return m.anyIntersectionWith(mask)
}

export function TEST_OBJECT_STATUS_MASK_MULTI(m: ObjectStatusMaskType, mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType): boolean {
  return m.testSetAndClear(mustBeSet, mustBeClear)
}

export function OBJECT_STATUS_MASK_ANY_SET(m: ObjectStatusMaskType): boolean {
  return m.any()
}

export function CLEAR_OBJECT_STATUS_MASK(m: ObjectStatusMaskType): void {
  m.clear()
}

export function SET_ALL_OBJECT_STATUS_MASK_BITS(m: ObjectStatusMaskType): void {
  m.clear()
  m.flip()
}

export function FLIP_OBJECT_STATUS_MASK(m: ObjectStatusMaskType): void {
  m.flip()
}
