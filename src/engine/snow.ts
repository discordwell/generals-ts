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

// Translated to TypeScript and changed: Snow.h and Snow.cpp.

import { type FieldParse, G, INI, INILoadType, Overridable, SnowManager_SNOW_NOISE_X, SnowManager_SNOW_NOISE_Y, SubsystemInterface, rand, theTypeTable, toInt } from './all.ts'

const fround = Math.fround

/** The settings for the snow, which are the same regardless of the time of day. They can be overridden on a per-map basis. */
export class WeatherSetting extends Overridable {
  m_snowTexture: string = 'EXSnowFlake.tga'
  /** used to adjust snow position. */
  m_snowFrequencyScaleX: number = fround(0.0533)
  m_snowFrequencyScaleY: number = fround(0.0275)
  /** used to adjust amount of of snow movement. (in world units) */
  m_snowAmplitude: number = 5
  /** used to control hardware point-sprite size. (in arbitrary units - see DX SDK Docs). */
  m_snowPointSize: number = 1
  /** used to control maximum size (in pixels) of point sprite. */
  m_snowMaxPointSize: number = 64
  /** used to control the minimum size (in piexels) of point sprite. */
  m_snowMinPointSize: number = 0
  /** used to control quad size when no hardware point sprites. (world width/height of quad) */
  m_snowQuadSize: number = 0.5
  /** used to set dimensions of box surrounding camera. (world units) */
  m_snowBoxDimensions: number = 200
  /** used to control how many emitters are present per world unit */
  m_snowBoxDensity: number = 1
  /** used to set speed at which snow falls (world units/sec). */
  m_snowVelocity: number = 4
  /** used to disable hardware point-sprite support. */
  m_usePointSprites: boolean = true
  /** enable/disable snow on the map. */
  m_snowEnabled: boolean = false

  /** the parse table for INI definition */
  static readonly m_weatherSettingFieldParseTable: readonly FieldParse<WeatherSetting>[] = [
    ['SnowTexture', INI.parseAsciiString, null, 'm_snowTexture'],
    ['SnowFrequencyScaleX', INI.parseReal, null, 'm_snowFrequencyScaleX'],
    ['SnowFrequencyScaleY', INI.parseReal, null, 'm_snowFrequencyScaleY'],
    ['SnowAmplitude', INI.parseReal, null, 'm_snowAmplitude'],
    ['SnowPointSize', INI.parseReal, null, 'm_snowPointSize'],
    ['SnowMaxPointSize', INI.parseReal, null, 'm_snowMaxPointSize'],
    ['SnowMinPointSize', INI.parseReal, null, 'm_snowMinPointSize'],
    ['SnowQuadSize', INI.parseReal, null, 'm_snowQuadSize'],
    ['SnowBoxDimensions', INI.parseReal, null, 'm_snowBoxDimensions'],
    ['SnowBoxDensity', INI.parseReal, null, 'm_snowBoxDensity'],
    ['SnowVelocity', INI.parseReal, null, 'm_snowVelocity'],
    ['SnowPointSprites', INI.parseBool, null, 'm_usePointSprites'],
    ['SnowEnabled', INI.parseBool, null, 'm_snowEnabled'],
    [null, null, null, 0],
  ]

  /** Get the INI parsing table for loading */
  getFieldParse(): readonly FieldParse<WeatherSetting>[] { return WeatherSetting.m_weatherSettingFieldParseTable }

  /** The operator= of the compiler, which copies the fields of Overridable, too. */
  set(that: WeatherSetting): this {
    this.m_nextOverride = that.m_nextOverride
    this.m_isOverride = that.m_isOverride
    this.m_snowTexture = that.m_snowTexture
    this.m_snowFrequencyScaleX = that.m_snowFrequencyScaleX
    this.m_snowFrequencyScaleY = that.m_snowFrequencyScaleY
    this.m_snowAmplitude = that.m_snowAmplitude
    this.m_snowPointSize = that.m_snowPointSize
    this.m_snowMaxPointSize = that.m_snowMaxPointSize
    this.m_snowMinPointSize = that.m_snowMinPointSize
    this.m_snowQuadSize = that.m_snowQuadSize
    this.m_snowBoxDimensions = that.m_snowBoxDimensions
    this.m_snowBoxDensity = that.m_snowBoxDensity
    this.m_snowVelocity = that.m_snowVelocity
    this.m_usePointSprites = that.m_usePointSprites
    this.m_snowEnabled = that.m_snowEnabled
    return this
  }
}

export abstract class SnowManager extends SubsystemInterface {
  m_startingHeights: Float32Array | null = null
  /** time elapsed since it started snowing. */
  m_time: number = 0
  /** positive velocity of falling snow */
  m_velocity: number = 1
  /** time for snow to complete a full animation cycle. */
  m_fullTimePeriod: number = 0
  m_frequencyScaleX: number = 0
  m_frequencyScaleY: number = 0
  m_amplitude: number = 0
  m_pointSize: number = 0
  m_maxPointSize: number = 0
  m_minPointSize: number = 0
  m_quadSize: number = 0
  m_boxDimensions: number = 0
  m_emitterSpacing: number = 0
  /** used to prevent map weather (if defined) from rendering. default to showing if it's enabled via INI. */
  m_isVisible: boolean = true

  override init(): void {
    // starting heights of each particle
    this.m_startingHeights = new Float32Array(SnowManager_SNOW_NOISE_X * SnowManager_SNOW_NOISE_Y)
    this.m_time = 0

    this.updateIniSettings()
  }

  updateIniSettings(): void {
    const setting = G.TheWeatherSetting!.getFinalOverride()
    const m_startingHeights = this.m_startingHeights!
    let dst = 0
    // initialize a table of random starting positions for each particle.
    const boxDimensions = toInt(setting.m_snowBoxDimensions)
    for (let y = 0; y < SnowManager_SNOW_NOISE_Y; y++) {
      for (let x = 0; x < SnowManager_SNOW_NOISE_X; x++) {
        m_startingHeights[dst] = rand() % boxDimensions
        dst++
      }
    }

    this.m_velocity = setting.m_snowVelocity
    this.m_frequencyScaleX = setting.m_snowFrequencyScaleX
    this.m_frequencyScaleY = setting.m_snowFrequencyScaleY
    this.m_amplitude = setting.m_snowAmplitude
    this.m_pointSize = setting.m_snowPointSize
    this.m_quadSize = setting.m_snowQuadSize
    this.m_boxDimensions = setting.m_snowBoxDimensions
    this.m_emitterSpacing = fround(1 / setting.m_snowBoxDensity)
    // Not in the C++: no more than a thousand flakes in a row. Each picture has the square of that, and a map can say any number. The game has 800 at most.
    if (this.m_emitterSpacing > 0) this.m_emitterSpacing = Math.max(this.m_emitterSpacing, fround(setting.m_snowBoxDimensions / 1000))
    this.m_maxPointSize = setting.m_snowMaxPointSize
    this.m_minPointSize = setting.m_snowMinPointSize

    // Time for snow flake to make it from top to bottom of rendered cube around camera.
    this.m_fullTimePeriod = fround(this.m_boxDimensions / this.m_velocity)
  }

  /** enable/disable rendering of weather - assuming it's available on map. */
  setVisible(showWeather: boolean): void {
    this.m_isVisible = showWeather
  }

  override reset(): void {
    this.m_isVisible = true // default to showing if it's enabled via INI.
  }
}

/** INI::parseWeatherDefinition */
export function parseWeatherDefinition(ini: INI): void {
  if (G.TheWeatherSetting === null) {
    G.TheWeatherSetting = new WeatherSetting()
  } else if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
    const ws = G.TheWeatherSetting
    const wsOverride = new WeatherSetting()
    // This copies the pointer to the next override, too. So the second override of a map closes a ring, and the search for the last one never ends, as in the C++.
    wsOverride.set(ws)

    // Mark that it is an override.
    wsOverride.markAsOverride()

    ws.friend_getFinalOverride().setNextOverride(wsOverride)
  } else {
    throw new Error('INI_INVALID_DATA')
  }

  const weatherSet = G.TheWeatherSetting.friend_getFinalOverride()
  // parse the data
  ini.initFromINI(weatherSet, G.TheWeatherSetting.getFinalOverride().getFieldParse())

  if (G.TheSnowManager) G.TheSnowManager.updateIniSettings()
}
theTypeTable.Weather = parseWeatherDefinition
