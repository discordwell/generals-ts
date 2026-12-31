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

// Translated to TypeScript and changed: GlobalData.cpp and GlobalData.h.
//
// What the C++'s constructor sets to a fixed value stands beside the field here.

import {
  AIDebugOptions, BodyDamageType, Coord2D, Coord3D, CRC, type FieldParse, File_access, FirewallHelperClass_tFirewallBehaviorType, G, GameDifficulty, GameMakeColor, GetStringFromRegistry,
  GlobalData_MAX_WATER_GRID_SETTINGS, INI, type INIFieldParseProc, INILoadType, LOGICFRAMES_PER_SECOND, MAX_GLOBAL_LIGHTS, Money, OptionPreferences, PlayerType, REAL_TO_INT, ref, type Ref, RGBColor,
  SubsystemInterface, TerrainLODNames, TheBodyDamageTypeNames, TimeOfDay, TimeOfDayNames, VeterancyLevel, WeaponBonusSet, Weather, WeatherNames, _TerrainLOD, RTS,
} from './all.ts'

const fround = Math.fround

export const GlobalDataFile = {
  /** The folder for the user's documents, for which the C++ asks Windows. Whoever runs the engine puts it in here. With `null` getPath_UserData() stays empty, as in the C++. */
  SHGetSpecialFolderPath: (): string | null => null,
}

/** parseBool writes one byte, whatever the field is. In a number that is not a Bool `yes` is what a 1 in its lowest byte means. */
const parseBoolAs = (yes: number): INIFieldParseProc => (ini, _instance, store: Ref<number>) => {
  store.value = INI.scanBool(ini.getNextToken()) ? yes : 0
}

/** parseInt writes four bytes, and the Short holds the lower two. */
function parseIntAsShort(ini: INI, _instance: unknown, store: Ref<number>, _userData: unknown): void {
  store.value = (INI.scanInt(ini.getNextToken()) << 16) >> 16
}

const s_GlobalDataFieldParseTable: readonly FieldParse<GlobalData>[] = [
  ['UserDataLeafName', INI.parseQuotedAsciiString, null, 'm_userDataLeafName'], // in Generals only
  ['Windowed', INI.parseBool, null, 'm_windowed'],
  ['XResolution', INI.parseInt, null, 'm_xResolution'],
  ['YResolution', INI.parseInt, null, 'm_yResolution'],
  ['MapName', INI.parseAsciiString, null, 'm_mapName'],
  ['MoveHintName', INI.parseAsciiString, null, 'm_moveHintName'],
  ['UseTrees', INI.parseBool, null, 'm_useTrees'],
  ['UseFPSLimit', INI.parseBool, null, 'm_useFpsLimit'],
  ['DumpAssetUsage', INI.parseBool, null, 'm_dumpAssetUsage'],
  ['FramesPerSecondLimit', INI.parseInt, null, 'm_framesPerSecondLimit'],
  ['ChipsetType', INI.parseInt, null, 'm_chipSetType'],
  ['MaxShellScreens', INI.parseInt, null, 'm_maxShellScreens'],
  ['UseCloudMap', INI.parseBool, null, 'm_useCloudMap'],
  ['UseLightMap', INI.parseBool, null, 'm_useLightMap'],
  ['BilinearTerrainTex', INI.parseBool, null, 'm_bilinearTerrainTex'],
  ['TrilinearTerrainTex', INI.parseBool, null, 'm_trilinearTerrainTex'],
  ['MultiPassTerrain', INI.parseBool, null, 'm_multiPassTerrain'],
  ['AdjustCliffTextures', INI.parseBool, null, 'm_adjustCliffTextures'],
  ['Use3WayTerrainBlends', INI.parseInt, null, 'm_use3WayTerrainBlends'],
  ['StretchTerrain', INI.parseBool, null, 'm_stretchTerrain'],
  ['UseHalfHeightMap', INI.parseBool, null, 'm_useHalfHeightMap'],
  ['DrawEntireTerrain', INI.parseBool, null, 'm_drawEntireTerrain'],
  ['TerrainLOD', INI.parseIndexList, TerrainLODNames, 'm_terrainLOD'],
  ['TerrainLODTargetTimeMS', INI.parseInt, null, 'm_terrainLODTargetTimeMS'],
  ['RightMouseAlwaysScrolls', INI.parseBool, null, 'm_rightMouseAlwaysScrolls'],
  ['UseWaterPlane', INI.parseBool, null, 'm_useWaterPlane'],
  ['UseCloudPlane', INI.parseBool, null, 'm_useCloudPlane'],
  ['DownwindAngle', INI.parseReal, null, 'm_downwindAngle'],
  ['UseShadowVolumes', INI.parseBool, null, 'm_useShadowVolumes'],
  ['UseShadowDecals', INI.parseBool, null, 'm_useShadowDecals'],
  ['TextureReductionFactor', INI.parseInt, null, 'm_textureReductionFactor'],
  ['UseBehindBuildingMarker', INI.parseBool, null, 'm_enableBehindBuildingMarkers'],
  ['WaterPositionX', INI.parseReal, null, 'm_waterPositionX'],
  ['WaterPositionY', INI.parseReal, null, 'm_waterPositionY'],
  ['WaterPositionZ', INI.parseReal, null, 'm_waterPositionZ'],
  ['WaterExtentX', INI.parseReal, null, 'm_waterExtentX'],
  ['WaterExtentY', INI.parseReal, null, 'm_waterExtentY'],
  ['WaterType', INI.parseInt, null, 'm_waterType'],
  ['FeatherWater', INI.parseInt, null, 'm_featherWater'],
  ['ShowSoftWaterEdge', INI.parseBool, null, 'm_showSoftWaterEdge'],
  ['VertexWaterAvailableMaps1', INI.parseAsciiString, null, 'm_vertexWaterAvailableMaps.0'],
  ['VertexWaterHeightClampLow1', INI.parseReal, null, 'm_vertexWaterHeightClampLow.0'],
  ['VertexWaterHeightClampHi1', INI.parseReal, null, 'm_vertexWaterHeightClampHi.0'],
  ['VertexWaterAngle1', INI.parseAngleReal, null, 'm_vertexWaterAngle.0'],
  ['VertexWaterXPosition1', INI.parseReal, null, 'm_vertexWaterXPosition.0'],
  ['VertexWaterYPosition1', INI.parseReal, null, 'm_vertexWaterYPosition.0'],
  ['VertexWaterZPosition1', INI.parseReal, null, 'm_vertexWaterZPosition.0'],
  ['VertexWaterXGridCells1', INI.parseInt, null, 'm_vertexWaterXGridCells.0'],
  ['VertexWaterYGridCells1', INI.parseInt, null, 'm_vertexWaterYGridCells.0'],
  ['VertexWaterGridSize1', INI.parseReal, null, 'm_vertexWaterGridSize.0'],
  ['VertexWaterAttenuationA1', INI.parseReal, null, 'm_vertexWaterAttenuationA.0'],
  ['VertexWaterAttenuationB1', INI.parseReal, null, 'm_vertexWaterAttenuationB.0'],
  ['VertexWaterAttenuationC1', INI.parseReal, null, 'm_vertexWaterAttenuationC.0'],
  ['VertexWaterAttenuationRange1', INI.parseReal, null, 'm_vertexWaterAttenuationRange.0'],
  ['VertexWaterAvailableMaps2', INI.parseAsciiString, null, 'm_vertexWaterAvailableMaps.1'],
  ['VertexWaterHeightClampLow2', INI.parseReal, null, 'm_vertexWaterHeightClampLow.1'],
  ['VertexWaterHeightClampHi2', INI.parseReal, null, 'm_vertexWaterHeightClampHi.1'],
  ['VertexWaterAngle2', INI.parseAngleReal, null, 'm_vertexWaterAngle.1'],
  ['VertexWaterXPosition2', INI.parseReal, null, 'm_vertexWaterXPosition.1'],
  ['VertexWaterYPosition2', INI.parseReal, null, 'm_vertexWaterYPosition.1'],
  ['VertexWaterZPosition2', INI.parseReal, null, 'm_vertexWaterZPosition.1'],
  ['VertexWaterXGridCells2', INI.parseInt, null, 'm_vertexWaterXGridCells.1'],
  ['VertexWaterYGridCells2', INI.parseInt, null, 'm_vertexWaterYGridCells.1'],
  ['VertexWaterGridSize2', INI.parseReal, null, 'm_vertexWaterGridSize.1'],
  ['VertexWaterAttenuationA2', INI.parseReal, null, 'm_vertexWaterAttenuationA.1'],
  ['VertexWaterAttenuationB2', INI.parseReal, null, 'm_vertexWaterAttenuationB.1'],
  ['VertexWaterAttenuationC2', INI.parseReal, null, 'm_vertexWaterAttenuationC.1'],
  ['VertexWaterAttenuationRange2', INI.parseReal, null, 'm_vertexWaterAttenuationRange.1'],
  ['VertexWaterAvailableMaps3', INI.parseAsciiString, null, 'm_vertexWaterAvailableMaps.2'],
  ['VertexWaterHeightClampLow3', INI.parseReal, null, 'm_vertexWaterHeightClampLow.2'],
  ['VertexWaterHeightClampHi3', INI.parseReal, null, 'm_vertexWaterHeightClampHi.2'],
  ['VertexWaterAngle3', INI.parseAngleReal, null, 'm_vertexWaterAngle.2'],
  ['VertexWaterXPosition3', INI.parseReal, null, 'm_vertexWaterXPosition.2'],
  ['VertexWaterYPosition3', INI.parseReal, null, 'm_vertexWaterYPosition.2'],
  ['VertexWaterZPosition3', INI.parseReal, null, 'm_vertexWaterZPosition.2'],
  ['VertexWaterXGridCells3', INI.parseInt, null, 'm_vertexWaterXGridCells.2'],
  ['VertexWaterYGridCells3', INI.parseInt, null, 'm_vertexWaterYGridCells.2'],
  ['VertexWaterGridSize3', INI.parseReal, null, 'm_vertexWaterGridSize.2'],
  ['VertexWaterAttenuationA3', INI.parseReal, null, 'm_vertexWaterAttenuationA.2'],
  ['VertexWaterAttenuationB3', INI.parseReal, null, 'm_vertexWaterAttenuationB.2'],
  ['VertexWaterAttenuationC3', INI.parseReal, null, 'm_vertexWaterAttenuationC.2'],
  ['VertexWaterAttenuationRange3', INI.parseReal, null, 'm_vertexWaterAttenuationRange.2'],
  ['VertexWaterAvailableMaps4', INI.parseAsciiString, null, 'm_vertexWaterAvailableMaps.3'],
  ['VertexWaterHeightClampLow4', INI.parseReal, null, 'm_vertexWaterHeightClampLow.3'],
  ['VertexWaterHeightClampHi4', INI.parseReal, null, 'm_vertexWaterHeightClampHi.3'],
  ['VertexWaterAngle4', INI.parseAngleReal, null, 'm_vertexWaterAngle.3'],
  ['VertexWaterXPosition4', INI.parseReal, null, 'm_vertexWaterXPosition.3'],
  ['VertexWaterYPosition4', INI.parseReal, null, 'm_vertexWaterYPosition.3'],
  ['VertexWaterZPosition4', INI.parseReal, null, 'm_vertexWaterZPosition.3'],
  ['VertexWaterXGridCells4', INI.parseInt, null, 'm_vertexWaterXGridCells.3'],
  ['VertexWaterYGridCells4', INI.parseInt, null, 'm_vertexWaterYGridCells.3'],
  ['VertexWaterGridSize4', INI.parseReal, null, 'm_vertexWaterGridSize.3'],
  ['VertexWaterAttenuationA4', INI.parseReal, null, 'm_vertexWaterAttenuationA.3'],
  ['VertexWaterAttenuationB4', INI.parseReal, null, 'm_vertexWaterAttenuationB.3'],
  ['VertexWaterAttenuationC4', INI.parseReal, null, 'm_vertexWaterAttenuationC.3'],
  ['VertexWaterAttenuationRange4', INI.parseReal, null, 'm_vertexWaterAttenuationRange.3'],
  ['SkyBoxPositionZ', INI.parseReal, null, 'm_skyBoxPositionZ'],
  ['SkyBoxScale', INI.parseReal, null, 'm_skyBoxScale'],
  ['DrawSkyBox', parseBoolAs(2 ** -149), null, 'm_drawSkyBox'],
  ['CameraPitch', INI.parseReal, null, 'm_cameraPitch'],
  ['CameraYaw', INI.parseReal, null, 'm_cameraYaw'],
  ['CameraHeight', INI.parseReal, null, 'm_cameraHeight'],
  ['MaxCameraHeight', INI.parseReal, null, 'm_maxCameraHeight'],
  ['MinCameraHeight', INI.parseReal, null, 'm_minCameraHeight'],
  ['TerrainHeightAtEdgeOfMap', INI.parseReal, null, 'm_terrainHeightAtEdgeOfMap'],
  ['UnitDamagedThreshold', INI.parseReal, null, 'm_unitDamagedThresh'],
  ['UnitReallyDamagedThreshold', INI.parseReal, null, 'm_unitReallyDamagedThresh'],
  ['GroundStiffness', INI.parseReal, null, 'm_groundStiffness'],
  ['StructureStiffness', INI.parseReal, null, 'm_structureStiffness'],
  ['Gravity', INI.parseAccelerationReal, null, 'm_gravity'],
  ['StealthFriendlyOpacity', INI.parsePercentToReal, null, 'm_stealthFriendlyOpacity'],
  ['DefaultOcclusionDelay', INI.parseDurationUnsignedInt, null, 'm_defaultOcclusionDelay'],
  ['PartitionCellSize', INI.parseReal, null, 'm_partitionCellSize'],
  ['AmmoPipScaleFactor', INI.parseReal, null, 'm_ammoPipScaleFactor'],
  ['ContainerPipScaleFactor', INI.parseReal, null, 'm_containerPipScaleFactor'],
  ['AmmoPipWorldOffset', INI.parseCoord3D, null, 'm_ammoPipWorldOffset'],
  ['ContainerPipWorldOffset', INI.parseCoord3D, null, 'm_containerPipWorldOffset'],
  ['AmmoPipScreenOffset', INI.parseCoord2D, null, 'm_ammoPipScreenOffset'],
  ['ContainerPipScreenOffset', INI.parseCoord2D, null, 'm_containerPipScreenOffset'],
  ['HistoricDamageLimit', INI.parseDurationUnsignedInt, null, 'm_historicDamageLimit'],
  ['MaxTerrainTracks', INI.parseInt, null, 'm_maxTerrainTracks'],
  ['TimeOfDay', INI.parseIndexList, TimeOfDayNames, 'm_timeOfDay'],
  ['Weather', INI.parseIndexList, WeatherNames, 'm_weather'],
  ['MakeTrackMarks', INI.parseBool, null, 'm_makeTrackMarks'],
  ['HideGarrisonFlags', INI.parseBool, null, 'm_hideGarrisonFlags'],
  ['ForceModelsToFollowTimeOfDay', INI.parseBool, null, 'm_forceModelsToFollowTimeOfDay'],
  ['ForceModelsToFollowWeather', INI.parseBool, null, 'm_forceModelsToFollowWeather'],
  ['LevelGainAnimationName', INI.parseAsciiString, null, 'm_levelGainAnimationName'],
  ['LevelGainAnimationTime', INI.parseReal, null, 'm_levelGainAnimationDisplayTimeInSeconds'],
  ['LevelGainAnimationZRise', INI.parseReal, null, 'm_levelGainAnimationZRisePerSecond'],
  ['GetHealedAnimationName', INI.parseAsciiString, null, 'm_getHealedAnimationName'],
  ['GetHealedAnimationTime', INI.parseReal, null, 'm_getHealedAnimationDisplayTimeInSeconds'],
  ['GetHealedAnimationZRise', INI.parseReal, null, 'm_getHealedAnimationZRisePerSecond'],
  ['TerrainLightingMorningAmbient', INI.parseRGBColor, null, 'm_terrainLighting.1.0.ambient'],
  ['TerrainLightingMorningDiffuse', INI.parseRGBColor, null, 'm_terrainLighting.1.0.diffuse'],
  ['TerrainLightingMorningLightPos', INI.parseCoord3D, null, 'm_terrainLighting.1.0.lightPos'],
  ['TerrainLightingAfternoonAmbient', INI.parseRGBColor, null, 'm_terrainLighting.2.0.ambient'],
  ['TerrainLightingAfternoonDiffuse', INI.parseRGBColor, null, 'm_terrainLighting.2.0.diffuse'],
  ['TerrainLightingAfternoonLightPos', INI.parseCoord3D, null, 'm_terrainLighting.2.0.lightPos'],
  ['TerrainLightingEveningAmbient', INI.parseRGBColor, null, 'm_terrainLighting.3.0.ambient'],
  ['TerrainLightingEveningDiffuse', INI.parseRGBColor, null, 'm_terrainLighting.3.0.diffuse'],
  ['TerrainLightingEveningLightPos', INI.parseCoord3D, null, 'm_terrainLighting.3.0.lightPos'],
  ['TerrainLightingNightAmbient', INI.parseRGBColor, null, 'm_terrainLighting.4.0.ambient'],
  ['TerrainLightingNightDiffuse', INI.parseRGBColor, null, 'm_terrainLighting.4.0.diffuse'],
  ['TerrainLightingNightLightPos', INI.parseCoord3D, null, 'm_terrainLighting.4.0.lightPos'],
  ['TerrainObjectsLightingMorningAmbient', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.0.ambient'],
  ['TerrainObjectsLightingMorningDiffuse', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.0.diffuse'],
  ['TerrainObjectsLightingMorningLightPos', INI.parseCoord3D, null, 'm_terrainObjectsLighting.1.0.lightPos'],
  ['TerrainObjectsLightingAfternoonAmbient', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.0.ambient'],
  ['TerrainObjectsLightingAfternoonDiffuse', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.0.diffuse'],
  ['TerrainObjectsLightingAfternoonLightPos', INI.parseCoord3D, null, 'm_terrainObjectsLighting.2.0.lightPos'],
  ['TerrainObjectsLightingEveningAmbient', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.0.ambient'],
  ['TerrainObjectsLightingEveningDiffuse', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.0.diffuse'],
  ['TerrainObjectsLightingEveningLightPos', INI.parseCoord3D, null, 'm_terrainObjectsLighting.3.0.lightPos'],
  ['TerrainObjectsLightingNightAmbient', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.0.ambient'],
  ['TerrainObjectsLightingNightDiffuse', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.0.diffuse'],
  ['TerrainObjectsLightingNightLightPos', INI.parseCoord3D, null, 'm_terrainObjectsLighting.4.0.lightPos'],
  ['TerrainLightingMorningAmbient2', INI.parseRGBColor, null, 'm_terrainLighting.1.1.ambient'],
  ['TerrainLightingMorningDiffuse2', INI.parseRGBColor, null, 'm_terrainLighting.1.1.diffuse'],
  ['TerrainLightingMorningLightPos2', INI.parseCoord3D, null, 'm_terrainLighting.1.1.lightPos'],
  ['TerrainLightingAfternoonAmbient2', INI.parseRGBColor, null, 'm_terrainLighting.2.1.ambient'],
  ['TerrainLightingAfternoonDiffuse2', INI.parseRGBColor, null, 'm_terrainLighting.2.1.diffuse'],
  ['TerrainLightingAfternoonLightPos2', INI.parseCoord3D, null, 'm_terrainLighting.2.1.lightPos'],
  ['TerrainLightingEveningAmbient2', INI.parseRGBColor, null, 'm_terrainLighting.3.1.ambient'],
  ['TerrainLightingEveningDiffuse2', INI.parseRGBColor, null, 'm_terrainLighting.3.1.diffuse'],
  ['TerrainLightingEveningLightPos2', INI.parseCoord3D, null, 'm_terrainLighting.3.1.lightPos'],
  ['TerrainLightingNightAmbient2', INI.parseRGBColor, null, 'm_terrainLighting.4.1.ambient'],
  ['TerrainLightingNightDiffuse2', INI.parseRGBColor, null, 'm_terrainLighting.4.1.diffuse'],
  ['TerrainLightingNightLightPos2', INI.parseCoord3D, null, 'm_terrainLighting.4.1.lightPos'],
  ['TerrainObjectsLightingMorningAmbient2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.1.ambient'],
  ['TerrainObjectsLightingMorningDiffuse2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.1.diffuse'],
  ['TerrainObjectsLightingMorningLightPos2', INI.parseCoord3D, null, 'm_terrainObjectsLighting.1.1.lightPos'],
  ['TerrainObjectsLightingAfternoonAmbient2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.1.ambient'],
  ['TerrainObjectsLightingAfternoonDiffuse2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.1.diffuse'],
  ['TerrainObjectsLightingAfternoonLightPos2', INI.parseCoord3D, null, 'm_terrainObjectsLighting.2.1.lightPos'],
  ['TerrainObjectsLightingEveningAmbient2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.1.ambient'],
  ['TerrainObjectsLightingEveningDiffuse2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.1.diffuse'],
  ['TerrainObjectsLightingEveningLightPos2', INI.parseCoord3D, null, 'm_terrainObjectsLighting.3.1.lightPos'],
  ['TerrainObjectsLightingNightAmbient2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.1.ambient'],
  ['TerrainObjectsLightingNightDiffuse2', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.1.diffuse'],
  ['TerrainObjectsLightingNightLightPos2', INI.parseCoord3D, null, 'm_terrainObjectsLighting.4.1.lightPos'],
  ['TerrainLightingMorningAmbient3', INI.parseRGBColor, null, 'm_terrainLighting.1.2.ambient'],
  ['TerrainLightingMorningDiffuse3', INI.parseRGBColor, null, 'm_terrainLighting.1.2.diffuse'],
  ['TerrainLightingMorningLightPos3', INI.parseCoord3D, null, 'm_terrainLighting.1.2.lightPos'],
  ['TerrainLightingAfternoonAmbient3', INI.parseRGBColor, null, 'm_terrainLighting.2.2.ambient'],
  ['TerrainLightingAfternoonDiffuse3', INI.parseRGBColor, null, 'm_terrainLighting.2.2.diffuse'],
  ['TerrainLightingAfternoonLightPos3', INI.parseCoord3D, null, 'm_terrainLighting.2.2.lightPos'],
  ['TerrainLightingEveningAmbient3', INI.parseRGBColor, null, 'm_terrainLighting.3.2.ambient'],
  ['TerrainLightingEveningDiffuse3', INI.parseRGBColor, null, 'm_terrainLighting.3.2.diffuse'],
  ['TerrainLightingEveningLightPos3', INI.parseCoord3D, null, 'm_terrainLighting.3.2.lightPos'],
  ['TerrainLightingNightAmbient3', INI.parseRGBColor, null, 'm_terrainLighting.4.2.ambient'],
  ['TerrainLightingNightDiffuse3', INI.parseRGBColor, null, 'm_terrainLighting.4.2.diffuse'],
  ['TerrainLightingNightLightPos3', INI.parseCoord3D, null, 'm_terrainLighting.4.2.lightPos'],
  ['TerrainObjectsLightingMorningAmbient3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.2.ambient'],
  ['TerrainObjectsLightingMorningDiffuse3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.1.2.diffuse'],
  ['TerrainObjectsLightingMorningLightPos3', INI.parseCoord3D, null, 'm_terrainObjectsLighting.1.2.lightPos'],
  ['TerrainObjectsLightingAfternoonAmbient3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.2.ambient'],
  ['TerrainObjectsLightingAfternoonDiffuse3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.2.2.diffuse'],
  ['TerrainObjectsLightingAfternoonLightPos3', INI.parseCoord3D, null, 'm_terrainObjectsLighting.2.2.lightPos'],
  ['TerrainObjectsLightingEveningAmbient3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.2.ambient'],
  ['TerrainObjectsLightingEveningDiffuse3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.3.2.diffuse'],
  ['TerrainObjectsLightingEveningLightPos3', INI.parseCoord3D, null, 'm_terrainObjectsLighting.3.2.lightPos'],
  ['TerrainObjectsLightingNightAmbient3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.2.ambient'],
  ['TerrainObjectsLightingNightDiffuse3', INI.parseRGBColor, null, 'm_terrainObjectsLighting.4.2.diffuse'],
  ['TerrainObjectsLightingNightLightPos3', INI.parseCoord3D, null, 'm_terrainObjectsLighting.4.2.lightPos'],
  ['NumberGlobalLights', INI.parseInt, null, 'm_numGlobalLights'],
  ['InfantryLightMorningScale', INI.parseReal, null, 'm_infantryLightScale.1'],
  ['InfantryLightAfternoonScale', INI.parseReal, null, 'm_infantryLightScale.2'],
  ['InfantryLightEveningScale', INI.parseReal, null, 'm_infantryLightScale.3'],
  ['InfantryLightNightScale', INI.parseReal, null, 'm_infantryLightScale.4'],
  ['MaxTranslucentObjects', INI.parseInt, null, 'm_maxVisibleTranslucentObjects'],
  ['OccludedColorLuminanceScale', INI.parseReal, null, 'm_occludedLuminanceScale'],
  ['MaxRoadSegments', INI.parseInt, null, 'm_maxRoadSegments'],
  ['MaxRoadVertex', INI.parseInt, null, 'm_maxRoadVertex'],
  ['MaxRoadIndex', INI.parseInt, null, 'm_maxRoadIndex'],
  ['MaxRoadTypes', INI.parseInt, null, 'm_maxRoadTypes'],
  ['ValuePerSupplyBox', INI.parseInt, null, 'm_baseValuePerSupplyBox'],
  ['AudioOn', INI.parseBool, null, 'm_audioOn'],
  ['MusicOn', INI.parseBool, null, 'm_musicOn'],
  ['SoundsOn', INI.parseBool, null, 'm_soundsOn'],
  ['Sounds3DOn', INI.parseBool, null, 'm_sounds3DOn'],
  ['SpeechOn', INI.parseBool, null, 'm_speechOn'],
  ['VideoOn', INI.parseBool, null, 'm_videoOn'],
  ['DisableCameraMovements', INI.parseBool, null, 'm_disableCameraMovement'],
  ['DebugAI', parseBoolAs(1), null, 'm_debugAI'],
  ['DebugAIObstacles', INI.parseBool, null, 'm_debugAIObstacles'],
  ['ShowClientPhysics', INI.parseBool, null, 'm_showClientPhysics'],
  ['ShowTerrainNormals', INI.parseBool, null, 'm_showTerrainNormals'],
  ['ShowObjectHealth', INI.parseBool, null, 'm_showObjectHealth'],
  ['ParticleScale', INI.parseReal, null, 'm_particleScale'],
  ['AutoFireParticleSmallPrefix', INI.parseAsciiString, null, 'm_autoFireParticleSmallPrefix'],
  ['AutoFireParticleSmallSystem', INI.parseAsciiString, null, 'm_autoFireParticleSmallSystem'],
  ['AutoFireParticleSmallMax', INI.parseInt, null, 'm_autoFireParticleSmallMax'],
  ['AutoFireParticleMediumPrefix', INI.parseAsciiString, null, 'm_autoFireParticleMediumPrefix'],
  ['AutoFireParticleMediumSystem', INI.parseAsciiString, null, 'm_autoFireParticleMediumSystem'],
  ['AutoFireParticleMediumMax', INI.parseInt, null, 'm_autoFireParticleMediumMax'],
  ['AutoFireParticleLargePrefix', INI.parseAsciiString, null, 'm_autoFireParticleLargePrefix'],
  ['AutoFireParticleLargeSystem', INI.parseAsciiString, null, 'm_autoFireParticleLargeSystem'],
  ['AutoFireParticleLargeMax', INI.parseInt, null, 'm_autoFireParticleLargeMax'],
  ['AutoSmokeParticleSmallPrefix', INI.parseAsciiString, null, 'm_autoSmokeParticleSmallPrefix'],
  ['AutoSmokeParticleSmallSystem', INI.parseAsciiString, null, 'm_autoSmokeParticleSmallSystem'],
  ['AutoSmokeParticleSmallMax', INI.parseInt, null, 'm_autoSmokeParticleSmallMax'],
  ['AutoSmokeParticleMediumPrefix', INI.parseAsciiString, null, 'm_autoSmokeParticleMediumPrefix'],
  ['AutoSmokeParticleMediumSystem', INI.parseAsciiString, null, 'm_autoSmokeParticleMediumSystem'],
  ['AutoSmokeParticleMediumMax', INI.parseInt, null, 'm_autoSmokeParticleMediumMax'],
  ['AutoSmokeParticleLargePrefix', INI.parseAsciiString, null, 'm_autoSmokeParticleLargePrefix'],
  ['AutoSmokeParticleLargeSystem', INI.parseAsciiString, null, 'm_autoSmokeParticleLargeSystem'],
  ['AutoSmokeParticleLargeMax', INI.parseInt, null, 'm_autoSmokeParticleLargeMax'],
  ['AutoAflameParticlePrefix', INI.parseAsciiString, null, 'm_autoAflameParticlePrefix'],
  ['AutoAflameParticleSystem', INI.parseAsciiString, null, 'm_autoAflameParticleSystem'],
  ['AutoAflameParticleMax', INI.parseInt, null, 'm_autoAflameParticleMax'],
  ['BuildSpeed', INI.parseReal, null, 'm_BuildSpeed'],
  ['MinDistFromEdgeOfMapForBuild', INI.parseReal, null, 'm_MinDistFromEdgeOfMapForBuild'],
  ['SupplyBuildBorder', INI.parseReal, null, 'm_SupplyBuildBorder'],
  ['AllowedHeightVariationForBuilding', INI.parseReal, null, 'm_allowedHeightVariationForBuilding'],
  ['MinLowEnergyProductionSpeed', INI.parseReal, null, 'm_MinLowEnergyProductionSpeed'],
  ['MaxLowEnergyProductionSpeed', INI.parseReal, null, 'm_MaxLowEnergyProductionSpeed'],
  ['LowEnergyPenaltyModifier', INI.parseReal, null, 'm_LowEnergyPenaltyModifier'],
  ['MultipleFactory', INI.parseReal, null, 'm_MultipleFactory'],
  ['RefundPercent', INI.parsePercentToReal, null, 'm_RefundPercent'],
  ['CommandCenterHealRange', INI.parseReal, null, 'm_commandCenterHealRange'],
  ['CommandCenterHealAmount', INI.parseReal, null, 'm_commandCenterHealAmount'],
  ['StandardMinefieldDensity', INI.parseReal, null, 'm_standardMinefieldDensity'],
  ['StandardMinefieldDistance', INI.parseReal, null, 'm_standardMinefieldDistance'],
  ['MaxLineBuildObjects', INI.parseInt, null, 'm_maxLineBuildObjects'],
  ['MaxTunnelCapacity', INI.parseInt, null, 'm_maxTunnelCapacity'],
  ['MaxParticleCount', INI.parseInt, null, 'm_maxParticleCount'],
  ['MaxFieldParticleCount', INI.parseInt, null, 'm_maxFieldParticleCount'],
  ['HorizontalScrollSpeedFactor', INI.parseReal, null, 'm_horizontalScrollSpeedFactor'],
  ['VerticalScrollSpeedFactor', INI.parseReal, null, 'm_verticalScrollSpeedFactor'],
  ['ScrollAmountCutoff', INI.parseReal, null, 'm_scrollAmountCutoff'],
  ['CameraAdjustSpeed', INI.parseReal, null, 'm_cameraAdjustSpeed'],
  ['EnforceMaxCameraHeight', INI.parseBool, null, 'm_enforceMaxCameraHeight'],
  ['KeyboardScrollSpeedFactor', INI.parseReal, null, 'm_keyboardScrollFactor'],
  ['KeyboardDefaultScrollSpeedFactor', INI.parseReal, null, 'm_keyboardDefaultScrollFactor'],
  ['MovementPenaltyDamageState', INI.parseIndexList, TheBodyDamageTypeNames, 'm_movementPenaltyDamageState'],
  ['HealthBonus_Veteran', INI.parsePercentToReal, null, 'm_healthBonus.1'],
  ['HealthBonus_Elite', INI.parsePercentToReal, null, 'm_healthBonus.2'],
  ['HealthBonus_Heroic', INI.parsePercentToReal, null, 'm_healthBonus.3'],
  ['HumanSoloPlayerHealthBonus_Easy', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.0.0'],
  ['HumanSoloPlayerHealthBonus_Normal', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.0.1'],
  ['HumanSoloPlayerHealthBonus_Hard', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.0.2'],
  ['AISoloPlayerHealthBonus_Easy', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.1.0'],
  ['AISoloPlayerHealthBonus_Normal', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.1.1'],
  ['AISoloPlayerHealthBonus_Hard', INI.parsePercentToReal, null, 'm_soloPlayerHealthBonusForDifficulty.1.2'],
  // Behind a function, since weapon.ts is loaded after this file.
  ['WeaponBonus', (ini, instance, store: Ref<WeaponBonusSet>, userData) => WeaponBonusSet.parseWeaponBonusSetPtr(ini, instance, store, userData), null, 'm_weaponBonusSet'],
  ['DefaultStructureRubbleHeight', INI.parseReal, null, 'm_defaultStructureRubbleHeight'],
  ['FixedSeed', INI.parseInt, null, 'm_fixedSeed'],
  ['ShellMapName', INI.parseAsciiString, null, 'm_shellMapName'],
  ['ShellMapOn', INI.parseBool, null, 'm_shellMapOn'],
  ['PlayIntro', INI.parseBool, null, 'm_playIntro'],
  ['FirewallBehavior', INI.parseUnsignedInt, null, 'm_firewallBehavior'],
  ['FirewallPortOverride', INI.parseUnsignedInt, null, 'm_firewallPortOverride'],
  ['FirewallPortAllocationDelta', parseIntAsShort, null, 'm_firewallPortAllocationDelta'],
  ['GroupSelectMinSelectSize', INI.parseInt, null, 'm_groupSelectMinSelectSize'],
  ['GroupSelectVolumeBase', INI.parseReal, null, 'm_groupSelectVolumeBase'],
  ['GroupSelectVolumeIncrement', INI.parseReal, null, 'm_groupSelectVolumeIncrement'],
  ['MaxUnitSelectSounds', INI.parseInt, null, 'm_maxUnitSelectSounds'],
  ['SelectionFlashSaturationFactor', INI.parseReal, null, 'm_selectionFlashSaturationFactor'],
  ['SelectionFlashHouseColor', INI.parseBool, null, 'm_selectionFlashHouseColor'],
  ['CameraAudibleRadius', INI.parseReal, null, 'm_cameraAudibleRadius'],
  ['GroupMoveClickToGatherAreaFactor', INI.parseReal, null, 'm_groupMoveClickToGatherFactor'],
  ['ShakeSubtleIntensity', INI.parseReal, null, 'm_shakeSubtleIntensity'],
  ['ShakeNormalIntensity', INI.parseReal, null, 'm_shakeNormalIntensity'],
  ['ShakeStrongIntensity', INI.parseReal, null, 'm_shakeStrongIntensity'],
  ['ShakeSevereIntensity', INI.parseReal, null, 'm_shakeSevereIntensity'],
  ['ShakeCineExtremeIntensity', INI.parseReal, null, 'm_shakeCineExtremeIntensity'],
  ['ShakeCineInsaneIntensity', INI.parseReal, null, 'm_shakeCineInsaneIntensity'],
  ['MaxShakeIntensity', INI.parseReal, null, 'm_maxShakeIntensity'],
  ['MaxShakeRange', INI.parseReal, null, 'm_maxShakeRange'],
  ['SellPercentage', INI.parsePercentToReal, null, 'm_sellPercentage'],
  ['BaseRegenHealthPercentPerSecond', INI.parsePercentToReal, null, 'm_baseRegenHealthPercentPerSecond'],
  ['BaseRegenDelay', INI.parseDurationUnsignedInt, null, 'm_baseRegenDelay'],
  ['SpecialPowerViewObject', INI.parseAsciiString, null, 'm_specialPowerViewObjectName'],
  ['StandardPublicBone', INI.parseAsciiStringVectorAppend, null, 'm_standardPublicBones'],
  ['ShowMetrics', INI.parseBool, null, 'm_showMetrics'],
  ['DefaultStartingCash', Money.parseMoneyAmount, null, 'm_defaultStartingCash'],
  ['ShroudColor', INI.parseRGBColor, null, 'm_shroudColor'],
  ['ClearAlpha', INI.parseUnsignedByte, null, 'm_clearAlpha'],
  ['FogAlpha', INI.parseUnsignedByte, null, 'm_fogAlpha'],
  ['ShroudAlpha', INI.parseUnsignedByte, null, 'm_shroudAlpha'],
  ['HotKeyTextColor', INI.parseColorInt, null, 'm_hotKeyTextColor'],
  ['PowerBarBase', INI.parseInt, null, 'm_powerBarBase'],
  ['PowerBarIntervals', INI.parseReal, null, 'm_powerBarIntervals'],
  ['PowerBarYellowRange', INI.parseInt, null, 'm_powerBarYellowRange'],
  ['UnlookPersistDuration', INI.parseDurationUnsignedInt, null, 'm_unlookPersistDuration'],
  ['NetworkFPSHistoryLength', INI.parseUnsignedInt, null, 'm_networkFPSHistoryLength'],
  ['NetworkLatencyHistoryLength', INI.parseUnsignedInt, null, 'm_networkLatencyHistoryLength'],
  ['NetworkRunAheadMetricsTime', INI.parseUnsignedInt, null, 'm_networkRunAheadMetricsTime'],
  ['NetworkCushionHistoryLength', INI.parseUnsignedInt, null, 'm_networkCushionHistoryLength'],
  ['NetworkRunAheadSlack', INI.parseUnsignedInt, null, 'm_networkRunAheadSlack'],
  ['NetworkKeepAliveDelay', INI.parseUnsignedInt, null, 'm_networkKeepAliveDelay'],
  ['NetworkDisconnectTime', INI.parseUnsignedInt, null, 'm_networkDisconnectTime'],
  ['NetworkPlayerTimeoutTime', INI.parseUnsignedInt, null, 'm_networkPlayerTimeoutTime'],
  ['NetworkDisconnectScreenNotifyTime', INI.parseUnsignedInt, null, 'm_networkDisconnectScreenNotifyTime'],
  ['KeyboardCameraRotateSpeed', INI.parseReal, null, 'm_keyboardCameraRotateSpeed'],
  ['PlayStats', INI.parseInt, null, 'm_playStats'],

  [null, null, null, 0], // keep this last
]

/** A struct or an array is copied, a pointer (WeaponBonusSet, the next GlobalData) is not. */
const copied = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(copied)
  if (v instanceof Money) return new Money().set(v)
  return typeof v === 'object' && v !== null && 'clone' in v ? (v.clone as () => unknown).call(v) : v
}

export class GlobalData_TerrainLighting {
  ambient = new RGBColor()
  diffuse = new RGBColor()
  lightPos = new Coord3D()
  clone(): GlobalData_TerrainLighting {
    const copy = new GlobalData_TerrainLighting()
    copy.ambient.set(this.ambient)
    copy.diffuse.set(this.diffuse)
    copy.lightPos.set(this.lightPos)
    return copy
  }
}

function makeLighting(): GlobalData_TerrainLighting[][] {
  return Array.from({ length: TimeOfDay.TIME_OF_DAY_COUNT }, () =>
    Array.from({ length: MAX_GLOBAL_LIGHTS }, () => {
      const lighting = new GlobalData_TerrainLighting()
      lighting.lightPos.z = -1
      return lighting
    }),
  )
}

function addFileToCRC(crc: CRC, filename: string): void {
  const fp = G.TheFileSystem!.openFile(filename, File_access.READ | File_access.BINARY)
  if (fp !== null) {
    const crcBlock = new Uint8Array(65536)
    let amtRead: number
    while ((amtRead = fp.read(crcBlock, crcBlock.length)) > 0) crc.computeCRC(crcBlock, amtRead)
    fp.close()
  }
}

/** Global data container class. Defines all global game data used by the system */
export class GlobalData extends SubsystemInterface {
  m_mapName = ''
  m_moveHintName = ''
  m_useTrees = false
  m_useTreeSway = true
  m_useDrawModuleLOD = false
  m_useHeatEffects = true
  m_useFpsLimit = false
  m_dumpAssetUsage = false
  m_framesPerSecondLimit = 0
  m_chipSetType = 0
  m_headless = false
  m_windowed = false
  m_xResolution = 800
  m_yResolution = 600
  m_maxShellScreens = 0
  m_useCloudMap = false
  m_use3WayTerrainBlends = 1
  m_useLightMap = false
  m_bilinearTerrainTex = false
  m_trilinearTerrainTex = false
  m_multiPassTerrain = false
  m_adjustCliffTextures = false
  m_stretchTerrain = false
  m_useHalfHeightMap = false
  m_drawEntireTerrain = false
  m_terrainLOD: _TerrainLOD = _TerrainLOD.TERRAIN_LOD_AUTOMATIC
  m_enableDynamicLOD = true
  m_enableStaticLOD = true
  m_terrainLODTargetTimeMS = 0
  m_useAlternateMouse = false
  m_clientRetaliationModeEnabled = true
  m_doubleClickAttackMove = false
  m_rightMouseAlwaysScrolls = false
  m_useWaterPlane = false
  m_useCloudPlane = false
  m_useShadowVolumes = false
  m_useShadowDecals = false
  m_textureReductionFactor = -1
  m_enableBehindBuildingMarkers = true
  m_waterPositionX = 0
  m_waterPositionY = 0
  m_waterPositionZ = 0
  m_waterExtentX = 0
  m_waterExtentY = 0
  m_waterType = 0
  m_showSoftWaterEdge = true
  m_usingWaterTrackEditor = false
  m_isWorldBuilder = false
  m_featherWater = 0
  m_vertexWaterAvailableMaps: string[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill('')
  m_vertexWaterHeightClampLow: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterHeightClampHi: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterAngle: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterXPosition: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterYPosition: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterZPosition: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterXGridCells: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterYGridCells: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterGridSize: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterAttenuationA: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterAttenuationB: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterAttenuationC: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_vertexWaterAttenuationRange: number[] = Array(GlobalData_MAX_WATER_GRID_SETTINGS).fill(0)
  m_downwindAngle = fround(-0.785)
  m_skyBoxPositionZ = 0
  /** A flag that the C++ keeps in a Real. */
  m_drawSkyBox = 0
  m_skyBoxScale = 4.5
  m_cameraPitch = 0
  m_cameraYaw = 0
  m_cameraHeight = 0
  m_maxCameraHeight = 300
  m_minCameraHeight = 100
  m_terrainHeightAtEdgeOfMap = 0
  m_unitDamagedThresh = 0.5
  m_unitReallyDamagedThresh = fround(0.1)
  m_groundStiffness = 0.5
  m_structureStiffness = 0.5
  /** acceleration due to gravity, in dist/frame^2 */
  m_gravity = -1
  m_stealthFriendlyOpacity = 0.5
  m_defaultOcclusionDelay = LOGICFRAMES_PER_SECOND * 3
  m_preloadAssets = false
  m_preloadEverything = false
  m_preloadReport = false
  m_partitionCellSize = 0
  m_ammoPipWorldOffset = new Coord3D()
  m_containerPipWorldOffset = new Coord3D()
  m_ammoPipScreenOffset = new Coord2D()
  m_containerPipScreenOffset = new Coord2D()
  m_ammoPipScaleFactor = 1
  m_containerPipScaleFactor = 1
  m_historicDamageLimit = 0
  m_maxTerrainTracks = 0
  m_maxTankTrackEdges = 100
  m_maxTankTrackOpaqueEdges = 25
  m_maxTankTrackFadeDelay = 300000
  m_levelGainAnimationName = ''
  m_levelGainAnimationDisplayTimeInSeconds = 0
  m_levelGainAnimationZRisePerSecond = 0
  m_getHealedAnimationName = ''
  m_getHealedAnimationDisplayTimeInSeconds = 0
  m_getHealedAnimationZRisePerSecond = 0
  m_timeOfDay: TimeOfDay = TimeOfDay.TIME_OF_DAY_AFTERNOON
  m_weather: Weather = Weather.WEATHER_NORMAL
  m_makeTrackMarks = false
  m_hideGarrisonFlags = false
  m_forceModelsToFollowTimeOfDay = true
  m_forceModelsToFollowWeather = true
  m_terrainLighting = makeLighting()
  m_terrainObjectsLighting = makeLighting()
  m_terrainAmbient = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new RGBColor())
  m_terrainDiffuse = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new RGBColor())
  m_terrainLightPos = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new Coord3D(0, 0, -1))
  m_infantryLightScale: number[] = [0, 1.5, 1.5, 1.5, 1.5]
  m_scriptOverrideInfantryLightScale = -1
  m_soloPlayerHealthBonusForDifficulty: number[][] = Array.from({ length: PlayerType.PLAYERTYPE_COUNT }, () => Array(GameDifficulty.DIFFICULTY_COUNT).fill(1))
  m_maxVisibleTranslucentObjects = 512
  m_maxVisibleOccluderObjects = 512
  m_maxVisibleOccludeeObjects = 512
  m_maxVisibleNonOccluderOrOccludeeObjects = 512
  m_occludedLuminanceScale = 0.5
  m_numGlobalLights = 3
  m_maxRoadSegments = 0
  m_maxRoadVertex = 0
  m_maxRoadIndex = 0
  m_maxRoadTypes = 0
  m_audioOn = true
  m_musicOn = true
  m_soundsOn = true
  m_sounds3DOn = true
  m_speechOn = true
  m_videoOn = true
  m_disableCameraMovement = false
  m_useFX = true
  m_showClientPhysics = true
  m_showTerrainNormals = false
  m_noDraw = 0
  m_debugAI: AIDebugOptions = AIDebugOptions.AI_DEBUG_NONE
  m_debugSupplyCenterPlacement = false
  m_debugAIObstacles = false
  m_showObjectHealth = false
  m_scriptDebug = false
  m_particleEdit = false
  m_displayDebug = false
  m_winCursors = true
  m_constantDebugUpdate = false
  m_showTeamDot = false
  m_forceBenchmark = false
  m_fixedSeed = -1
  m_particleScale = 1
  m_autoFireParticleSmallPrefix = ''
  m_autoFireParticleSmallSystem = ''
  m_autoFireParticleSmallMax = 0
  m_autoFireParticleMediumPrefix = ''
  m_autoFireParticleMediumSystem = ''
  m_autoFireParticleMediumMax = 0
  m_autoFireParticleLargePrefix = ''
  m_autoFireParticleLargeSystem = ''
  m_autoFireParticleLargeMax = 0
  m_autoSmokeParticleSmallPrefix = ''
  m_autoSmokeParticleSmallSystem = ''
  m_autoSmokeParticleSmallMax = 0
  m_autoSmokeParticleMediumPrefix = ''
  m_autoSmokeParticleMediumSystem = ''
  m_autoSmokeParticleMediumMax = 0
  m_autoSmokeParticleLargePrefix = ''
  m_autoSmokeParticleLargeSystem = ''
  m_autoSmokeParticleLargeMax = 0
  m_autoAflameParticlePrefix = ''
  m_autoAflameParticleSystem = ''
  m_autoAflameParticleMax = 0
  m_netMinPlayers = 1
  m_defaultIP = 0
  m_firewallBehavior: number = FirewallHelperClass_tFirewallBehaviorType.FIREWALL_TYPE_UNKNOWN
  m_firewallSendDelay = false
  m_firewallPortOverride = 0
  m_firewallPortAllocationDelta = 0
  m_baseValuePerSupplyBox = 100
  m_BuildSpeed = 0
  m_MinDistFromEdgeOfMapForBuild = 0
  m_SupplyBuildBorder = 0
  m_allowedHeightVariationForBuilding = 0
  m_MinLowEnergyProductionSpeed = 0
  m_MaxLowEnergyProductionSpeed = 0
  m_LowEnergyPenaltyModifier = 0
  m_MultipleFactory = 0
  m_RefundPercent = 0
  m_commandCenterHealRange = 0
  m_commandCenterHealAmount = 0
  m_maxLineBuildObjects = 0
  m_maxTunnelCapacity = 0
  m_horizontalScrollSpeedFactor = 1
  m_verticalScrollSpeedFactor = 1
  m_scrollAmountCutoff = 10
  m_cameraAdjustSpeed = fround(0.1)
  m_enforceMaxCameraHeight = true
  m_buildMapCache = false
  m_initialFile = ''
  m_pendingFile = ''
  m_maxParticleCount = 0
  m_maxFieldParticleCount = 30
  m_weaponBonusSet: WeaponBonusSet | null = new WeaponBonusSet()
  m_healthBonus: number[] = Array(VeterancyLevel.LEVEL_COUNT).fill(1)
  m_defaultStructureRubbleHeight = 1
  m_shellMapName = 'Maps\\ShellMap1\\ShellMap1.map'
  m_shellMapOn = true
  m_playIntro = true
  m_playSizzle = true
  m_afterIntro = false
  m_allowExitOutOfMovies = false
  m_loadScreenRender = false
  m_keyboardScrollFactor = 0.5
  m_keyboardDefaultScrollFactor = 0.5
  m_musicVolumeFactor = 0.5
  m_SFXVolumeFactor = 0.5
  m_voiceVolumeFactor = 0.5
  m_3DSoundPref = false
  m_animateWindows = true
  m_incrementalAGPBuf = false
  m_iniCRC = 0
  m_exeCRC = 0
  m_movementPenaltyDamageState: BodyDamageType = BodyDamageType.BODY_REALLYDAMAGED
  m_groupSelectMinSelectSize = 5
  m_groupSelectVolumeBase = 0.5
  m_groupSelectVolumeIncrement = fround(0.02)
  m_maxUnitSelectSounds = 8
  m_selectionFlashSaturationFactor = 0.5
  m_selectionFlashHouseColor = false
  m_cameraAudibleRadius = 500
  m_groupMoveClickToGatherFactor = 1
  m_antiAliasBoxValue = 0
  m_languageFilterPref = true
  m_loadScreenDemo = false
  m_disableRender = false
  m_saveCameraInReplay = false
  m_useCameraInReplay = false
  m_shakeSubtleIntensity = 0.5
  m_shakeNormalIntensity = 1
  m_shakeStrongIntensity = 2.5
  m_shakeSevereIntensity = 5
  m_shakeCineExtremeIntensity = 8
  m_shakeCineInsaneIntensity = 12
  m_maxShakeIntensity = 10
  m_maxShakeRange = 150
  m_sellPercentage = 1
  m_baseRegenHealthPercentPerSecond = 0
  m_baseRegenDelay = 0
  m_hotKeyTextColor = GameMakeColor(255, 255, 0, 255)
  m_specialPowerViewObjectName = ''
  m_standardPublicBones: string[] = []
  m_standardMinefieldDensity = fround(0.01)
  m_standardMinefieldDistance = 40
  m_showMetrics = false
  m_defaultStartingCash = new Money()
  m_debugShowGraphicalFramerate = false
  m_powerBarBase = 7
  m_powerBarIntervals = 3
  m_powerBarYellowRange = 5
  m_displayGamma = 1
  m_unlookPersistDuration = 30
  m_shouldUpdateTGAToDDS = false
  m_doubleClickTimeMS = 500 // GetDoubleClickTime(): what Windows and the reference say when nobody has changed it
  m_shroudColor = new RGBColor()
  m_clearAlpha = 255
  m_fogAlpha = 127
  m_shroudAlpha = 0
  m_networkFPSHistoryLength = 30
  m_networkLatencyHistoryLength = 200
  m_networkCushionHistoryLength = 10
  m_networkRunAheadMetricsTime = 500
  m_networkKeepAliveDelay = 20
  m_networkRunAheadSlack = 10
  m_networkDisconnectTime = 5000
  m_networkPlayerTimeoutTime = 60000
  m_networkDisconnectScreenNotifyTime = 15000
  m_keyboardCameraRotateSpeed = fround(0.1)
  m_playStats = -1
  m_TiVOFastMode = false
  m_isBreakableMovie = false
  m_breakTheMovie = false
  m_modDir = ''
  m_modBIG = ''

  /** the original global data instance (no overrides) */
  static m_theOriginal: GlobalData | null = null
  /** Generals has the name of the folder in GameData.ini, Zero Hour in the registry. */
  m_userDataLeafName = ''
  m_userDataDir = ''
  /** next instance (for overrides) */
  m_next: GlobalData | null = null

  constructor() {
    super()

    // we have now instanced a global data instance, if theOriginal is NULL, this is
    // *the* very first instance and it shall be recorded.  This way, when we load
    // overrides of the global data, we can revert to the common, original data
    // in m_theOriginal
    if (GlobalData.m_theOriginal === null) GlobalData.m_theOriginal = this

    this.m_shroudColor.setFromInt(0x00ffffff)
    this.setTimeOfDay(this.m_timeOfDay)

    // The original begins with the bytes of its own .exe. There is none here, and the reference leaves them out on Linux too.
    const exeCRC = new CRC()
    if (G.TheVersion) {
      const version = G.TheVersion.getVersionNumber()
      exeCRC.computeCRC(Uint8Array.of(version, version >> 8, version >> 16, version >> 24), 4)
    }
    // Add in MP scripts to the EXE CRC, since the game will go out of sync if they change
    addFileToCRC(exeCRC, 'Data\\Scripts\\SkirmishScripts.scb')
    addFileToCRC(exeCRC, 'Data\\Scripts\\MultiplayerScripts.scb')
    this.m_exeCRC = exeCRC.get()

    // Set user data directory based on registry settings instead of INI parameters. This allows us to
    // localize the leaf name.
    if (!RTS.GENERALS) {
      const leafName = ref('')
      if (!GetStringFromRegistry('', 'UserDataLeafName', leafName)) {
        // Use something, anything
        leafName.value = 'Command and Conquer Generals Zero Hour Data'
      }
      this.setUserDataDir(leafName.value)
    }
  }

  private setUserDataDir(leafName: string): void {
    let directory = GlobalDataFile.SHGetSpecialFolderPath()
    if (directory === null) return
    if (!directory.endsWith('\\')) directory += '\\'
    directory += leafName
    if (!directory.endsWith('\\')) directory += '\\'

    G.TheFileSystem!.createDirectory(directory)
    this.m_userDataDir = directory
  }

  override destroy(): void {
    if (this.m_weaponBonusSet) this.m_weaponBonusSet.destroy()

    if (GlobalData.m_theOriginal === this) {
      GlobalData.m_theOriginal = null
      G.TheWritableGlobalData = null
    }
    super.destroy()
  }

  /** Use this function to set the Time of day */
  setTimeOfDay(tod: TimeOfDay): boolean {
    if (tod >= TimeOfDay.TIME_OF_DAY_COUNT || tod < TimeOfDay.TIME_OF_DAY_FIRST) return false

    this.m_timeOfDay = tod
    for (let i = 0; i < MAX_GLOBAL_LIGHTS; i++) {
      this.m_terrainAmbient[i]!.set(this.m_terrainLighting[tod]![i]!.ambient)
      this.m_terrainDiffuse[i]!.set(this.m_terrainLighting[tod]![i]!.diffuse)
      this.m_terrainLightPos[i]!.set(this.m_terrainLighting[tod]![i]!.lightPos)
    }

    return true
  }

  /** Create a new global data instance to override the existing data set. Its values were meant to be a copy of the current data, but see `set`. */
  newOverride(): GlobalData {
    const override = new GlobalData()

    // copy the data from the latest override (TheWritableGlobalData) to the newly created instance
    override.set(G.TheWritableGlobalData!)

    // link the override to the previously created one, the link order is important here
    // for the reset function, if you change the way things are linked
    // for overrides make sure you update the reset function
    override.m_next = G.TheWritableGlobalData

    // set this new instance as the 'most current override' where we will access all data from
    G.TheWritableGlobalData = override

    return override
  }

  /**
   * Copies all fields, as the C++ of the reference does. The original's operator= is a stub that copies nothing, so where the map.ini of a map has a GameData block, all that
   * the block does not name would have the values of the constructor in that game. None of the game's own maps has such a block, and those of players expect the copy.
   */
  set(that: GlobalData): this {
    for (const key of Object.keys(that) as (keyof GlobalData)[]) (this as Record<string, unknown>)[key] = copied(that[key])
    return this
  }

  override init(): void {
    // nothing
  }

  /** Reset, remove any override data instances and return to just the initial one */
  override reset(): void {
    // delete any data instances that were loaded as an override and set the original
    // global data instance as the singleton TheWritableGlobalData once again
    while (G.TheWritableGlobalData !== GlobalData.m_theOriginal) {
      // get next instance
      const next = G.TheWritableGlobalData!.m_next

      // delete the head of the global data list (the latest override)
      G.TheWritableGlobalData!.destroy()

      // set next as top
      G.TheWritableGlobalData = next
    }
  }

  override update(): void {}

  /** the trailing '\' is included! */
  getPath_UserData(): string {
    return this.m_userDataDir
  }

  /** Parse GameData entry */
  static parseGameDataDefinition(ini: INI): void {
    if (G.TheWritableGlobalData && ini.getLoadType() !== INILoadType.INI_LOAD_MULTIFILE) {
      // if the type of loading we're doing creates override data, we need to
      // be loading into a new override item
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) G.TheWritableGlobalData.newOverride()
    } else if (!G.TheWritableGlobalData) {
      // we don't have any global data instance at all yet, create one
      G.TheWritableGlobalData = new GlobalData()
    }
    // If we're multifile, then continue loading stuff into the Global Data as normal.

    // parse the ini weapon definition
    const data = G.TheWritableGlobalData
    ini.initFromINI(data, s_GlobalDataFieldParseTable)
    if (RTS.GENERALS) data.setUserDataDir(data.m_userDataLeafName)

    // override INI values with user preferences
    const optionPref = new OptionPreferences()
    data.m_useAlternateMouse = optionPref.getAlternateMouseModeEnabled()
    data.m_clientRetaliationModeEnabled = optionPref.getRetaliationModeEnabled()
    data.m_doubleClickAttackMove = optionPref.getDoubleClickAttackMoveEnabled()
    data.m_keyboardScrollFactor = optionPref.getScrollFactor()
    data.m_defaultIP = optionPref.getLANIPAddress()
    data.m_firewallSendDelay = optionPref.getSendDelay()
    data.m_firewallBehavior = optionPref.getFirewallBehavior() >>> 0
    data.m_firewallPortAllocationDelta = optionPref.getFirewallPortAllocationDelta()
    data.m_firewallPortOverride = optionPref.getFirewallPortOverride()

    data.m_saveCameraInReplay = optionPref.saveCameraInReplays()
    data.m_useCameraInReplay = optionPref.useCameraInReplays()

    const val = REAL_TO_INT(optionPref.getGammaValue())
    // generate a value between 0.6 and 2.0.
    if (val < 50) {
      // darker gamma
      if (val <= 0) data.m_displayGamma = fround(0.6)
      else data.m_displayGamma = fround(1 - fround(fround(fround(0.4) * (50 - val)) / 50))
    } else if (val > 50) data.m_displayGamma = fround(1 + fround(fround(val - 50) / 50))

    const xres = ref(0)
    const yres = ref(0)
    optionPref.getResolution(xres, yres)

    data.m_xResolution = xres.value
    data.m_yResolution = yres.value
  }
}
