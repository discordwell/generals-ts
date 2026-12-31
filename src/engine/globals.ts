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

// Translated to TypeScript and changed: the global variables of the engine, which the C++ declares in the headers of their classes.

import type { AI, ActionManager, Anim2DCollection, ArchiveFileSystem, ArmorStore, AudioManager, BuildAssistant, CampaignManager, CaveSystem, ChallengeGenerals, CommandList, ControlBar, CrateSystem, CreditsManager, DamageFXStore, DisconnectMenu, Display, DisplayStringManager, DrawGroupInfo, DynamicAudioEventRTS, EstablishConnectionsMenu, Eva, FXListStore, FileSystem, FontLibrary, FunctionLexicon, GameClient, GameEngine, GameInfo, GameLODManager, GameLogic, GameState, GameStateMap, GameWindowManager, GameWindowTransitionsHandler, GhostObjectManager, GlobalData, GlobalLanguage, HeaderTemplateManager, HotKeyManager, IMEManagerInterface, ImageCollection, InGameUI, Keyboard, LanguageFilter, LocalFileSystem, LocomotorStore, LookAtTranslator, MapCache, MessageStream, MetaMap, ModuleFactory, Mouse, MultiplayerSettings, NetworkInterface, ObjectCreationListStore, ParticleSystemManager, PartitionManager, PlayerList, PlayerTemplateStore, ProjectedShadowManager, Radar, RankInfoStore, RayEffectSystem, RecorderClass, ScienceStore, ScriptActionsInterface, ScriptConditionsInterface, ScriptEngine, SelectionTranslator, Shell, SidesList, SkirmishGameInfo, SmudgeManager, SnowManager, SpecialPowerStore, StatsCollector, SubsystemInterfaceList, TeamFactory, TerrainLogic, TerrainRoadCollection, TerrainTypeCollection, TerrainVisual, ThingFactory, UpgradeCenter, Version, VictoryConditionsInterface, VideoPlayerInterface, View, WaterTransparencySetting, WeaponStore, WeatherSetting, WebBrowser } from './all.ts'
import type { Coord3D, DrawableID, GameSpyInfoInterface, GameSpyPSMessageQueueInterface, W3DTerrainLogic, W3DTreeDrawModuleData, WorldHeightMap } from './all.ts'
import { DamageTypeFlags_s_bitNameList, TheDeathNames, TheVeterancyNames } from './enums.ts'
import type { GameTextInterface } from './gametext.ts'
import type { NameKeyGenerator } from './namekeygenerator.ts'
import type { TerrainTracksRenderObjClassSystem, W3DShadowManager } from './w3ddisplay.ts'

/** The variables that begin without The stand for what a file cannot import without a circle. */
export const G = {
  TheFileSystem: null as FileSystem | null,
  TheGameText: null as GameTextInterface | null,
  TheMappedImageCollection: null as ImageCollection | null,
  TheAnim2DCollection: null as Anim2DCollection | null,
  TheAudio: null as AudioManager | null,
  TheThingFactory: null as ThingFactory | null,
  TheArmorStore: null as ArmorStore | null,
  TheWeaponStore: null as WeaponStore | null,
  TheFXListStore: null as FXListStore | null,
  TheParticleSystemManager: null as ParticleSystemManager | null,
  TheDamageFXStore: null as DamageFXStore | null,
  TheObjectCreationListStore: null as ObjectCreationListStore | null,
  TheUpgradeCenter: null as UpgradeCenter | null,
  TheSpecialPowerStore: null as SpecialPowerStore | null,
  TheScienceStore: null as ScienceStore | null,
  DynamicAudioEventRTS: null as (new () => DynamicAudioEventRTS) | null,
  DamageTypeFlags: { s_bitNameList: DamageTypeFlags_s_bitNameList as readonly (string | null)[] },
  TheDeathNames: TheDeathNames as readonly (string | null)[],
  TheVeterancyNames: TheVeterancyNames as readonly (string | null)[],
  TheGameState: null as GameState | null,
  KindOfMaskType: null as { getNameFromSingleBit(i: number): string | null, getSingleBitFromName(token: string): number } | null,
  TheNameKeyGenerator: null as NameKeyGenerator | null,
  TheLanguageFilter: null as LanguageFilter | null,
  TheSubsystemList: null as SubsystemInterfaceList | null,
  TheWritableGlobalData: null as GlobalData | null,
  TheActionManager: null as ActionManager | null,
  TheArchiveFileSystem: null as ArchiveFileSystem | null,
  TheBuildAssistant: null as BuildAssistant | null,
  TheFontLibrary: null as FontLibrary | null,
  TheFunctionLexicon: null as FunctionLexicon | null,
  TheGameEngine: null as GameEngine | null,
  TheGameLODManager: null as GameLODManager | null,
  TheMessageStream: null as MessageStream | null,
  TheCommandList: null as CommandList | null,
  TheGameStateMap: null as GameStateMap | null,
  TheLocalFileSystem: null as LocalFileSystem | null,
  TheTerrainRoads: null as TerrainRoadCollection | null,
  TheModuleFactory: null as ModuleFactory | null,
  TheMultiplayerSettings: null as MultiplayerSettings | null,
  TheTeamFactory: null as TeamFactory | null,
  ThePlayerList: null as PlayerList | null,
  ThePlayerTemplateStore: null as PlayerTemplateStore | null,
  TheTacticalView: null as View | null,
  TheDisplay: null as Display | null,
  TheRadar: null as Radar | null,
  TheRecorder: null as RecorderClass | null,
  TheStatsCollector: null as StatsCollector | null,
  TheTerrainTypes: null as TerrainTypeCollection | null,
  TheVersion: null as Version | null,
  TheCampaignManager: null as CampaignManager | null,
  TheChallengeGenerals: null as ChallengeGenerals | null,
  TheMouse: null as Mouse | null,
  TheInGameUI: null as InGameUI | null,
  TheControlBar: null as ControlBar | null,
  TheCredits: null as CreditsManager | null,
  TheDisconnectMenu: null as DisconnectMenu | null,
  TheDisplayStringManager: null as DisplayStringManager | null,
  TheDrawGroupInfo: null as DrawGroupInfo | null,
  TheEstablishConnectionsMenu: null as EstablishConnectionsMenu | null,
  TheEva: null as Eva | null,
  TheWindowManager: null as GameWindowManager | null,
  TheGameClient: null as GameClient | null,
  TheTransitionHandler: null as GameWindowTransitionsHandler | null,
  TheGlobalLanguageData: null as GlobalLanguage | null,
  TheHeaderTemplateManager: null as HeaderTemplateManager | null,
  TheHotKeyManager: null as HotKeyManager | null,
  TheIMEManager: null as IMEManagerInterface | null,
  TheKeyboard: null as Keyboard | null,
  TheLookAtTranslator: null as LookAtTranslator | null,
  TheMapCache: null as MapCache | null,
  TheMetaMap: null as MetaMap | null,
  TheRayEffects: null as RayEffectSystem | null,
  TheSelectionTranslator: null as SelectionTranslator | null,
  TheProjectedShadowManager: null as ProjectedShadowManager | null,
  TheW3DShadowManager: null as W3DShadowManager | null,
  TheTerrainTracksRenderObjClassSystem: null as TerrainTracksRenderObjClassSystem | null,
  TheShell: null as Shell | null,
  TheSmudgeManager: null as SmudgeManager | null,
  TheSnowManager: null as SnowManager | null,
  TheTerrainVisual: null as TerrainVisual | null,
  /** BaseHeightMapRenderObjClass, which belongs to the drawing. The simulation asks it for the ground. */
  TheTerrainRenderObject: null as {
    oversizeTerrain(tilesToOversize: number): void
    loadRoadsAndBridges(pTerrainLogic: W3DTerrainLogic, saveGame: boolean): void
    getMap(): WorldHeightMap | null
    isClearLineOfSight(pos: Coord3D, posOther: Coord3D): boolean
    getHeightMapHeight(x: number, y: number, normal: Coord3D | null): number
    isCliffCell(x: number, y: number): boolean
    /** The draw modules of trees and props hand them over. Without a screen the C++ has no buffer for them and forgets them. */
    addTree(id: DrawableID, location: Coord3D, scale: number, angle: number, randomScaleAmount: number, data: W3DTreeDrawModuleData): void
    addProp(id: number, location: Coord3D, angle: number, scale: number, modelName: string): void
  } | null,
  TheVideoPlayer: null as VideoPlayerInterface | null,
  TheAI: null as AI | null,
  TheTerrainLogic: null as TerrainLogic | null,
  TheGameLogic: null as GameLogic | null,
  TheCaveSystem: null as CaveSystem | null,
  TheCrateSystem: null as CrateSystem | null,
  TheGhostObjectManager: null as GhostObjectManager | null,
  TheLocomotorStore: null as LocomotorStore | null,
  ThePartitionManager: null as PartitionManager | null,
  TheRankInfoStore: null as RankInfoStore | null,
  TheScriptActions: null as ScriptActionsInterface | null,
  TheScriptConditions: null as ScriptConditionsInterface | null,
  TheScriptEngine: null as ScriptEngine | null,
  TheSidesList: null as SidesList | null,
  TheVictoryConditions: null as VictoryConditionsInterface | null,
  TheGameInfo: null as GameInfo | null,
  TheSkirmishGameInfo: null as SkirmishGameInfo | null,
  TheChallengeGameInfo: null as SkirmishGameInfo | null,
  TheNetwork: null as NetworkInterface | null,
  TheLAN: null as { GetMyGame(): GameInfo | null } | null,
  TheGameSpyGame: null as GameInfo | null,
  TheGameSpyInfo: null as GameSpyInfoInterface | null,
  TheGameSpyPSMessageQueue: null as GameSpyPSMessageQueueInterface | null,
  /** The C++'s OVERRIDE<T>: here the first of the chain, and whoever reads it asks for getFinalOverride(). */
  TheWaterTransparency: null as WaterTransparencySetting | null,
  TheWeatherSetting: null as WeatherSetting | null,
  /** Nobody ever makes it: the line that would is a comment in GameEngine::init. */
  TheWebBrowser: null as WebBrowser | null,
}
