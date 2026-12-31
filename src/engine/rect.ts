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
  Left: number
  Top: number
  Right: number
  Bottom: number

  constructor(left = 0, top = 0, right = 0, bottom = 0) {
    this.Left = left
    this.Top = top
    this.Right = right
    this.Bottom = bottom
  }
  static of_Vector2_Vector2(top_left: Vector2, bottom_right: Vector2): RectClass { return new RectClass(top_left.X, top_left.Y, bottom_right.X, bottom_right.Y) }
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
  Set_Vector2_Vector2(top_left: Vector2, bottom_right: Vector2): void { this.Set(top_left.X, top_left.Y, bottom_right.X, bottom_right.Y) }
  Set_RectClass(r: RectClass): void { this.set(r) }

  Width(): number { return fround(this.Right - this.Left) }
  Height(): number { return fround(this.Bottom - this.Top) }
  Center(): Vector2 { return new Vector2(fround(fround(this.Left + this.Right) / 2), fround(fround(this.Top + this.Bottom) / 2)) }
  Extent(): Vector2 { return new Vector2(fround(fround(this.Right - this.Left) / 2), fround(fround(this.Bottom - this.Top) / 2)) }
  Upper_Left(): Vector2 { return new Vector2(this.Left, this.Top) }
  Lower_Right(): Vector2 { return new Vector2(this.Right, this.Bottom) }
  Upper_Right(): Vector2 { return new Vector2(this.Right, this.Top) }
  Lower_Left(): Vector2 { return new Vector2(this.Left, this.Bottom) }

  timesEquals(k: number): this { return this.Scale(k) }
  dividedByEquals(k: number): this { return this.Scale(fround(1 / k)) }
  Scale_Relative_Center(k: number): this {
    const center = this.Center()
    this.minusEquals(center)
    this.Scale(k)
    this.plusEquals(center)
    return this
  }
  Scale(k: number): this {
    this.Left = fround(this.Left * k)
    this.Top = fround(this.Top * k)
    this.Right = fround(this.Right * k)
    this.Bottom = fround(this.Bottom * k)
    return this
  }
  Scale_Vector2(k: Vector2): this {
    this.Left = fround(this.Left * k.X)
    this.Top = fround(this.Top * k.Y)
    this.Right = fround(this.Right * k.X)
    this.Bottom = fround(this.Bottom * k.Y)
    return this
  }
  Inverse_Scale(k: Vector2): this {
    this.Left = fround(this.Left / k.X)
    this.Top = fround(this.Top / k.Y)
    this.Right = fround(this.Right / k.X)
    this.Bottom = fround(this.Bottom / k.Y)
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
  Inflate(o: Vector2): void {
    this.Left = fround(this.Left - o.X)
    this.Top = fround(this.Top - o.Y)
    this.Right = fround(this.Right + o.X)
    this.Bottom = fround(this.Bottom + o.Y)
  }
  /** Union */
  plusEquals_RectClass(r: RectClass): this {
    if (r.Left <= this.Left) this.Left = r.Left
    if (r.Top <= this.Top) this.Top = r.Top
    if (r.Right >= this.Right) this.Right = r.Right
    if (r.Bottom >= this.Bottom) this.Bottom = r.Bottom
    return this
  }

  equals(rval: RectClass): boolean { return rval.Left === this.Left && rval.Right === this.Right && rval.Top === this.Top && rval.Bottom === this.Bottom }

  Contains(pos: Vector2): boolean { return pos.X >= this.Left && pos.X <= this.Right && pos.Y >= this.Top && pos.Y <= this.Bottom }

  Snap_To_Units(u: Vector2): void {
    this.Left = fround(Math.trunc(fround(fround(this.Left / u.X) + 0.5)) * u.X)
    this.Right = fround(Math.trunc(fround(fround(this.Right / u.X) + 0.5)) * u.X)
    this.Top = fround(Math.trunc(fround(fround(this.Top / u.Y) + 0.5)) * u.Y)
    this.Bottom = fround(Math.trunc(fround(fround(this.Bottom / u.Y) + 0.5)) * u.Y)
  }
}
