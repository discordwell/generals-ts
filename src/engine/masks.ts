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

// Translated to TypeScript and changed: macros with parameters, and masks, of KindOf.h, KindOf.cpp, DisabledTypes.h, DisabledTypes.cpp, ObjectStatusTypes.h, ObjectStatusTypes.cpp,
// ModelState.h, Upgrade.h, SpecialPowerMaskType.h, StateMachine.h, UpdateModule.h, Damage.h and LocomotorSet.h.

import { DisabledMaskType, KindOfMaskType, ModelConditionFlags, ObjectStatusMaskType, SpecialPowerMaskType, UpgradeMaskType } from './bitflags.ts'
import { type BodyDamageType, KindOfType, type StateReturnType, type UpdateSleepTime } from './enums.ts'

/** MAKE_KINDOF_MASK2 and the others with a number are the same function here. Each call makes an object: keep a mask that a loop needs. */
export const MAKE_KINDOF_MASK = (...bits: number[]): KindOfMaskType => new KindOfMaskType(KindOfMaskType.kInit, ...bits)
export const MAKE_DISABLED_MASK = (...bits: number[]): DisabledMaskType => new DisabledMaskType(DisabledMaskType.kInit, ...bits)
export const MAKE_OBJECT_STATUS_MASK = (...bits: number[]): ObjectStatusMaskType => new ObjectStatusMaskType(ObjectStatusMaskType.kInit, ...bits)
export const MAKE_MODELCONDITION_MASK = (...bits: number[]): ModelConditionFlags => new ModelConditionFlags(ModelConditionFlags.kInit, ...bits)
export const MAKE_UPGRADE_MASK = (...bits: number[]): UpgradeMaskType => new UpgradeMaskType(UpgradeMaskType.kInit, ...bits)
export const MAKE_SPECIALPOWER_MASK = (...bits: number[]): SpecialPowerMaskType => new SpecialPowerMaskType(SpecialPowerMaskType.kInit, ...bits)

// Nobody may change one of these. clone() first.
export const KINDOFMASK_NONE = MAKE_KINDOF_MASK()
export const KINDOFMASK_FS = MAKE_KINDOF_MASK(KindOfType.KINDOF_FS_FACTORY, KindOfType.KINDOF_FS_BASE_DEFENSE, KindOfType.KINDOF_FS_TECHNOLOGY, KindOfType.KINDOF_FS_SUPPLY_DROPZONE, KindOfType.KINDOF_FS_SUPERWEAPON, KindOfType.KINDOF_FS_BLACK_MARKET, KindOfType.KINDOF_FS_SUPPLY_CENTER, KindOfType.KINDOF_FS_STRATEGY_CENTER, KindOfType.KINDOF_FS_FAKE, KindOfType.KINDOF_FS_INTERNET_CENTER, KindOfType.KINDOF_FS_ADVANCED_TECH, KindOfType.KINDOF_FS_BARRACKS, KindOfType.KINDOF_FS_WARFACTORY, KindOfType.KINDOF_FS_AIRFIELD)
export const DISABLEDMASK_NONE = MAKE_DISABLED_MASK()
export const DISABLEDMASK_ALL = MAKE_DISABLED_MASK(...Array.from({ length: 13 }, (_, i) => i))
export const OBJECT_STATUS_MASK_NONE = MAKE_OBJECT_STATUS_MASK()

export const UPDATE_SLEEP = (numFrames: number): UpdateSleepTime => numFrames as UpdateSleepTime
export const STATE_SLEEP = (numFrames: number): StateReturnType => numFrames as StateReturnType
export const STATE_SLEEP_FOREVER = STATE_SLEEP(0x3fffffff)
export const IS_STATE_SLEEP = (ret: StateReturnType): boolean => ret > 0
export const GET_STATE_SLEEP_FRAMES = (ret: StateReturnType): number => ret >>> 0
export const IS_CONDITION_WORSE = (a: BodyDamageType, b: BodyDamageType): boolean => a > b
export const IS_CONDITION_BETTER = (a: BodyDamageType, b: BodyDamageType): boolean => a < b
export const NO_SURFACES = 0x0000
export const ALL_SURFACES = 0xffff
