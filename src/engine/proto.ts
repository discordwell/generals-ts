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

// Translated to TypeScript and changed: proto.cpp and proto.h. The loader of meshes stands in mesh.ts and that of the old HModels in hmdldef.ts.

import { untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import type { RenderObjClass } from './rendobj.ts'

/** Makes render objects of one name. The asset manager keeps these. */
export abstract class PrototypeClass {
  private NextHash: PrototypeClass | null = null
  abstract Get_Name(): string
  abstract Get_Class_ID(): number
  abstract Create(): RenderObjClass | null
  DeleteSelf(): void {}
  friend_setNextHash(n: PrototypeClass | null): void { this.NextHash = n }
  friend_getNextHash(): PrototypeClass | null { return this.NextHash }

  // Not translated yet.
  destroy(): void { return untranslated('PrototypeClass::~PrototypeClass') }
  set(that: PrototypeClass): PrototypeClass { return untranslated('PrototypeClass::operator=') }
}

/** Keeps an object and gives copies of it. */
export class PrimitivePrototypeClass extends PrototypeClass {
  Proto: RenderObjClass
  constructor(proto: RenderObjClass) {
    super()
    this.Proto = proto
  }
  Get_Name(): string { return this.Proto.Get_Name() }
  Get_Class_ID(): number { return this.Proto.Class_ID() }
  Create(): RenderObjClass { return this.Proto.Clone() }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('PrimitivePrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('PrimitivePrototypeClass::DeleteSelf') }
  override destroy(): void { return untranslated('PrimitivePrototypeClass::~PrimitivePrototypeClass') }
}

/** Recognizes a certain chunk type in a W3D file and creates a PrototypeClass from it. */
export abstract class PrototypeLoaderClass {
  abstract Chunk_Type(): number
  /** null if the chunk is broken. */
  abstract Load_W3D(cload: ChunkLoadClass): PrototypeClass | null

  // Not translated yet.
  destroy(): void { return untranslated('PrototypeLoaderClass::~PrototypeLoaderClass') }
  set(that: PrototypeLoaderClass): PrototypeLoaderClass { return untranslated('PrototypeLoaderClass::operator=') }
}
