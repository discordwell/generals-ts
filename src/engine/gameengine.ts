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

// Translated to TypeScript and changed: GameEngine.h, GameEngine.cpp.
//
// Left out: what belongs to Windows (timeBeginPeriod, the module of COM, TheSystemIsUnicode), TheCDManager, and TheGameResultsQueue, which reports finished games to GameSpy.

import { AI, ActionManager, type ArchiveFileSystem, ArmorStore, AudioAffect, type AudioManager, BuildAssistant, CaveSystem, Clock, CommandList, CrateSystem, CreateGameTextInterface, DAMAGE_TYPE_FLAGS_ALL, DEFAULT_MAX_FPS, DamageFXStore, Drawable, FXListStore, FramePacer, FileInfo, FileSystem, File_access, type FunctionLexicon, G, GAME_SINGLE_PLAYER, type GameClient, GameDifficulty, GameLODManager, type GameLogic, GameMessage_Type, GameState, GameStateMap, GetRegistryLanguage, GlobalData, GlobalLanguage, HideControlBar, INI, INIException, INILoadType, InitRandom, type LocalFileSystem, LocomotorStore, MapCache, MessageStream, MetaMap, type ModuleFactory, MultiplayerSettings, NameKeyGenerator, ObjectCreationListStore, type ParticleSystemManager, PlayerList, PlayerTemplateStore, RTS, type Radar, RankInfoStore, RecorderModeType, ScienceStore, SidesList, SpecialPowerStore, SubsystemInterface, SubsystemInterfaceList, TeamFactory, TerrainRoadCollection, TerrainTypeCollection, type ThingFactory, UpgradeCenter, WIN_STATUS_IMAGE, WeaponStore, WeatherSetting, type Xfer, XferCRC, asciiBytes, compareNoCase, createRecorder, createVictoryConditions, endsWithNoCase, initDamageTypeFlags, initDisabledMasks, initKindOfMasks, parseCommandLine, toLower, untranslated } from './all.ts'

const fround = Math.fround

type Globals = typeof G
type Subsystems = { [K in keyof Globals as Globals[K] extends SubsystemInterface | null ? K : never]: Globals[K] }

/** The C++ hands over the variable and its name. Here the name is enough. */
function initSubsystem<K extends keyof Subsystems>(name: K, sys: Subsystems[K], pXfer: Xfer | null, path1: string | null = null, path2: string | null = null, dirpath: string | null = null): void {
  ;(G as Subsystems)[name] = sys
  G.TheSubsystemList!.initSubsystem(sys, path1, path2, dirpath, pXfer, name)
}

/** The reference resets GameLogic first, so that all objects are gone before the teams, players and other things that they point to. */
function resetSubsystems(): void {
  G.TheGameLogic!.reset()
  G.TheSubsystemList!.resetAll()
}

/** The implementation of the game engine */
export abstract class GameEngine extends SubsystemInterface {
  /** Maximum frames per second allowed */
  m_maxFPS: number = 0
  /** true when we need to quit the game */
  m_quitting: boolean = false
  /** app has OS focus. */
  m_isActive: boolean = false

  /** The reference resets everything before it deletes anything, since the subsystems need each other. It also deletes the settings of a skirmish and of a challenge. */
  override destroy(): void {
    G.TheMapCache = null

    GameEngine.prototype.reset.call(this)

    G.TheSubsystemList!.shutdownAll()
    G.TheSubsystemList!.destroy()
    G.TheSubsystemList = null

    G.TheSkirmishGameInfo?.destroy()
    G.TheSkirmishGameInfo = null

    G.TheChallengeGameInfo?.destroy()
    G.TheChallengeGameInfo = null

    G.TheNetwork?.destroy()
    G.TheNetwork = null

    G.TheCommandList?.destroy()
    G.TheCommandList = null

    G.TheNameKeyGenerator?.destroy()
    G.TheNameKeyGenerator = null

    G.TheFileSystem?.destroy()
    G.TheFileSystem = null

    G.TheGameLODManager?.destroy()
    G.TheGameLODManager = null

    Drawable.killStaticImages()

    super.destroy()
  }

  getFramesPerSecondLimit(): number {
    return this.m_maxFPS
  }

  setFramesPerSecondLimit(fps: number): void {
    this.m_maxFPS = fps
  }

  override init(): void {}

  /**
   * Init engine by creating client and logic.
   *
   * The C++ catches what is thrown in here, shows it and ends the game. Here it goes to the caller. There is one difference: after an ErrorCode other than
   * ERROR_INVALID_D3D the C++ goes on with what it has.
   */
  init_int_char(argc: number, argv: string[]): void {
    // Empty when the C++ begins, and an engine may have run here before.
    DAMAGE_TYPE_FLAGS_ALL.clear()

    G.TheFramePacer = new FramePacer()

    // create an INI object to use for loading stuff
    const ini = new INI()

    this.m_maxFPS = DEFAULT_MAX_FPS

    G.TheSubsystemList = new SubsystemInterfaceList()

    G.TheSubsystemList.addSubsystem(this)

    // initialize the random number system
    InitRandom(Math.floor(Clock.now().getTime() / 1000))

    // Create the low-level file system interface
    G.TheFileSystem = this.createFileSystem()

    // Some editions came with a second INIZH.big in Data\INI, and the C++ deletes that file here. The port deletes nothing: whoever opens the archives leaves it out.

    // not part of the subsystem list, because it should normally never be reset!
    G.TheNameKeyGenerator = new NameKeyGenerator()
    G.TheNameKeyGenerator.init()

    // not part of the subsystem list, because it should normally never be reset!
    G.TheCommandList = new CommandList()
    G.TheCommandList.init()

    const xferCRC = new XferCRC()
    xferCRC.open('lightCRC')

    initSubsystem('TheLocalFileSystem', this.createLocalFileSystem(), null)
    initSubsystem('TheArchiveFileSystem', this.createArchiveFileSystem(), null) // this MUST come after TheLocalFileSystem creation

    initSubsystem('TheWritableGlobalData', new GlobalData(), xferCRC, 'Data\\INI\\Default\\GameData.ini', 'Data\\INI\\GameData.ini')

    // special-case: parse command-line parameters after loading global data
    parseCommandLine(argc, argv)

    // doesn't require resets so just create a single instance here.
    G.TheGameLODManager = new GameLODManager()
    G.TheGameLODManager.init()

    // after parsing the command line, we may want to perform dds stuff. Do that here.
    if (G.TheWritableGlobalData!.m_shouldUpdateTGAToDDS) {
      // update any out of date targas here.
      updateTGAtoDDS()
    }

    // read the water settings from INI (must do prior to initing GameClient, apparently)
    ini.load('Data\\INI\\Default\\Water.ini', INILoadType.INI_LOAD_OVERWRITE, xferCRC)
    ini.load('Data\\INI\\Water.ini', INILoadType.INI_LOAD_OVERWRITE, xferCRC)
    if (RTS.GENERALS) G.TheWeatherSetting = new WeatherSetting() // It knows no weather: it never snows.
    else {
      ini.load('Data\\INI\\Default\\Weather.ini', INILoadType.INI_LOAD_OVERWRITE, xferCRC)
      ini.load('Data\\INI\\Weather.ini', INILoadType.INI_LOAD_OVERWRITE, xferCRC)
    }

    initSubsystem('TheGameText', CreateGameTextInterface(), null)

    initSubsystem('TheScienceStore', new ScienceStore(), xferCRC, 'Data\\INI\\Default\\Science.ini', 'Data\\INI\\Science.ini')
    initSubsystem('TheMultiplayerSettings', new MultiplayerSettings(), xferCRC, 'Data\\INI\\Default\\Multiplayer.ini', 'Data\\INI\\Multiplayer.ini')
    initSubsystem('TheTerrainTypes', new TerrainTypeCollection(), xferCRC, 'Data\\INI\\Default\\Terrain.ini', 'Data\\INI\\Terrain.ini')
    initSubsystem('TheTerrainRoads', new TerrainRoadCollection(), xferCRC, 'Data\\INI\\Default\\Roads.ini', 'Data\\INI\\Roads.ini')
    initSubsystem('TheGlobalLanguageData', new GlobalLanguage(), null) // must be before the game text
    initSubsystem('TheAudio', this.createAudioManager(), null)
    // A run without a screen plays no music, and its files may be missing: as in the reference.
    if (!G.TheWritableGlobalData!.m_headless && !G.TheAudio!.isMusicAlreadyLoaded()) this.setQuitting(true)
    if (!RTS.GENERALS) G.TheNameKeyGenerator.syncNameKeyID()

    initSubsystem('TheFunctionLexicon', this.createFunctionLexicon(), null)
    initSubsystem('TheModuleFactory', this.createModuleFactory(), null)
    initSubsystem('TheMessageStream', this.createMessageStream(), null)
    initSubsystem('TheSidesList', new SidesList(), null)
    initSubsystem('TheCaveSystem', new CaveSystem(), null)
    initSubsystem('TheRankInfoStore', new RankInfoStore(), xferCRC, null, 'Data\\INI\\Rank.ini')
    initSubsystem('ThePlayerTemplateStore', new PlayerTemplateStore(), xferCRC, 'Data\\INI\\Default\\PlayerTemplate.ini', 'Data\\INI\\PlayerTemplate.ini')
    initSubsystem('TheParticleSystemManager', this.createParticleSystemManager(), null)

    initSubsystem('TheFXListStore', new FXListStore(), xferCRC, 'Data\\INI\\Default\\FXList.ini', 'Data\\INI\\FXList.ini')
    initSubsystem('TheWeaponStore', new WeaponStore(), xferCRC, null, 'Data\\INI\\Weapon.ini')
    initSubsystem('TheObjectCreationListStore', new ObjectCreationListStore(), xferCRC, 'Data\\INI\\Default\\ObjectCreationList.ini', 'Data\\INI\\ObjectCreationList.ini')
    initSubsystem('TheLocomotorStore', new LocomotorStore(), xferCRC, null, 'Data\\INI\\Locomotor.ini')
    initSubsystem('TheSpecialPowerStore', new SpecialPowerStore(), xferCRC, 'Data\\INI\\Default\\SpecialPower.ini', 'Data\\INI\\SpecialPower.ini')
    initSubsystem('TheDamageFXStore', new DamageFXStore(), xferCRC, null, 'Data\\INI\\DamageFX.ini')
    initSubsystem('TheArmorStore', new ArmorStore(), xferCRC, null, 'Data\\INI\\Armor.ini')
    initSubsystem('TheBuildAssistant', new BuildAssistant(), null)

    initSubsystem('TheThingFactory', this.createThingFactory(), xferCRC, 'Data\\INI\\Default\\Object.ini', null, 'Data\\INI\\Object')

    initSubsystem('TheUpgradeCenter', new UpgradeCenter(), xferCRC, 'Data\\INI\\Default\\Upgrade.ini', 'Data\\INI\\Upgrade.ini')
    initSubsystem('TheGameClient', this.createGameClient(), null)

    initSubsystem('TheAI', new AI(), xferCRC, 'Data\\INI\\Default\\AIData.ini', 'Data\\INI\\AIData.ini')
    initSubsystem('TheGameLogic', this.createGameLogic(), null)
    initSubsystem('TheTeamFactory', new TeamFactory(), null)
    initSubsystem('TheCrateSystem', new CrateSystem(), xferCRC, 'Data\\INI\\Default\\Crate.ini', 'Data\\INI\\Crate.ini')
    initSubsystem('ThePlayerList', new PlayerList(), null)
    initSubsystem('TheRecorder', createRecorder(), null)
    initSubsystem('TheRadar', this.createRadar(), null)
    initSubsystem('TheVictoryConditions', createVictoryConditions(), null)

    const fname = `Data\\${GetRegistryLanguage()}\\CommandMap.ini`
    initSubsystem('TheMetaMap', new MetaMap(), null, fname, 'Data\\INI\\CommandMap.ini')

    initSubsystem('TheActionManager', new ActionManager(), null)
    initSubsystem('TheGameStateMap', new GameStateMap(), null)
    initSubsystem('TheGameState', new GameState(), null)

    xferCRC.close()
    const TheWritableGlobalData = G.TheWritableGlobalData!
    TheWritableGlobalData.m_iniCRC = xferCRC.getCRC()

    G.TheSubsystemList.postProcessLoadAll()

    this.setFramesPerSecondLimit(TheWritableGlobalData.m_framesPerSecondLimit)

    const TheAudio = G.TheAudio!
    TheAudio.setOn(TheWritableGlobalData.m_audioOn && TheWritableGlobalData.m_musicOn, AudioAffect.AudioAffect_Music)
    TheAudio.setOn(TheWritableGlobalData.m_audioOn && TheWritableGlobalData.m_soundsOn, AudioAffect.AudioAffect_Sound)
    TheAudio.setOn(TheWritableGlobalData.m_audioOn && TheWritableGlobalData.m_sounds3DOn, AudioAffect.AudioAffect_Sound3D)
    TheAudio.setOn(TheWritableGlobalData.m_audioOn && TheWritableGlobalData.m_speechOn, AudioAffect.AudioAffect_Speech)

    // We're not in a network game yet, so set the network singleton to NULL.
    G.TheNetwork = null

    // for fingerprinting, we need to ensure the presence of these files
    let dirName = G.TheArchiveFileSystem!.getArchiveFilenameForFile(RTS.GENERALS ? 'generalsb.sec' : 'generalsbzh.sec')
    if (compareNoCase(dirName, RTS.GENERALS ? 'gensec.big' : 'genseczh.big') !== 0) this.m_quitting = true

    dirName = G.TheArchiveFileSystem!.getArchiveFilenameForFile(RTS.GENERALS ? 'generalsa.sec' : 'generalsazh.sec')
    const noPath = dirName.lastIndexOf('\\')
    if (noPath !== -1) dirName = dirName.slice(noPath + 1)
    if (compareNoCase(dirName, RTS.GENERALS ? 'music.big' : 'musiczh.big') !== 0) this.m_quitting = true

    // initialize the MapCache
    G.TheMapCache = new MapCache()
    G.TheMapCache.updateCache()

    if (TheWritableGlobalData.m_buildMapCache) {
      // just quit, since the map cache has already updated
      this.m_quitting = true
    }

    // This allows us to run a map/reply from the command line
    if (TheWritableGlobalData.m_initialFile !== '') {
      const fname = toLower(TheWritableGlobalData.m_initialFile)

      if (endsWithNoCase(fname, '.map')) {
        TheWritableGlobalData.m_shellMapOn = false
        TheWritableGlobalData.m_playIntro = false
        TheWritableGlobalData.m_pendingFile = TheWritableGlobalData.m_initialFile

        // send a message to the logic for a new game
        const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
        msg.appendIntegerArgument(GAME_SINGLE_PLAYER)
        msg.appendIntegerArgument(GameDifficulty.DIFFICULTY_NORMAL)
        msg.appendIntegerArgument(0)
        InitRandom(0)
      } else if (endsWithNoCase(fname, '.rep')) {
        G.TheRecorder!.playbackFile(fname)
      }
    }

    // findMap takes the name in lower case, as the C++ does here.
    if (G.TheMapCache && TheWritableGlobalData.m_shellMapOn) {
      if (G.TheMapCache.findMap(TheWritableGlobalData.m_shellMapName) === null) TheWritableGlobalData.m_shellMapOn = false
    }

    if (!TheWritableGlobalData.m_playIntro) TheWritableGlobalData.m_afterIntro = true

    initKindOfMasks()
    initDisabledMasks()
    initDamageTypeFlags()

    resetSubsystems()
    HideControlBar()
  }

  /** Reset all necessary parts of the game engine to be ready to accept new game data */
  override reset(): void {
    const background = G.TheWindowManager!.winCreateLayout('Menus/BlankWindow.wnd')!
    background.hide(false)
    background.bringForward()
    background.getFirstWindow()!.winClearStatus(WIN_STATUS_IMAGE)
    let deleteNetwork = false
    if (G.TheGameLogic!.isInMultiplayerGame()) deleteNetwork = true

    resetSubsystems()

    if (deleteNetwork) {
      G.TheNetwork?.destroy()
      G.TheNetwork = null
    }
    background.destroyWindows()
    background.destroy()
  }

  /** What update() does in place of everything else, until it answers false. */
  private m_wait: (() => boolean) | null = null

  /**
   * For the loops of the C++ in which nothing goes on until a film is over: a page's messages come between two updates only, so such a loop goes round once in each. What stands behind it in the C++
   * belongs into the last round.
   */
  waitWhile(round: () => boolean): void {
    this.m_wait = round
  }

  isWaiting(): boolean { return this.m_wait !== null }

  /** Update the game engine by updating the GameClient and GameLogic singletons. */
  override update(): void {
    const wait = this.m_wait
    if (wait) {
      if (!wait() && this.m_wait === wait) this.m_wait = null
      return
    }

    const frames = G.TheFramePacer!.takeLogicFrames()
    if (frames === 0) {
      G.TheGameClient!.updateBetween()
      return
    }

    G.TheRadar!.UPDATE()

    G.TheAudio!.UPDATE()
    G.TheGameClient!.UPDATE()
    G.TheMessageStream!.propagateMessages()

    if (G.TheNetwork !== null) G.TheNetwork.UPDATE()

    // A frame in which a film begins is the last one until the film is over: the next would load the map behind it.
    for (let i = 0; i < frames && !this.m_quitting && !this.m_wait; i++) {
      if (i > 0) {
        // Whoever draws all frames does it with each picture. The logic asks for the height of the water, so its waves must not depend on how fast pictures are.
        G.TheParticleSystemManager!.update()
        G.TheTerrainVisual!.UPDATE()
      }
      if ((G.TheNetwork === null && !G.TheGameLogic!.isGamePaused()) || (G.TheNetwork && G.TheNetwork.isFrameDataReady())) G.TheGameLogic!.UPDATE()
    }
  }

  /**
   * The "main loop" of the game engine. It will not return until the game exits, so a browser cannot call it: it calls update() for each picture.
   * With a limit of frames it needs a clock that goes.
   */
  execute(): void {
    let prevTime = Clock.timeGetTime()

    // pretty basic for now
    while (!this.m_quitting) {
      try {
        // compute a frame
        this.update()
      } catch (e) {
        if (!(e instanceof INIException)) {
          // try to save info off
          try {
            if (G.TheRecorder && G.TheRecorder.getMode() === RecorderModeType.RECORDERMODETYPE_RECORD && G.TheRecorder.isMultiplayer()) G.TheRecorder.cleanUpReplayFile()
          } catch {}
        }
        throw e
      }

      if (G.TheTacticalView!.getTimeMultiplier() <= 1 && !G.TheScriptEngine!.isTimeFast()) {
        // always allow this cheatkey if we're in a replaygame.
        if (!(G.TheWritableGlobalData!.m_TiVOFastMode && G.TheGameLogic!.isInReplayGame())) {
          // limit the framerate
          let now = Clock.timeGetTime()
          const limit = fround(fround(1000 / this.m_maxFPS) - 1) >>> 0
          while (G.TheWritableGlobalData!.m_useFpsLimit && (now - prevTime) >>> 0 < limit) now = Clock.timeGetTime()
          prevTime = now
        }
      }
    }
  }

  setQuitting(quitting: boolean): void {
    this.m_quitting = quitting
  }
  /** is app getting ready to quit. */
  getQuitting(): boolean {
    return this.m_quitting
  }

  isMultiplayerSession(): boolean {
    return G.TheRecorder!.isMultiplayer()
  }
  /** service the native OS */
  serviceWindowsOS(): void {}
  /** returns whether app has OS focus. */
  isActive(): boolean {
    return this.m_isActive
  }
  setIsActive(isActive: boolean): void {
    this.m_isActive = isActive
  }

  createFileSystem(): FileSystem {
    return new FileSystem()
  }
  createMessageStream(): MessageStream {
    return new MessageStream()
  }
  abstract createLocalFileSystem(): LocalFileSystem
  abstract createArchiveFileSystem(): ArchiveFileSystem
  abstract createGameLogic(): GameLogic
  abstract createGameClient(): GameClient
  abstract createModuleFactory(): ModuleFactory
  abstract createThingFactory(): ThingFactory
  abstract createFunctionLexicon(): FunctionLexicon
  abstract createRadar(): Radar
  /** Factory for embedded browser. Nobody calls it. */
  abstract createWebBrowser(): unknown
  abstract createParticleSystemManager(): ParticleSystemManager
  abstract createAudioManager(): AudioManager
}

/** WinMain.cpp: whoever runs the engine makes his own. */
export function CreateGameEngine(): GameEngine { return untranslated('CreateGameEngine') }

/**
 * Here's the scoop. We're going to traverse through all of the files in the Art\Textures folder
 * and determine if there are any .tga files that are newer than associated .dds files. If there
 * are, then we will re-run the compression tool on them.
 *
 * The port writes the list for the tool, buildDDS.txt, and leaves out the last line, which starts nvdxt.exe.
 */
function updateTGAtoDDS(): void {
  const TheLocalFileSystem = G.TheLocalFileSystem!
  const fp = TheLocalFileSystem.openFile('buildDDS.txt', File_access.WRITE | File_access.CREATE | File_access.TRUNCATE | File_access.TEXT)
  if (!fp) return

  const files: string[] = []
  TheLocalFileSystem.getFileListInDirectory('Art\\Textures\\', '', '*.tga', files, true)
  for (const it of files) {
    let filenameTGA = it
    let filenameDDS = it
    const infoTGA = new FileInfo()
    TheLocalFileSystem.getFileInfo(filenameTGA, infoTGA)

    // skip the water textures, since they need to be NOT compressed
    filenameTGA = toLower(filenameTGA)
    if (filenameTGA.includes('caust')) continue
    // and the recolored stuff.
    if (filenameTGA.includes('zhca')) continue

    // replace tga with dds
    filenameDDS = `${filenameDDS.slice(0, -3)}dds`

    let needsToBeUpdated = false
    const infoDDS = new FileInfo()
    if (G.TheFileSystem!.doesFileExist(filenameDDS)) {
      G.TheFileSystem!.getFileInfo(filenameDDS, infoDDS)
      if (infoTGA.timestampHigh > infoDDS.timestampHigh || (infoTGA.timestampHigh === infoDDS.timestampHigh && infoTGA.timestampLow > infoDDS.timestampLow)) needsToBeUpdated = true
    } else {
      needsToBeUpdated = true
    }

    if (!needsToBeUpdated) continue

    filenameTGA += '\n'
    fp.write(asciiBytes(filenameTGA), filenameTGA.length)
  }

  fp.close()
}
