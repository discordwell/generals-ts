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

// Translated to TypeScript and changed: INIWater.cpp.

import { G, type INI, INILoadType, stricmp, theTypeTable, TimeOfDayNames, type WaterSetting, WaterSettings, WaterTransparencySetting } from './all.ts'

/**
 * INI::parseWaterSettingDefinition. Water setting, note that this does not support override situations. As the water
 * system becomes more complex we may want to change this
 */
export function parseWaterSettingDefinition(ini: INI): void {
  let waterSetting: WaterSetting | null = null

  // read the name
  const name = ini.getNextToken()

  // get the water setting we want to load based on name
  let timeOfDayIndex = 0 // TIME_OF_DAY_INVALID
  for (const timeOfDayName of TimeOfDayNames) {
    if (timeOfDayName === null) break

    if (stricmp(timeOfDayName, name) === 0) {
      waterSetting = WaterSettings[timeOfDayIndex]!
      break
    }

    // next name
    timeOfDayIndex++
  }

  // check for no time of day match
  if (waterSetting === null) throw new Error('INI_INVALID_DATA')

  // parse the data
  ini.initFromINI(waterSetting, waterSetting.getFieldParse())
}
theTypeTable.WaterSet = parseWaterSettingDefinition

/** INI::parseWaterTransparencyDefinition */
export function parseWaterTransparencyDefinition(ini: INI): void {
  if (G.TheWaterTransparency === null) {
    G.TheWaterTransparency = new WaterTransparencySetting()
  } else if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
    const wt = G.TheWaterTransparency
    const wtOverride = new WaterTransparencySetting()
    wtOverride.set(wt)
    // The C++ keeps the copied pointer to the next override. A second override of one map closes a ring then, in which the search for the last one never ends.
    wtOverride.setNextOverride(null)

    // Mark that it is an override.
    wtOverride.markAsOverride()

    wt.friend_getFinalOverride()!.setNextOverride(wtOverride)
  } else {
    throw new Error('INI_INVALID_DATA')
  }

  const waterTrans = G.TheWaterTransparency.friend_getFinalOverride() as WaterTransparencySetting
  // parse the data
  ini.initFromINI(waterTrans, (G.TheWaterTransparency.getFinalOverride() as WaterTransparencySetting).getFieldParse())

  // If we overrode any skybox textures, then call the W3D Water stuff.
  if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) {
    // Check to see if we overrode any skybox textures.
    // If we did, then we need to replace them in the model.
    // Copy/Paste monkeys PLEASE TAKE NOTE. This technique only works for the skybox because we
    // know that there will never be more than one sky box. If you were to use this technique for
    // technicals, for instance, it would make all technicals in the level have the same new
    // texture.

    const wtOriginal = G.TheWaterTransparency
    const wtOverride = G.TheWaterTransparency.getFinalOverride() as WaterTransparencySetting

    if (wtOriginal === wtOverride) return

    // Copy current texture names into arrays
    const oldTextures = [wtOriginal.m_skyboxTextureN, wtOriginal.m_skyboxTextureE, wtOriginal.m_skyboxTextureS, wtOriginal.m_skyboxTextureW, wtOriginal.m_skyboxTextureT]
    const newTextures = [wtOverride.m_skyboxTextureN, wtOverride.m_skyboxTextureE, wtOverride.m_skyboxTextureS, wtOverride.m_skyboxTextureW, wtOverride.m_skyboxTextureT]

    G.TheTerrainVisual!.replaceSkyboxTextures(oldTextures, newTextures)
  }
}
theTypeTable.WaterTransparency = parseWaterTransparencyDefinition
