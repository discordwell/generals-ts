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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GlobalData.h. Take this line away when the file is translated.

import { AIDebugOptions, BodyDamageType, Coord2D, Coord3D, type FieldParse, INI, Money, RGBColor, SubsystemInterface, TimeOfDay, WeaponBonusSet, Weather, _TerrainLOD, blank, untranslated } from './all.ts'

export class GlobalData extends SubsystemInterface {
  m_mapName: string = ''
  m_moveHintName: string = ''
  m_useTrees: boolean = false
  m_useTreeSway: boolean = false
  m_useDrawModuleLOD: boolean = false
  m_useHeatEffects: boolean = false
  m_useFpsLimit: boolean = false
  m_dumpAssetUsage: boolean = false
  m_framesPerSecondLimit: number = 0
  m_chipSetType: number = 0
  m_windowed: boolean = false
  m_xResolution: number = 0
  m_yResolution: number = 0
  m_maxShellScreens: number = 0
  m_useCloudMap: boolean = false
  m_use3WayTerrainBlends: number = 0
  m_useLightMap: boolean = false
  m_bilinearTerrainTex: boolean = false
  m_trilinearTerrainTex: boolean = false
  m_multiPassTerrain: boolean = false
  m_adjustCliffTextures: boolean = false
  m_stretchTerrain: boolean = false
  m_useHalfHeightMap: boolean = false
  m_drawEntireTerrain: boolean = false
  m_terrainLOD: _TerrainLOD = 0 as _TerrainLOD
  m_enableDynamicLOD: boolean = false
  m_enableStaticLOD: boolean = false
  m_terrainLODTargetTimeMS: number = 0
  m_useAlternateMouse: boolean = false
  m_clientRetaliationModeEnabled: boolean = false
  m_doubleClickAttackMove: boolean = false
  m_rightMouseAlwaysScrolls: boolean = false
  m_useWaterPlane: boolean = false
  m_useCloudPlane: boolean = false
  m_useShadowVolumes: boolean = false
  m_useShadowDecals: boolean = false
  m_textureReductionFactor: number = 0
  m_enableBehindBuildingMarkers: boolean = false
  m_waterPositionX: number = 0
  m_waterPositionY: number = 0
  m_waterPositionZ: number = 0
  m_waterExtentX: number = 0
  m_waterExtentY: number = 0
  m_waterType: number = 0
  m_showSoftWaterEdge: boolean = false
  m_usingWaterTrackEditor: boolean = false
  m_isWorldBuilder: boolean = false
  m_featherWater: number = 0
  m_vertexWaterAvailableMaps: (string)[] = Array.from({ length: 4 }, () => '')
  m_vertexWaterHeightClampLow: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterHeightClampHi: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterAngle: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterXPosition: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterYPosition: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterZPosition: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterXGridCells: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterYGridCells: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterGridSize: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterAttenuationA: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterAttenuationB: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterAttenuationC: (number)[] = Array.from({ length: 4 }, () => 0)
  m_vertexWaterAttenuationRange: (number)[] = Array.from({ length: 4 }, () => 0)
  m_downwindAngle: number = 0
  m_skyBoxPositionZ: number = 0
  m_drawSkyBox: number = 0
  m_skyBoxScale: number = 0
  m_cameraPitch: number = 0
  m_cameraYaw: number = 0
  m_cameraHeight: number = 0
  m_maxCameraHeight: number = 0
  m_minCameraHeight: number = 0
  m_terrainHeightAtEdgeOfMap: number = 0
  m_unitDamagedThresh: number = 0
  m_unitReallyDamagedThresh: number = 0
  m_groundStiffness: number = 0
  m_structureStiffness: number = 0
  m_gravity: number = 0
  m_stealthFriendlyOpacity: number = 0
  m_defaultOcclusionDelay: number = 0
  m_preloadAssets: boolean = false
  m_preloadEverything: boolean = false
  m_preloadReport: boolean = false
  m_partitionCellSize: number = 0
  m_ammoPipWorldOffset: Coord3D = blank(() => new Coord3D())
  m_containerPipWorldOffset: Coord3D = blank(() => new Coord3D())
  m_ammoPipScreenOffset: Coord2D = blank(() => new Coord2D())
  m_containerPipScreenOffset: Coord2D = blank(() => new Coord2D())
  m_ammoPipScaleFactor: number = 0
  m_containerPipScaleFactor: number = 0
  m_historicDamageLimit: number = 0
  m_maxTerrainTracks: number = 0
  m_maxTankTrackEdges: number = 0
  m_maxTankTrackOpaqueEdges: number = 0
  m_maxTankTrackFadeDelay: number = 0
  m_levelGainAnimationName: string = ''
  m_levelGainAnimationDisplayTimeInSeconds: number = 0
  m_levelGainAnimationZRisePerSecond: number = 0
  m_getHealedAnimationName: string = ''
  m_getHealedAnimationDisplayTimeInSeconds: number = 0
  m_getHealedAnimationZRisePerSecond: number = 0
  m_timeOfDay: TimeOfDay = 0 as TimeOfDay
  m_weather: Weather = 0 as Weather
  m_makeTrackMarks: boolean = false
  m_hideGarrisonFlags: boolean = false
  m_forceModelsToFollowTimeOfDay: boolean = false
  m_forceModelsToFollowWeather: boolean = false
  m_terrainLighting: ((GlobalData_TerrainLighting)[])[] = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => blank(() => new GlobalData_TerrainLighting())))
  m_terrainObjectsLighting: ((GlobalData_TerrainLighting)[])[] = Array.from({ length: 5 }, () => Array.from({ length: 3 }, () => blank(() => new GlobalData_TerrainLighting())))
  m_terrainAmbient: (RGBColor)[] = Array.from({ length: 3 }, () => blank(() => new RGBColor()))
  m_terrainDiffuse: (RGBColor)[] = Array.from({ length: 3 }, () => blank(() => new RGBColor()))
  m_terrainLightPos: (Coord3D)[] = Array.from({ length: 3 }, () => blank(() => new Coord3D()))
  m_infantryLightScale: (number)[] = Array.from({ length: 5 }, () => 0)
  m_scriptOverrideInfantryLightScale: number = 0
  m_soloPlayerHealthBonusForDifficulty: ((number)[])[] = Array.from({ length: 2 }, () => Array.from({ length: 3 }, () => 0))
  m_maxVisibleTranslucentObjects: number = 0
  m_maxVisibleOccluderObjects: number = 0
  m_maxVisibleOccludeeObjects: number = 0
  m_maxVisibleNonOccluderOrOccludeeObjects: number = 0
  m_occludedLuminanceScale: number = 0
  m_numGlobalLights: number = 0
  m_maxRoadSegments: number = 0
  m_maxRoadVertex: number = 0
  m_maxRoadIndex: number = 0
  m_maxRoadTypes: number = 0
  m_audioOn: boolean = false
  m_musicOn: boolean = false
  m_soundsOn: boolean = false
  m_sounds3DOn: boolean = false
  m_speechOn: boolean = false
  m_videoOn: boolean = false
  m_disableCameraMovement: boolean = false
  m_useFX: boolean = false
  m_showClientPhysics: boolean = false
  m_showTerrainNormals: boolean = false
  m_noDraw: number = 0
  m_debugAI: AIDebugOptions = 0 as AIDebugOptions
  m_debugSupplyCenterPlacement: boolean = false
  m_debugAIObstacles: boolean = false
  m_showObjectHealth: boolean = false
  m_scriptDebug: boolean = false
  m_particleEdit: boolean = false
  m_displayDebug: boolean = false
  m_winCursors: boolean = false
  m_constantDebugUpdate: boolean = false
  m_showTeamDot: boolean = false
  m_forceBenchmark: boolean = false
  m_fixedSeed: number = 0
  m_particleScale: number = 0
  m_autoFireParticleSmallPrefix: string = ''
  m_autoFireParticleSmallSystem: string = ''
  m_autoFireParticleSmallMax: number = 0
  m_autoFireParticleMediumPrefix: string = ''
  m_autoFireParticleMediumSystem: string = ''
  m_autoFireParticleMediumMax: number = 0
  m_autoFireParticleLargePrefix: string = ''
  m_autoFireParticleLargeSystem: string = ''
  m_autoFireParticleLargeMax: number = 0
  m_autoSmokeParticleSmallPrefix: string = ''
  m_autoSmokeParticleSmallSystem: string = ''
  m_autoSmokeParticleSmallMax: number = 0
  m_autoSmokeParticleMediumPrefix: string = ''
  m_autoSmokeParticleMediumSystem: string = ''
  m_autoSmokeParticleMediumMax: number = 0
  m_autoSmokeParticleLargePrefix: string = ''
  m_autoSmokeParticleLargeSystem: string = ''
  m_autoSmokeParticleLargeMax: number = 0
  m_autoAflameParticlePrefix: string = ''
  m_autoAflameParticleSystem: string = ''
  m_autoAflameParticleMax: number = 0
  m_netMinPlayers: number = 0
  m_defaultIP: number = 0
  m_firewallBehavior: number = 0
  m_firewallSendDelay: boolean = false
  m_firewallPortOverride: number = 0
  m_firewallPortAllocationDelta: number = 0
  m_baseValuePerSupplyBox: number = 0
  m_BuildSpeed: number = 0
  m_MinDistFromEdgeOfMapForBuild: number = 0
  m_SupplyBuildBorder: number = 0
  m_allowedHeightVariationForBuilding: number = 0
  m_MinLowEnergyProductionSpeed: number = 0
  m_MaxLowEnergyProductionSpeed: number = 0
  m_LowEnergyPenaltyModifier: number = 0
  m_MultipleFactory: number = 0
  m_RefundPercent: number = 0
  m_commandCenterHealRange: number = 0
  m_commandCenterHealAmount: number = 0
  m_maxLineBuildObjects: number = 0
  m_maxTunnelCapacity: number = 0
  m_horizontalScrollSpeedFactor: number = 0
  m_verticalScrollSpeedFactor: number = 0
  m_scrollAmountCutoff: number = 0
  m_cameraAdjustSpeed: number = 0
  m_enforceMaxCameraHeight: boolean = false
  m_buildMapCache: boolean = false
  m_initialFile: string = ''
  m_pendingFile: string = ''
  m_maxParticleCount: number = 0
  m_maxFieldParticleCount: number = 0
  m_weaponBonusSet: WeaponBonusSet | null = null
  m_healthBonus: (number)[] = Array.from({ length: 4 }, () => 0)
  m_defaultStructureRubbleHeight: number = 0
  m_shellMapName: string = ''
  m_shellMapOn: boolean = false
  m_playIntro: boolean = false
  m_playSizzle: boolean = false
  m_afterIntro: boolean = false
  m_allowExitOutOfMovies: boolean = false
  m_loadScreenRender: boolean = false
  m_keyboardScrollFactor: number = 0
  m_keyboardDefaultScrollFactor: number = 0
  m_musicVolumeFactor: number = 0
  m_SFXVolumeFactor: number = 0
  m_voiceVolumeFactor: number = 0
  m_3DSoundPref: boolean = false
  m_animateWindows: boolean = false
  m_incrementalAGPBuf: boolean = false
  m_iniCRC: number = 0
  m_exeCRC: number = 0
  m_movementPenaltyDamageState: BodyDamageType = 0 as BodyDamageType
  m_groupSelectMinSelectSize: number = 0
  m_groupSelectVolumeBase: number = 0
  m_groupSelectVolumeIncrement: number = 0
  m_maxUnitSelectSounds: number = 0
  m_selectionFlashSaturationFactor: number = 0
  m_selectionFlashHouseColor: boolean = false
  m_cameraAudibleRadius: number = 0
  m_groupMoveClickToGatherFactor: number = 0
  m_antiAliasBoxValue: number = 0
  m_languageFilterPref: boolean = false
  m_loadScreenDemo: boolean = false
  m_disableRender: boolean = false
  m_saveCameraInReplay: boolean = false
  m_useCameraInReplay: boolean = false
  m_shakeSubtleIntensity: number = 0
  m_shakeNormalIntensity: number = 0
  m_shakeStrongIntensity: number = 0
  m_shakeSevereIntensity: number = 0
  m_shakeCineExtremeIntensity: number = 0
  m_shakeCineInsaneIntensity: number = 0
  m_maxShakeIntensity: number = 0
  m_maxShakeRange: number = 0
  m_sellPercentage: number = 0
  m_baseRegenHealthPercentPerSecond: number = 0
  m_baseRegenDelay: number = 0
  m_hotKeyTextColor: number = 0
  m_specialPowerViewObjectName: string = ''
  m_standardPublicBones: (string)[] = []
  m_standardMinefieldDensity: number = 0
  m_standardMinefieldDistance: number = 0
  m_showMetrics: boolean = false
  m_defaultStartingCash: Money = blank(() => new Money())
  m_debugShowGraphicalFramerate: boolean = false
  m_powerBarBase: number = 0
  m_powerBarIntervals: number = 0
  m_powerBarYellowRange: number = 0
  m_displayGamma: number = 0
  m_unlookPersistDuration: number = 0
  m_shouldUpdateTGAToDDS: boolean = false
  m_doubleClickTimeMS: number = 0
  m_shroudColor: RGBColor = blank(() => new RGBColor())
  m_clearAlpha: number = 0
  m_fogAlpha: number = 0
  m_shroudAlpha: number = 0
  m_networkFPSHistoryLength: number = 0
  m_networkLatencyHistoryLength: number = 0
  m_networkCushionHistoryLength: number = 0
  m_networkRunAheadMetricsTime: number = 0
  m_networkKeepAliveDelay: number = 0
  m_networkRunAheadSlack: number = 0
  m_networkDisconnectTime: number = 0
  m_networkPlayerTimeoutTime: number = 0
  m_networkDisconnectScreenNotifyTime: number = 0
  m_keyboardCameraRotateSpeed: number = 0
  m_playStats: number = 0
  m_TiVOFastMode: boolean = false
  m_isBreakableMovie: boolean = false
  m_breakTheMovie: boolean = false
  m_modDir: string = ''
  m_modBIG: string = ''
  static s_GlobalDataFieldParseTable: (FieldParse)[] = Array.from({ length: 0 }, () => null as unknown as FieldParse)
  m_userDataDir: string = ''
  static m_theOriginal: GlobalData | null = null
  m_next: GlobalData | null = null
  /** The C++ has others: (const GlobalData &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GlobalData::~GlobalData') }
  override init(): void { return untranslated('GlobalData::init') }
  override reset(): void { return untranslated('GlobalData::reset') }
  override update(): void { return untranslated('GlobalData::update') }
  setTimeOfDay(tod: TimeOfDay): boolean { return untranslated('GlobalData::setTimeOfDay') }
  static parseGameDataDefinition(ini: INI | null): void { return untranslated('GlobalData::parseGameDataDefinition') }
  getPath_UserData(): string { return untranslated('GlobalData::getPath_UserData') }
  newOverride(): GlobalData | null { return untranslated('GlobalData::newOverride') }
  set(that: GlobalData): GlobalData { return untranslated('GlobalData::operator=') }
}

export class GlobalData_TerrainLighting {
  ambient: RGBColor = blank(() => new RGBColor())
  diffuse: RGBColor = blank(() => new RGBColor())
  lightPos: Coord3D = blank(() => new Coord3D())
}
