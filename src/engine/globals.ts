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

import type { AI, ActionManager, ArchiveFileSystem, BuildAssistant, CDManagerInterface, CampaignManager, CaveSystem, ChallengeGenerals, CommandList, ControlBar, CrateSystem, CreditsManager, DisconnectMenu, Display, DisplayStringManager, DrawGroupInfo, DynamicMemoryAllocator, EstablishConnectionsMenu, Eva, FontLibrary, FunctionLexicon, GameClient, GameEngine, GameLODManager, GameLogic, GameStateMap, GameWindowManager, GameWindowTransitionsHandler, GhostObjectManager, GlobalData, GlobalLanguage, HeaderTemplateManager, HotKeyManager, IMEManagerInterface, InGameUI, Keyboard, LocalFileSystem, LocomotorStore, LookAtTranslator, MapCache, MessageStream, MetaMap, ModuleFactory, Mouse, MultiplayerSettings, PartitionManager, PlayerList, PlayerTemplateStore, ProjectedShadowManager, Radar, RankInfoStore, RayEffectSystem, RecorderClass, ScriptActionsInterface, ScriptConditionsInterface, ScriptEngine, SelectionTranslator, Shell, SidesList, SmudgeManager, SnowManager, StatsCollector, SubsystemInterfaceList, TeamFactory, TerrainLogic, TerrainRoadCollection, TerrainTypeCollection, TerrainVisual, Version, VictoryConditionsInterface, VideoPlayerInterface, View } from './all.ts'
import type { GameTextInterface } from './gametext.ts'
import type { AudioEventRTS, DynamicAudioEventRTS } from './ini.ts'
import type { NameKeyGenerator } from './namekeygenerator.ts'
import type { Ref } from './ref.ts'
import type { Snapshot } from './snapshot.ts'
import type { UpgradeTemplate } from './xfer.ts'

type Find = (name: string) => unknown
interface OpenFile {
  size(): number
  read(buffer: Uint8Array, bytes: number): number
  readEntireAndClose(): Uint8Array
  close(): void
}

/** Where a class is not translated yet, its variable has the functions that others call, as its type. */
export const G = {
  TheFileSystem: null as {
    openFile(filename: string, access: number): OpenFile | null
    /** Adds the names in the order of the C++'s FilenameList: without regard to upper and lower case, and each once. */
    getFileListInDirectory(directory: string, searchName: string, filenameList: string[], searchSubdirectories: boolean): void
  } | null,
  TheGameText: null as GameTextInterface | null,
  TheMappedImageCollection: null as { findImageByName: Find } | null,
  TheAnim2DCollection: null as { findTemplate: Find } | null,
  TheAudio: null as { getInfoForAudioEvent(eventToFindAndFill: AudioEventRTS): void } | null,
  TheThingFactory: null as { findTemplate: Find } | null,
  TheArmorStore: null as { findArmorTemplate: Find } | null,
  TheWeaponStore: null as { findWeaponTemplate: Find } | null,
  TheFXListStore: null as { findFXList: Find } | null,
  TheParticleSystemManager: null as { findTemplate: Find } | null,
  TheDamageFXStore: null as { findDamageFX: Find } | null,
  TheObjectCreationListStore: null as { findObjectCreationList: Find } | null,
  TheUpgradeCenter: null as { firstUpgradeTemplate(): UpgradeTemplate | null, findUpgrade(name: string): UpgradeTemplate | null } | null,
  TheSpecialPowerStore: null as { findSpecialPowerTemplate: Find } | null,
  TheScienceStore: null as {
    friend_lookupScience(scienceName: string): number
    getInternalNameForScience(science: number): string
    getScienceFromInternalName(name: string): number
  } | null,
  DynamicAudioEventRTS: null as (new () => DynamicAudioEventRTS) | null,
  DamageTypeFlags: { s_bitNameList: [] as readonly (string | null)[] },
  TheDeathNames: [] as readonly (string | null)[],
  TheVeterancyNames: [] as readonly (string | null)[],
  TheGameState: null as {
    realMapPathToPortableMapPath(path: string): string
    portableMapPathToRealMapPath(path: string): string
    addPostProcessSnapshot(snapshot: Snapshot): void
  } | null,
  KindOfMaskType: null as { getNameFromSingleBit(i: number): string | null, getSingleBitFromName(token: string): number } | null,
  TheNameKeyGenerator: null as NameKeyGenerator | null,
  TheLanguageFilter: null as { filterLine(line: Ref<string>): void } | null,
  TheDynamicMemoryAllocator: null as DynamicMemoryAllocator | null,
  TheSubsystemList: null as SubsystemInterfaceList | null,
  TheWritableGlobalData: null as GlobalData | null,
  TheActionManager: null as ActionManager | null,
  TheArchiveFileSystem: null as ArchiveFileSystem | null,
  TheBuildAssistant: null as BuildAssistant | null,
  TheCDManager: null as CDManagerInterface | null,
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
  TheShell: null as Shell | null,
  TheSmudgeManager: null as SmudgeManager | null,
  TheSnowManager: null as SnowManager | null,
  TheTerrainVisual: null as TerrainVisual | null,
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
}
