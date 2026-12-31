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

// Translated to TypeScript and changed: proxy.h.

import { untranslated } from './all.ts'
import { Matrix3D } from './matrix3d.ts'

/** A name at a place. */
export class ProxyClass {
  private Name: string
  private Transform = new Matrix3D()

  constructor(name = '', tm: Matrix3D | null = null) {
    this.Name = name
    if (tm) this.Transform.set(tm)
  }
  equals(src: ProxyClass): boolean { return this.Name === src.Name && this.Transform.equals(src.Transform) }
  Get_Name(): string { return this.Name }
  Set_Name(name: string): void { this.Name = name }
  Get_Transform(): Matrix3D { return this.Transform }
  Set_Transform(tm: Matrix3D): void { this.Transform.set(tm) }

  // Not translated yet.
  notEquals(src: ProxyClass): boolean { return untranslated('ProxyClass::operator!=') }
}
