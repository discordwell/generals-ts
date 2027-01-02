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

// Translated to TypeScript and changed: DrawableInfo.h.

import { type Drawable, DrawableInfo_ExtraRenderFlags, ObjectID } from './all.ts'

/** Binds the render objects of W3D to our own drawables. */
export class DrawableInfo {
  /** since we sometimes have drawables without objects, this points to a parent object from which we pull shroud status. */
  m_shroudStatusObjectID: ObjectID = ObjectID.INVALID_ID
  /** back to the drawable containing this DrawableInfo */
  m_drawable: Drawable | null = null
  /** extra render settings flags that are tied to render objects with drawables. */
  m_flags: number = DrawableInfo_ExtraRenderFlags.ERF_IS_NORMAL
  /** `looksOf` the thing that is shown, also when it is gone */
  m_looks = 0
  /** `answersOf` it, as somebody last saw it */
  m_answers = 0
}
