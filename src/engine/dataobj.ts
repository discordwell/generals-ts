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

// Translated to TypeScript and changed: of part_ldr.cpp and part_emt.cpp and their headers what an HLodClass asks of its models: name, kind and size. Whoever translates ParticleEmitterClass takes
// this file away. Dazzles, rings and spheres are left out: neither the game's files nor its code have any.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Emitter, type W3dEmitter } from '../formats/w3d.ts'
import { W3D_CHUNK_EMITTER } from '../formats/w3d_file.ts'
import { PrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_PARTICLEEMITTER, Vector3, untranslated, type AABoxClass, type SphereClass } from './all.ts'

const ZERO = new Vector3()

export class DataRenderObjClass extends RenderObjClass {
  readonly Definition: W3dEmitter
  constructor(def: W3dEmitter) {
    super()
    this.Definition = def
  }
  Clone(): RenderObjClass { return new DataRenderObjClass(this.Definition) }
  override Class_ID(): number { return RenderObjClass_CLASSID_PARTICLEEMITTER }
  override Get_Name(): string { return this.Definition.Name }
  Render(): void { untranslated('ParticleEmitterClass::Render') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.Init(ZERO, 0) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.Init(ZERO, ZERO) }
}

export class DataPrototypeClass extends PrototypeClass {
  readonly Definition: W3dEmitter
  constructor(def: W3dEmitter) {
    super()
    this.Definition = def
  }
  Get_Name(): string { return this.Definition.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_PARTICLEEMITTER }
  Create(): RenderObjClass { return new DataRenderObjClass(this.Definition) }
}

class DataLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_EMITTER }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const def = Load_Emitter(cload)
    return def && new DataPrototypeClass(def)
  }
}
/** Not one of the default loaders: W3DDisplay::init registers it. */
export const _ParticleEmitterLoader = new DataLoaderClass()
