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

// Translated to TypeScript and changed: the loader and the prototype of distlod.cpp and distlod.h.

import { untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_DistLOD, type W3dDistLOD } from '../formats/w3d.ts'
import { W3D_CHUNK_LODMODEL } from '../formats/w3d_file.ts'
import { HLodClass, PrototypeClass, PrototypeLoaderClass, RenderObjClass_CLASSID_DISTLOD, WW3DAssetManager, type RenderObjClass } from './all.ts'

/** Levels of detail that change with the distance, obsolete. */
export class DistLODPrototypeClass extends PrototypeClass {
  private readonly Definition: W3dDistLOD
  constructor(def: W3dDistLOD) {
    super()
    this.Definition = def
  }
  Get_Name(): string { return this.Definition.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_DISTLOD }
  /** The C++ makes a DistLODClass, takes its models for an HLodClass and throws it away. It has them in the other order, the finest first. */
  Create(): RenderObjClass {
    const { Name, Lods } = this.Definition
    return new HLodClass(Name, Lods.map(lod => WW3DAssetManager.Get_Instance()!.Create_Render_Obj(lod.Name)!).reverse())
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('DistLODPrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('DistLODPrototypeClass::DeleteSelf') }
  override destroy(): void { return untranslated('DistLODPrototypeClass::~DistLODPrototypeClass') }
}
export class DistLODLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_LODMODEL }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const def = Load_DistLOD(cload)
    return def && new DistLODPrototypeClass(def)
  }
}
export const _DistLODLoader = new DistLODLoaderClass()
