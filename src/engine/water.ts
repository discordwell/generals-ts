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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/Water.h. Take this line away when the file is translated.

import { type FieldParse, Overridable, RGBAColorInt, RGBColor, blank, untranslated } from './all.ts'

export class WaterSetting {
  static m_waterSettingFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_skyTextureFile: string = ''
  m_waterTextureFile: string = ''
  m_waterRepeatCount: number = 0
  m_skyTexelsPerUnit: number = 0
  m_vertex00Diffuse: RGBAColorInt = blank(() => new RGBAColorInt())
  m_vertex10Diffuse: RGBAColorInt = blank(() => new RGBAColorInt())
  m_vertex11Diffuse: RGBAColorInt = blank(() => new RGBAColorInt())
  m_vertex01Diffuse: RGBAColorInt = blank(() => new RGBAColorInt())
  m_waterDiffuseColor: RGBAColorInt = blank(() => new RGBAColorInt())
  m_transparentWaterDiffuse: RGBAColorInt = blank(() => new RGBAColorInt())
  m_uScrollPerMs: number = 0
  m_vScrollPerMs: number = 0
  constructor() {  }
  destroy(): void { return untranslated('WaterSetting::~WaterSetting') }
  getFieldParse(): FieldParse | null { return untranslated('WaterSetting::getFieldParse') }
}

export class WaterTransparencySetting extends Overridable {
  m_transparentWaterDepth: number = 0
  m_minWaterOpacity: number = 0
  m_standingWaterColor: RGBColor = blank(() => new RGBColor())
  m_radarColor: RGBColor = blank(() => new RGBColor())
  m_additiveBlend: boolean = false
  m_standingWaterTexture: string = ''
  m_skyboxTextureN: string = ''
  m_skyboxTextureE: string = ''
  m_skyboxTextureS: string = ''
  m_skyboxTextureW: string = ''
  m_skyboxTextureT: string = ''
  static m_waterTransparencySettingFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Overridable>));  }
  override destroy(): void { return untranslated('WaterTransparencySetting::~WaterTransparencySetting') }
  getFieldParse(): FieldParse | null { return untranslated('WaterTransparencySetting::getFieldParse') }
}
