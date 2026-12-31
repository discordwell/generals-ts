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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DStatusCircle.h. Take this line away when the file is translated.

import { AABoxClass, DX8IndexBufferClass, DX8VertexBufferClass, RayCollisionTestClass, RenderInfoClass, RenderObjClass, ShaderClass, SphereClass, VertexMaterialClass, blank, untranslated } from './all.ts'

export class W3DStatusCircle extends RenderObjClass {
  m_numTriangles: number = 0
  static m_diffuse: number = 0
  static m_needUpdate: boolean = false
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_shaderClass: ShaderClass = blank(() => new ShaderClass())
  m_vertexMaterialClass: VertexMaterialClass | null = null
  m_vertexBufferCircle: DX8VertexBufferClass | null = null
  m_vertexBufferScreen: DX8VertexBufferClass | null = null
  /** The C++ has others: (const W3DStatusCircle &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>));  }
  set_W3DStatusCircle(arg0: W3DStatusCircle): W3DStatusCircle { return untranslated('W3DStatusCircle::operator=(const W3DStatusCircle &)') }
  override destroy(): void { return untranslated('W3DStatusCircle::~W3DStatusCircle') }
  override Class_ID(): number { return untranslated('W3DStatusCircle::Class_ID') }
  override Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('W3DStatusCircle::Cast_Ray') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('W3DStatusCircle::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(aabox: AABoxClass): void { return untranslated('W3DStatusCircle::Get_Obj_Space_Bounding_Box') }
  updateBlock(): number { return untranslated('W3DStatusCircle::updateBlock') }
  freeMapResources(): number { return untranslated('W3DStatusCircle::freeMapResources') }
  static setColor(r: number, g: number, b: number): void { return untranslated('W3DStatusCircle::setColor') }
  initData(): number { return untranslated('W3DStatusCircle::initData') }
  updateCircleVB(): number { return untranslated('W3DStatusCircle::updateCircleVB') }
  updateScreenVB(diffuse: number): number { return untranslated('W3DStatusCircle::updateScreenVB') }
  override Clone(): RenderObjClass { return untranslated('W3DStatusCircle::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('W3DStatusCircle::Render') }
}
