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

// Translated to TypeScript and changed: agg_def.cpp and agg_def.h, without what only the tools call: making a definition from an object, and writing it.

import { AggregateDefClass, untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Aggregate, type W3dAggregate } from '../formats/w3d.ts'
import { W3D_CHUNK_AGGREGATE } from '../formats/w3d_file.ts'
import { PrototypeClass, PrototypeLoaderClass, WW3DAssetManager, type RenderObjClass } from './all.ts'

const W3D_AGGREGATE_FORCE_SUB_OBJ_LOD = 1

/** A model to whose bones other models are attached. */
export class AggregatePrototypeClass extends PrototypeClass {
  private readonly m_pDefinition: W3dAggregate
  constructor(pdef: W3dAggregate) {
    super()
    this.m_pDefinition = pdef
  }
  Get_Name(): string { return this.m_pDefinition.Name }
  Get_Class_ID(): number { return this.m_pDefinition.MiscInfo.OriginalClassID }

  /** AggregateDefClass::Create. If the asset manager has no such object, the C++ looks into the current folder too. */
  Create(): RenderObjClass | null {
    const { Name, Info, MiscInfo, Subobjects } = this.m_pDefinition
    const manager = WW3DAssetManager.Get_Instance()!
    // Attempt to create an instance of the hierarchy
    const pmodel = manager.Create_Render_Obj(Info.BaseModelName)
    if (pmodel !== null) {
      // Perform the aggregation
      for (const { SubobjectName, BoneName } of Subobjects) {
        const prender_obj = manager.Create_Render_Obj(SubobjectName)
        if (prender_obj !== null) pmodel.Add_Sub_Object_To_Bone_RenderObjClass_char(prender_obj, BoneName)
      }
      // Let the new object know what its new name and base name are.
      pmodel.Set_Name(Name)
      pmodel.Set_Base_Model_Name(Info.BaseModelName)
      pmodel.Set_Sub_Objects_Match_LOD((MiscInfo.Flags & W3D_AGGREGATE_FORCE_SUB_OBJ_LOD) === W3D_AGGREGATE_FORCE_SUB_OBJ_LOD)
    }
    return pmodel
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('AggregatePrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('AggregatePrototypeClass::DeleteSelf') }
  Get_Definition(): AggregateDefClass | null { return untranslated('AggregatePrototypeClass::Get_Definition') }
  Set_Definition(pdef: AggregateDefClass | null): void { return untranslated('AggregatePrototypeClass::Set_Definition') }
  override destroy(): void { return untranslated('AggregatePrototypeClass::~AggregatePrototypeClass') }
}
export class AggregateLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_AGGREGATE }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const pdefinition = Load_Aggregate(cload)
    return pdefinition && new AggregatePrototypeClass(pdefinition)
  }
}
export const _AggregateLoader = new AggregateLoaderClass()
