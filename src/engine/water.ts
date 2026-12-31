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

// Translated to TypeScript and changed: Water.h and Water.cpp.

import { type FieldParse, INI, Overridable, RGBAColorInt, RGBColor, TimeOfDay } from './all.ts'

/** This structures keeps the settings for how our water will look */
export class WaterSetting {
  m_skyTextureFile: string = ''
  m_waterTextureFile: string = ''
  m_waterRepeatCount: number = 0
  /** texel density of sky plane (higher value repeats texture more). */
  m_skyTexelsPerUnit: number = 0
  m_vertex00Diffuse: RGBAColorInt = new RGBAColorInt()
  m_vertex10Diffuse: RGBAColorInt = new RGBAColorInt()
  m_vertex11Diffuse: RGBAColorInt = new RGBAColorInt()
  m_vertex01Diffuse: RGBAColorInt = new RGBAColorInt()
  m_waterDiffuseColor: RGBAColorInt = new RGBAColorInt()
  m_transparentWaterDiffuse: RGBAColorInt = new RGBAColorInt()
  m_uScrollPerMs: number = 0
  m_vScrollPerMs: number = 0

  destroy(): void {}

  /** the parse table for INI definition */
  static readonly m_waterSettingFieldParseTable: readonly FieldParse<WaterSetting>[] = [
    ['SkyTexture', INI.parseAsciiString, null, 'm_skyTextureFile'],
    ['WaterTexture', INI.parseAsciiString, null, 'm_waterTextureFile'],
    ['Vertex00Color', INI.parseRGBAColorInt, null, 'm_vertex00Diffuse'],
    ['Vertex10Color', INI.parseRGBAColorInt, null, 'm_vertex10Diffuse'],
    ['Vertex01Color', INI.parseRGBAColorInt, null, 'm_vertex01Diffuse'],
    ['Vertex11Color', INI.parseRGBAColorInt, null, 'm_vertex11Diffuse'],
    ['DiffuseColor', INI.parseRGBAColorInt, null, 'm_waterDiffuseColor'],
    ['TransparentDiffuseColor', INI.parseRGBAColorInt, null, 'm_transparentWaterDiffuse'],
    ['UScrollPerMS', INI.parseReal, null, 'm_uScrollPerMs'],
    ['VScrollPerMS', INI.parseReal, null, 'm_vScrollPerMs'],
    ['SkyTexelsPerUnit', INI.parseReal, null, 'm_skyTexelsPerUnit'],
    ['WaterRepeatCount', INI.parseInt, null, 'm_waterRepeatCount'],
    [null, null, null, 0],
  ]

  /** Get the INI parsing table for loading */
  getFieldParse(): readonly FieldParse<WaterSetting>[] { return WaterSetting.m_waterSettingFieldParseTable }
}

/** This structure keeps the transparency and vertex settings, which are the same regardless of the time of day. They can be overridden on a per-map basis. */
export class WaterTransparencySetting extends Overridable {
  m_transparentWaterDepth: number = 3
  m_minWaterOpacity: number = 1
  m_standingWaterColor: RGBColor = new RGBColor(1, 1, 1)
  /** Electronic Arts' numbers, though these go from 0 to 1. The reference has 0.55, 0.55 and 1. */
  m_radarColor: RGBColor = new RGBColor(140, 140, 255)
  m_additiveBlend: boolean = false
  m_standingWaterTexture: string = 'TWWater01.tga'
  m_skyboxTextureN: string = 'TSMorningN.tga'
  m_skyboxTextureE: string = 'TSMorningE.tga'
  m_skyboxTextureS: string = 'TSMorningS.tga'
  m_skyboxTextureW: string = 'TSMorningW.tga'
  m_skyboxTextureT: string = 'TSMorningT.tga'

  /** the parse table for INI definition */
  static readonly m_waterTransparencySettingFieldParseTable: readonly FieldParse<WaterTransparencySetting>[] = [
    ['TransparentWaterDepth', INI.parseReal, null, 'm_transparentWaterDepth'],
    ['TransparentWaterMinOpacity', INI.parseReal, null, 'm_minWaterOpacity'],
    ['StandingWaterColor', INI.parseRGBColor, null, 'm_standingWaterColor'],
    ['StandingWaterTexture', INI.parseAsciiString, null, 'm_standingWaterTexture'],
    ['AdditiveBlending', INI.parseBool, null, 'm_additiveBlend'],
    ['RadarWaterColor', INI.parseRGBColor, null, 'm_radarColor'],
    ['SkyboxTextureN', INI.parseAsciiString, null, 'm_skyboxTextureN'],
    ['SkyboxTextureE', INI.parseAsciiString, null, 'm_skyboxTextureE'],
    ['SkyboxTextureS', INI.parseAsciiString, null, 'm_skyboxTextureS'],
    ['SkyboxTextureW', INI.parseAsciiString, null, 'm_skyboxTextureW'],
    ['SkyboxTextureT', INI.parseAsciiString, null, 'm_skyboxTextureT'],
    [null, null, null, 0],
  ]

  /** Get the INI parsing table for loading */
  getFieldParse(): readonly FieldParse<WaterTransparencySetting>[] { return WaterTransparencySetting.m_waterTransparencySettingFieldParseTable }

  /** The operator= of the compiler, which copies the fields of Overridable, too. */
  set(that: WaterTransparencySetting): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_transparentWaterDepth = that.m_transparentWaterDepth
    this.m_minWaterOpacity = that.m_minWaterOpacity
    this.m_standingWaterColor.set(that.m_standingWaterColor)
    this.m_radarColor.set(that.m_radarColor)
    this.m_additiveBlend = that.m_additiveBlend
    this.m_standingWaterTexture = that.m_standingWaterTexture
    this.m_skyboxTextureN = that.m_skyboxTextureN
    this.m_skyboxTextureE = that.m_skyboxTextureE
    this.m_skyboxTextureS = that.m_skyboxTextureS
    this.m_skyboxTextureW = that.m_skyboxTextureW
    this.m_skyboxTextureT = that.m_skyboxTextureT
    return this
  }
}

export const WaterSettings: WaterSetting[] = Array.from({ length: TimeOfDay.TIME_OF_DAY_COUNT }, () => new WaterSetting())
