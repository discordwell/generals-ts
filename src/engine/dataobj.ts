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

// Translated to TypeScript and changed: of dazzle.cpp, ringobj.cpp, sphereobj.cpp, part_ldr.cpp and part_emt.cpp and their headers what an HLodClass asks of its models: name, kind and size.
//
// One class stands for DazzleRenderObjClass, RingRenderObjClass, SphereRenderObjClass and ParticleEmitterClass, which only draw. It holds the data of the file. Whoever translates one of
// them takes it out here.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Dazzle, Load_Emitter, Load_Ring, Load_Sphere, type W3dDazzle, type W3dEmitter, type W3dRing, type W3dSphere } from '../formats/w3d.ts'
import { W3D_CHUNK_DAZZLE, W3D_CHUNK_EMITTER, W3D_CHUNK_RING, W3D_CHUNK_SPHERE } from '../formats/w3d_file.ts'
import {
  PrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_DAZZLE, RenderObjClass_CLASSID_PARTICLEEMITTER, RenderObjClass_CLASSID_RING,
  RenderObjClass_CLASSID_SPHERE, Vector3, untranslated, type AABoxClass, type SphereClass,
} from './all.ts'

type Definition = W3dDazzle | W3dRing | W3dSphere | W3dEmitter
const classes = {
  dazzle: RenderObjClass_CLASSID_DAZZLE, ring: RenderObjClass_CLASSID_RING, sphere: RenderObjClass_CLASSID_SPHERE, emitter: RenderObjClass_CLASSID_PARTICLEEMITTER,
}

export class DataRenderObjClass extends RenderObjClass {
  readonly Definition: Definition
  private readonly ObjSpaceCenter = new Vector3()
  private readonly ObjSpaceExtent = new Vector3()

  constructor(def: Definition) {
    super()
    this.Definition = def
    if (def.kind !== 'ring' && def.kind !== 'sphere') return
    const { Center, Extent } = def.Definition
    this.ObjSpaceCenter.Set(Center.X, Center.Y, Center.Z)
    this.ObjSpaceExtent.Set(Extent.X, Extent.Y, Extent.Z)
  }
  Clone(): RenderObjClass { return new DataRenderObjClass(this.Definition) }
  override Class_ID(): number { return classes[this.Definition.kind] }
  /** A dazzle has no name of its own. */
  override Get_Name(): string { return this.Definition.kind === 'dazzle' ? super.Get_Name() : this.Definition.Name }
  Render(): void { untranslated(`${this.Definition.kind}: Render`) }
  /** The size of a dazzle depends on its type, which is not read here: it is 0, as that of an emitter. */
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.Init(this.ObjSpaceCenter, this.ObjSpaceExtent.Length()) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.Init(this.ObjSpaceCenter, this.ObjSpaceExtent) }
}

export class DataPrototypeClass extends PrototypeClass {
  readonly Definition: Definition
  constructor(def: Definition) {
    super()
    this.Definition = def
  }
  Get_Name(): string { return this.Definition.Name }
  Get_Class_ID(): number { return classes[this.Definition.kind] }
  Create(): RenderObjClass { return new DataRenderObjClass(this.Definition) }
}

class DataLoaderClass extends PrototypeLoaderClass {
  private readonly id: number
  private readonly load: (cload: ChunkLoadClass) => Definition | null
  constructor(id: number, load: (cload: ChunkLoadClass) => Definition | null) {
    super()
    this.id = id
    this.load = load
  }
  Chunk_Type(): number { return this.id }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const def = this.load(cload)
    return def && new DataPrototypeClass(def)
  }
}
export const _DazzleLoader = new DataLoaderClass(W3D_CHUNK_DAZZLE, Load_Dazzle)
export const _RingLoader = new DataLoaderClass(W3D_CHUNK_RING, Load_Ring)
export const _SphereLoader = new DataLoaderClass(W3D_CHUNK_SPHERE, Load_Sphere)
/** Not one of the default loaders: W3DDisplay::init registers it. */
export const _ParticleEmitterLoader = new DataLoaderClass(W3D_CHUNK_EMITTER, Load_Emitter)
