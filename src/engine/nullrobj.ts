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

// Translated to TypeScript and changed: nullrobj.cpp and nullrobj.h.

import { untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Null } from '../formats/w3d.ts'
import { W3D_CHUNK_NULL_OBJECT } from '../formats/w3d_file.ts'
import { PrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_NULL, type AABoxClass, type SphereClass } from './all.ts'

const RADIUS = Math.fround(0.1)

/** An object that is nothing but a place. */
export class Null3DObjClass extends RenderObjClass {
  protected Name: string
  constructor(name = 'NULL') {
    super()
    this.Name = name
  }
  override set(that: Null3DObjClass): this {
    this.Name = that.Name
    return super.set(that)
  }
  /** The copy takes only the name. */
  Clone(): RenderObjClass { return new Null3DObjClass(this.Name) }
  override Class_ID(): number { return RenderObjClass_CLASSID_NULL }
  override Get_Name(): string { return this.Name }
  Render(): void {}
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    sphere.Center.Set(0, 0, 0)
    sphere.Radius = RADIUS
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    box.Center.Set(0, 0, 0)
    box.Extent.Set(RADIUS, RADIUS, RADIUS)
  }

  // Not translated yet.
  set_Null3DObjClass(that: Null3DObjClass): Null3DObjClass { return untranslated('Null3DObjClass::operator=(const Null3DObjClass &)') }
}

export class NullPrototypeClass extends PrototypeClass {
  private readonly Name: string
  constructor(name = 'NULL') {
    super()
    this.Name = name
  }
  Get_Name(): string { return this.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_NULL }
  Create(): RenderObjClass { return new Null3DObjClass(this.Name) }

  // Not translated yet.
  Definition: unknown = null
  glueEnforcer(): number { return untranslated('NullPrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('NullPrototypeClass::DeleteSelf') }
}
export class NullLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_NULL_OBJECT }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const definition = Load_Null(cload)
    return definition && new NullPrototypeClass(definition.Name)
  }
}
export const _NullLoader = new NullLoaderClass()
