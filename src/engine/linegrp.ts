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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/linegrp.h. Take this line away when the file is translated.

import { RenderInfoClass, ShaderClass, TextureClass, Vector3, Vector4, blank, untranslated } from './all.ts'

export class LineGroupClass {
  StartLineLoc: unknown = null
  EndLineLoc: unknown = null
  LineDiffuse: unknown = null
  TailDiffuse: unknown = null
  ALT: unknown = null
  LineSize: unknown = null
  LineUCoord: unknown = null
  LineCount: number = 0
  Texture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  Flags: number = 0
  DefaultLineSize: number = 0
  DefaultLineColor: Vector3 = blank(() => new Vector3())
  DefaultLineAlpha: number = 0
  DefaultLineUCoord: number = 0
  DefaultTailDiffuse: Vector4 = blank(() => new Vector4())
  LineMode: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('LineGroupClass::~LineGroupClass') }
  Set_Arrays(startlocs: unknown, endlocs: unknown, diffuse?: unknown, taildiffuse?: unknown, alt?: unknown, sizes?: unknown, ucoords?: unknown, active_line_count?: number): void { return untranslated('LineGroupClass::Set_Arrays') }
  Set_Line_Size(size: number): void { return untranslated('LineGroupClass::Set_Line_Size') }
  Get_Line_Size(): number { return untranslated('LineGroupClass::Get_Line_Size') }
  Set_Line_Color(color: Vector3): void { return untranslated('LineGroupClass::Set_Line_Color') }
  Get_Line_Color(): Vector3 { return untranslated('LineGroupClass::Get_Line_Color') }
  Set_Tail_Diffuse(tdiffuse: Vector4): void { return untranslated('LineGroupClass::Set_Tail_Diffuse') }
  Get_Tail_Diffuse(): Vector4 { return untranslated('LineGroupClass::Get_Tail_Diffuse') }
  Set_Line_Alpha(alpha: number): void { return untranslated('LineGroupClass::Set_Line_Alpha') }
  Get_Line_Alpha(): number { return untranslated('LineGroupClass::Get_Line_Alpha') }
  Set_Line_UCoord(ucoord: number): void { return untranslated('LineGroupClass::Set_Line_UCoord') }
  Get_Line_UCoord(): number { return untranslated('LineGroupClass::Get_Line_UCoord') }
  Set_Flag(flag: unknown, on: boolean): void { return untranslated('LineGroupClass::Set_Flag') }
  Get_Flag(flag: unknown): number { return untranslated('LineGroupClass::Get_Flag') }
  Set_Texture(texture: TextureClass | null): void { return untranslated('LineGroupClass::Set_Texture') }
  Get_Texture(): TextureClass | null { return untranslated('LineGroupClass::Get_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('LineGroupClass::Peek_Texture') }
  Set_Shader(shader: ShaderClass): void { return untranslated('LineGroupClass::Set_Shader') }
  Get_Shader(): ShaderClass { return untranslated('LineGroupClass::Get_Shader') }
  Set_Line_Mode(linemode: unknown): void { return untranslated('LineGroupClass::Set_Line_Mode') }
  Get_Line_Mode(): unknown { return untranslated('LineGroupClass::Get_Line_Mode') }
  Get_Polygon_Count(): number { return untranslated('LineGroupClass::Get_Polygon_Count') }
  Render(rinfo: RenderInfoClass): void { return untranslated('LineGroupClass::Render') }
}
