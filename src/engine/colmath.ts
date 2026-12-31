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

// Translated to TypeScript and changed: colmath.h. The class of the C++ is spread over the files named here. The two operands of a function end its name.

import { colmathaabox } from './colmathaabox.ts'
import { colmathfrustum } from './colmathfrustum.ts'
import { colmathline } from './colmathline.ts'
import { colmathobbobb } from './colmathobbobb.ts'
import { colmathobbtri } from './colmathobbtri.ts'
import { colmathplane } from './colmathplane.ts'
import { colmathsphere } from './colmathsphere.ts'

/** Collide_ moves the first into the second. Overlap_Test_ says where the second is with respect to the first, Intersection_Test_ only whether they touch. */
export const CollisionMath = { ...colmathaabox, ...colmathfrustum, ...colmathline, ...colmathobbobb, ...colmathobbtri, ...colmathplane, ...colmathsphere }
