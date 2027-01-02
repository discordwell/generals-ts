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

import {
  AI, ActionManager, type ArchiveFileSystem, ArmorStore, AudioAffect, type AudioManager, BETWEEN, BuildAssistant, CaveSystem, Clock, CommandList, CrateSystem, CreateGameTextInterface,
  DAMAGE_TYPE_FLAGS_ALL, DEFAULT_MAX_FPS, DamageFXStore, FXListStore, FramePacer, FileInfo, FileSystem, File_access, type FunctionLexicon, G, GAME_SINGLE_PLAYER,
  type GameClient, GameDifficulty, GameLODManager, type GameLogic, GameMessage_Type, GameState, GameStateMap, GetRegistryLanguage, GlobalData, GlobalLanguage, HideControlBar, INI,
  INILoadType, InitRandom, type KeptRules, type LocalFileSystem, LocomotorStore, MapCache, MessageStream, MetaMap, type ModuleFactory, MultiplayerSettings, NameKeyGenerator,
  ObjectCreationListStore, type ParticleSystemManager, PlayerList, PlayerTemplateStore, RTS, type Radar, RankInfoStore, ScienceStore, SidesList, SpecialPowerStore,
  SubsystemInterface, SubsystemInterfaceList, TeamFactory, TerrainRoadCollection, TerrainTypeCollection, type ThingFactory, UpgradeCenter, WIN_STATUS_IMAGE, WeaponStore,
  type ObjectStatusMaskType, type Player, type ThingTemplate, WeatherSetting, type Xfer, XferCRC, asciiBytes, compareNoCase, createRecorder, createVictoryConditions, endsWithNoCase, initDamageTypeFlags, initDisabledMasks, initKindOfMasks,
  parseCommandLine, toLower, Large, applyChanges, enforceProRules, repairFiles, isAmongOthers, forgetPointers,
} from './all.ts'

/** Milliseconds, for the logic of somebody who has to get back to the others. He sees now and then how far he is. */
const LONGEST_ROUND = 100
/**
 * A second of the game takes a second, and the picture gives way: all frames that are due run before the next one is made. But so many milliseconds behind the last one it comes all the same, or a machine that cannot keep up at all would show nothing.
 * docs/large-battles.md, "When it is too much for the machine"
 */
const LONGEST_PICTURE = 250
/** From one picture to the next for somebody who has more than three seconds of the game to catch up. */
const HURRIED_PICTURE = 1000

type Globals = typeof G
type Subsystems = { [K in keyof Globals as Globals[K] extends SubsystemInterface | null ? K : never]: Globals[K] }

/** The C++ hands over the variable and its name. Here the name is enough. */
function initSubsystem<K extends keyof Subsystems>(name: K, sys: Subsystems[K], pXfer: Xfer | null, path1: string | null = null, path2: string | null = null, dirpath: string | null = null): void {
  ;(G as Subsystems)[name] = sys
  G.TheSubsystemList!.initSubsystem(sys, path1, path2, dirpath, pXfer)
}

/** The reference resets GameLogic first, so that all objects are gone before the teams, players and other things that they point to. */
function resetSubsystems(): void {
  G.TheGameLogic!.reset()
  G.TheSubsystemList!.resetAll()
}

export interface FarUnit { x: number; y: number; template: ThingTemplate; player: Player; status: ObjectStatusMaskType }

/** The implementation of the game engine */
export abstract class GameEngine extends SubsystemInterface {
  /** Maximum frames per second allowed */
  m_maxFPS: number = 0
  /** true when we need to quit the game */
  m_quitting: boolean = false
  /** mapchanges.ts */
  m_rulesOfFiles: KeptRules | null = null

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
    G.TheMetaMap!.generateMetaMap()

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

    const deleteNetwork = isAmongOthers()

    applyChanges('')
    resetSubsystems()
    Large.on = false
    enforceProRules('', 0)
    repairFiles(0)

    if (deleteNetwork) {
      G.TheNetwork?.destroy()
      G.TheNetwork = null
      G.TheCrew = null
      forgetPointers()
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

    // Whoever comes late to a game over a network shall not wait longer for the pictures of what has been.
    // Rules with a thread of their own wait for no picture, and a slow machine that is some seconds behind shows what it can.
    const isHurried = this.m_logicElsewhere?.isFree ? G.TheNetwork?.isFarBehind() : G.TheNetwork?.isCatchingUp()
    if (isHurried && G.TheNetwork!.isInGame() && Clock.QueryPerformanceCounter() - this.m_pictureBegun < HURRIED_PICTURE) return this.updateUnseen()

    // As in the C++ nothing else goes on while a loaded game waits for the others. Alone it waits for the card.
    if (G.TheGameLogic!.m_isWaitingForOthers) return (G.TheNetwork ? G.TheGameLogic! : this.m_logicElsewhere ?? G.TheGameLogic!).UPDATE()

    this.runDue()
    if (this.m_wait) return
    const frames = G.TheFramePacer!.takeLogicFrames()
    if (frames === BETWEEN) return G.TheGameClient!.updateBetween()

    // Picture and frame in turns, as ever, but the wait between them comes behind the picture: so a frame is seen as soon as it has run.
    const isLogicFirst = G.TheFramePacer!.isLogicFirst()
    if (isLogicFirst) {
      this.moveCamera()
      this.updateLogic(frames, false)
      if (this.m_wait || this.m_quitting) return
    }
    this.moveCamera()

    this.m_pictureBegun = Clock.QueryPerformanceCounter()
    G.TheRadar!.UPDATE()

    G.TheAudio!.UPDATE()
    G.TheGameClient!.UPDATE()
    this.m_pictureTook = Clock.QueryPerformanceCounter() - this.m_pictureBegun
    this.m_isFrameUndrawn = false
    G.TheMessageStream!.propagateMessages()
    if (G.TheNetwork?.isInGame()) G.TheNetwork.liteupdate()
    else if (!isLogicFirst) this.updateLogic(frames, false)
    this.m_logicElsewhere?.say?.()
  }

  /**
   * In a game over a network a frame of the logic runs as soon as the line has brought it, also between two rounds, so that the next picture shows it. So the order of the original is kept, picture and frame in turns, and only the
   * wait between them lies elsewhere.
   */
  runDue(isUnseen = false): void {
    if (G.TheNetwork?.isInGame() && !this.m_wait) this.updateLogic(G.TheNetwork.framesDue(), isUnseen)
  }

  /** In a game over a network, and where the picture comes behind the logic, a button or a key counts at once and not with the next whole round. */
  hearPlayer(): void {
    const network = G.TheNetwork?.isInGame() ? G.TheNetwork : null
    if (!(network || G.TheFramePacer!.isLogicFirst()) || this.m_wait || G.TheGameLogic!.m_isWaitingForOthers) return
    this.serviceWindowsOS()
    G.TheKeyboard!.UPDATE()
    G.TheKeyboard!.createStreamMessages()
    G.TheMouse!.UPDATE()
    G.TheMouse!.createStreamMessages()
    G.TheMessageStream!.propagateMessages()
    network?.liteupdate()
    this.m_logicElsewhere?.say?.()
    G.TheAudio!.UPDATE() // The answer to it is heard at once too.
  }

  /** Where another worker draws, also between two rounds. */
  moveCamera(): void {
    if (G.TheFramePacer!.m_isElsewhere && !this.m_wait && !G.TheGameLogic!.m_isWaitingForOthers) G.TheGameClient!.moveCamera()
  }

  /** A game over a network goes on while nobody sees it: the page is hidden, or its pictures have stopped. */
  updateUnseen(): void {
    if (!G.TheNetwork?.isInGame() || this.m_wait) return this.update() // Also while its map loads.
    G.TheAudio!.UPDATE()
    G.TheNetwork.liteupdate()
    this.runDue(true)
  }

  /** With ?rust: who has the frames of a game in the place of TheGameLogic (src/rust/logic.ts). */
  m_logicElsewhere: {
    /** `isFollowed`: the next frame comes at once, and no picture before it. */
    UPDATE(isFollowed?: boolean): void
    /** It does not come after all. */
    catchUp?(): void
    /** Whether its rules go by a clock of their own from now on, or still: a frame each `period` milliseconds. Then nobody calls for one, and `news` reads what has become of them since and says how many there were. */
    goes?(period: number): boolean
    readonly isFree?: boolean
    /** They stand still when this returns. */
    rest?(): void
    news?(): number
    /** Before each of those frames */
    onFrame?: () => void
    /** When the last of them was due */
    ranAt?: number
    /** What the player has just ordered is said at once. */
    say?(): void
    /** The picture is about to be made, and the camera stands where it will be seen from. */
    see?(): void
    /** Units that live, belong to others and are seen by nobody here: among many they are no objects of this engine. The next one is told of with the same `unit`. */
    forEachFar?(look: (unit: FarUnit) => void): void
  } | null = null

  /** Has a frame of the logic run behind the last whole picture? */
  private m_isFrameUndrawn = false
  private m_pictureBegun = 0
  /** Milliseconds of the last whole picture, and of the last frame of the logic. */
  private m_pictureTook = 0
  private m_frameTook = 0

  /** Whether the next picture would be too late behind one more frame of the logic. Where it takes so long itself the logic has as much time again. */
  private isPictureDue(now: number): boolean { return now - this.m_pictureBegun + this.m_frameTook > Math.max(LONGEST_PICTURE, 2 * this.m_pictureTook) }

  /** Whether the rules go by a clock of their own. Not where each picture has its frame, as in a film, nor in a pause. */
  private goesByItself(isUnseen: boolean): boolean {
    const elsewhere = this.m_logicElsewhere, pacer = G.TheFramePacer!
    if (!elsewhere?.goes) return false
    if ((!isUnseen || G.TheNetwork?.isInGame()) && !this.m_wait && pacer.m_isElsewhere && !pacer.isCoupled() && !G.TheGameLogic!.isGamePaused() && G.TheWritableGlobalData!.m_useFpsLimit && elsewhere.goes(1000 / this.getFramesPerSecondLimit())) return true
    elsewhere.rest!()
    return false
  }
  /** What there is to do in this engine before each frame behind which nobody has made a picture */
  private passUndrawn(): void {
    // Whoever draws all frames does it with each picture. The logic asks for the height of the water, so its waves must not depend on how fast pictures are.
    G.TheParticleSystemManager!.update()
    G.TheTerrainVisual!.UPDATE()
    // What the logic says to itself, such as its checksum, reaches it before the next frame, however many run in a round.
    G.TheMessageStream!.propagateMessages()
  }

  private updateLogic(frames: number, isUnseen: boolean): void {
    if (this.goesByItself(isUnseen)) {
      const elsewhere = this.m_logicElsewhere!
      elsewhere.onFrame = () => {
        if (this.m_isFrameUndrawn) this.passUndrawn()
        G.TheFramePacer!.m_ran++
        this.m_isFrameUndrawn = true
      }
      return G.TheFramePacer!.ranByItself(elsewhere.news!(), elsewhere.ranAt!)
    }
    const begun = Clock.QueryPerformanceCounter(), elsewhere = this.m_logicElsewhere
    let now = begun
    const isLong = (): boolean => (isUnseen || G.TheNetwork?.isCatchingUp() ? now - begun > LONGEST_ROUND : this.isPictureDue(now))
    // A frame in which a film begins is the last one until the film is over: the next would load the map behind it.
    for (let i = 0; i < frames && !this.m_quitting && !this.m_wait; i++) {
      const network = G.TheNetwork
      // In a game over a network the one before may have run in a round of its own.
      const isBehindAnother = network?.isInGame() ? G.TheFramePacer!.m_ranSince > 0 : this.m_isFrameUndrawn
      // What scripts do with the camera counts pictures: one that is sent somewhere has to be there before the next frame turns it, or it never comes there.
      if ((isUnseen || network?.isCatchingUp() ? i > 0 : isBehindAnother) && (isLong() || (!network && G.TheFramePacer!.isCoupled()))) {
        if (!network) G.TheFramePacer!.leftOver(frames - i)
        break
      }
      if (isBehindAnother) this.passUndrawn()
      if (network) {
        network.UPDATE()
        if (!network.isFrameDataReady()) break
        if (network.isInGame()) G.TheFramePacer!.m_ranSince++
      } else if (G.TheGameLogic!.isGamePaused()) {
        this.m_isFrameUndrawn = true
        continue
      }
      const before = now
      if (elsewhere) elsewhere.UPDATE(i + 1 < frames && !isLong())
      else G.TheGameLogic!.UPDATE()
      G.TheFramePacer!.m_ran++
      this.m_isFrameUndrawn = true
      now = Clock.QueryPerformanceCounter()
      this.m_frameTook = now - before
    }
    elsewhere?.catchUp?.()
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
  abstract createParticleSystemManager(): ParticleSystemManager
  abstract createAudioManager(): AudioManager
}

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
