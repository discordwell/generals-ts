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

// Translated to TypeScript and changed: hmdldef.cpp, hmdldef.h and the loader of HModels in proto.cpp. An HModel is the older kind of model, and becomes an HLodClass with one level.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_HModel, type W3dHModel } from '../formats/w3d.ts'
import { W3D_CHUNK_HMODEL } from '../formats/w3d_file.ts'
import { HLodClass, PrototypeClass, PrototypeLoaderClass, RenderObjClass_CLASSID_HLOD, type RenderObjClass } from './all.ts'

export type HModelDefClass = W3dHModel

export class HModelPrototypeClass extends PrototypeClass {
  readonly HModelDef: HModelDefClass
  constructor(def: HModelDefClass) {
    super()
    this.HModelDef = def
  }
  Get_Name(): string { return this.HModelDef.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_HLOD }
  Create(): RenderObjClass { return new HLodClass(this.HModelDef) }
}
export class HModelLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_HMODEL }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const hdef = Load_HModel(cload)
    return hdef && new HModelPrototypeClass(hdef)
  }
}
export const _HModelLoader = new HModelLoaderClass()
