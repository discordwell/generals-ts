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

// Translated to TypeScript and changed: w3derr.h.

/** The error codes which are returned by all WW3D functions that can fail */
export const WW3DErrorType = {
  WW3D_ERROR_OK: 0, WW3D_ERROR_GENERIC: 1, WW3D_ERROR_LOAD_FAILED: 2, WW3D_ERROR_SAVE_FAILED: 3, WW3D_ERROR_WINDOW_NOT_OPEN: 4, WW3D_ERROR_INITIALIZATION_FAILED: 5,
} as const
export type WW3DErrorType = (typeof WW3DErrorType)[keyof typeof WW3DErrorType]
