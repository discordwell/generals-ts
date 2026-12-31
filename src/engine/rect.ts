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

// Translated to TypeScript and changed: WWMath/rect.h.

import { Vector2 } from './vector2.ts'

const fround = Math.fround

/** Its fields are floats: whoever gives a whole number gives one that a float can hold. */
export class RectClass {
  declare Left: number
  declare Top: number
  declare Right: number
  declare Bottom: number

  constructor(left = 0, top = 0, right = 0, bottom = 0) {
    this.Left = left
    this.Top = top
    this.Right = right
    this.Bottom = bottom
  }
  clone(): RectClass { return new RectClass(this.Left, this.Top, this.Right, this.Bottom) }

  set(r: RectClass): this {
    this.Left = r.Left
    this.Top = r.Top
    this.Right = r.Right
    this.Bottom = r.Bottom
    return this
  }
  Set(left: number, top: number, right: number, bottom: number): this {
    this.Left = left
    this.Top = top
    this.Right = right
    this.Bottom = bottom
    return this
  }

  Width(): number { return fround(this.Right - this.Left) }
  Height(): number { return fround(this.Bottom - this.Top) }
  Center(): Vector2 { return new Vector2(fround(fround(this.Left + this.Right) / 2), fround(fround(this.Top + this.Bottom) / 2)) }

  timesEquals(k: number): this { return this.Scale(k) }
  dividedByEquals(k: number): this { return this.Scale(fround(1 / k)) }
  Scale(k: number): this {
    this.Left = fround(this.Left * k)
    this.Top = fround(this.Top * k)
    this.Right = fround(this.Right * k)
    this.Bottom = fround(this.Bottom * k)
    return this
  }

  plusEquals(o: Vector2): this {
    this.Left = fround(this.Left + o.X)
    this.Top = fround(this.Top + o.Y)
    this.Right = fround(this.Right + o.X)
    this.Bottom = fround(this.Bottom + o.Y)
    return this
  }
  minusEquals(o: Vector2): this {
    this.Left = fround(this.Left - o.X)
    this.Top = fround(this.Top - o.Y)
    this.Right = fround(this.Right - o.X)
    this.Bottom = fround(this.Bottom - o.Y)
    return this
  }

  equals(rval: RectClass): boolean { return rval.Left === this.Left && rval.Right === this.Right && rval.Top === this.Top && rval.Bottom === this.Bottom }

}
