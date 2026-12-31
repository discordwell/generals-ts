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

// Translated to TypeScript and changed: robjlist.h. References to render objects are not counted (rendobj.ts), so all four are plain lists.

import { MultiListClass, MultiListIterator } from './multilist.ts'
import type { RenderObjClass } from './rendobj.ts'

export class NonRefRenderObjListClass extends MultiListClass<RenderObjClass> {}
export class NonRefRenderObjListIterator extends MultiListIterator<RenderObjClass> {}
export class RefRenderObjListClass extends MultiListClass<RenderObjClass> {}
export class RefRenderObjListIterator extends MultiListIterator<RenderObjClass> {}
