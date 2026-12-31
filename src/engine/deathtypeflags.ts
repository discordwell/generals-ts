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

// Translated to TypeScript and changed: of Damage.h the flags of the kinds of death. They stand apart from damage.ts because the INI reader needs them before any class.

export const DEATH_TYPE_FLAGS_ALL = 0xffffffff
export const DEATH_TYPE_FLAGS_NONE = 0

// DEATH_NORMAL is 0, so its bit is number -1: the processor takes 31 for it, and so does JavaScript. The reference counts the bits from 0, which the rules never see.
export function getDeathTypeFlag(flags: number, dt: number): boolean {
  return (flags & (1 << (dt - 1))) !== 0
}
export function setDeathTypeFlag(flags: number, dt: number): number {
  return (flags | (1 << (dt - 1))) >>> 0
}
export function clearDeathTypeFlag(flags: number, dt: number): number {
  return (flags & ~(1 << (dt - 1))) >>> 0
}
