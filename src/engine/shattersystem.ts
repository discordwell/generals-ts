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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/shattersystem.h. Take this line away when the file is translated.

import { Matrix3D, MeshClass, type Ref, RenderObjClass, Vector3, untranslated } from './all.ts'

export class ShatterSystem {
  static Init(): void { return untranslated('ShatterSystem::Init') }
  static Shutdown(): void { return untranslated('ShatterSystem::Shutdown') }
  static Shatter_Mesh(mesh: MeshClass | null, point: Vector3, velocity: Vector3): void { return untranslated('ShatterSystem::Shatter_Mesh') }
  static Get_Fragment_Count(): number { return untranslated('ShatterSystem::Get_Fragment_Count') }
  static Get_Fragment(fragment_index: number): RenderObjClass | null { return untranslated('ShatterSystem::Get_Fragment') }
  static Peek_Fragment(fragment_index: number): RenderObjClass | null { return untranslated('ShatterSystem::Peek_Fragment') }
  static Release_Fragments(): void { return untranslated('ShatterSystem::Release_Fragments') }
  static Reset_Clip_Pools(): void { return untranslated('ShatterSystem::Reset_Clip_Pools') }
  static Process_Clip_Pools(Mshatter_to_mesh: Matrix3D, mesh: MeshClass | null, mtl_params: Ref<unknown>): void { return untranslated('ShatterSystem::Process_Clip_Pools') }
}
