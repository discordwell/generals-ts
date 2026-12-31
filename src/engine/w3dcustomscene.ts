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

// Translated to TypeScript and changed: W3DCustomScene.h.

/** How the scene is drawn: as always, or the alpha of a mask over the finished picture. */
export const CustomScenePassModes = { SCENE_PASS_DEFAULT: 0, SCENE_PASS_ALPHA_MASK: 1 } as const
export type CustomScenePassModes = (typeof CustomScenePassModes)[keyof typeof CustomScenePassModes]
