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

// Translated to TypeScript and changed: GameState.cpp, GameState.h.

import { MAX_PLAYER_COUNT, ORIGINAL_PLAYERS, type Campaign, CampaignManager_INVALID_MISSION_NUMBER, G, GAME_SINGLE_PLAYER, InForce, MOST, REPAIRS, readChanges, GadgetListBoxAddEntryText, GadgetListBoxReset, GadgetListBoxSetItemData, GadgetListBoxSetSelected, GameMakeColor, GameMessage_Type, type GameWindow, GetLocalTime, InitRandom, MapObject, MessageBoxOk, RTS, type Ref, SYSTEMTIME, SaveCode, SaveFileType, SaveLoadLayoutType, Snapshot, SnapshotType, SubsystemInterface, TheKey_mapName, type Xfer, XferDisk, XferLoad, XferMode, XferOptions, XferSave, XferType, compareNoCase, endsWithNoCase, format, isPathInDirectory, ref, refTo, startsWithNoCase, toLower, translate_AsciiString, Large, Pro, RULES_COUNT, RULES_LARGE_BATTLES, RULES_ORIGINAL, readProRules, writeProRules, TakeOverSnapshot, wasTakenOver, Comfort, PlayedBy, showPropsAfterLoad, startSoundsAfterLoad, stepsOfFile, PARTY_BLOCK_STRING, Party, PartySnapshot, hasStories, STORIES_BLOCK_STRING, StoriesSnapshot,
} from './all.ts'

const SAVE_FILE_EOF = 'SG_EOF'
const SAVE_GAME_EXTENSION = '.sav'
const MAX_SAVE_FILE_NUMBER = 99999999

const GAME_STATE_BLOCK_STRING = 'CHUNK_GameState' // block of save game data with game info data
const CAMPAIGN_BLOCK_STRING = 'CHUNK_Campaign' // block of game data that has campaign info
const RULES_BLOCK_STRING = 'CHUNK_Rules' // Not in the C++, which passes over a block that it does not know: only a game with other rules than the original's has it.
const BALANCE_BLOCK_STRING = 'CHUNK_Balance' // The same for what changes.ts changes.
const MANY_PLAYERS_BLOCK_STRING = 'CHUNK_ManyPlayers' // The same: only a game of more than 16 players has it, before all others.
const PRO_RULES_BLOCK_STRING = 'CHUNK_ProRules' // The same for the rules and the repairs of prorules.ts.
const TAKE_OVER_BLOCK_STRING = 'CHUNK_TakeOver' // The same: only a game in which a computer plays for somebody who has gone has it.

export type IterateSaveFileCallback<T> = (filename: string, userData: Ref<T>) => void

export class SaveDate {
  year: number = 0
  month: number = 0
  day: number = 0
  dayOfWeek: number = 0
  hour: number = 0
  minute: number = 0
  second: number = 0
  milliseconds: number = 0

  set(that: SaveDate): SaveDate {
    this.year = that.year
    this.month = that.month
    this.day = that.day
    this.dayOfWeek = that.dayOfWeek
    this.hour = that.hour
    this.minute = that.minute
    this.second = that.second
    this.milliseconds = that.milliseconds
    return this
  }

  /** Is this date newer than the other one passed in? */
  isNewerThan(other: SaveDate): boolean {
    if (this.year !== other.year) return this.year > other.year
    if (this.month !== other.month) return this.month > other.month
    if (this.day !== other.day) return this.day > other.day
    if (this.hour !== other.hour) return this.hour > other.hour
    if (this.minute !== other.minute) return this.minute > other.minute
    if (this.second !== other.second) return this.second > other.second
    return this.milliseconds > other.milliseconds
  }
}

export class SaveGameInfo {
  /** map name of the "scratch pad" map extracted from save file */
  saveGameMapName: string = ''
  /** pristine map in the map or user maps directory */
  pristineMapName: string = ''
  /** pretty name of this level set in the editor */
  mapLabel: string = ''
  /** date of file save */
  date: SaveDate = new SaveDate()
  /** which campaign side we're playing */
  campaignSide: string = ''
  /** mission number in campaign */
  missionNumber: number = 0
  /** user description for save game file */
  description: string = ''
  /** type of save file we're dealing with */
  saveFileType: SaveFileType = SaveFileType.SAVE_FILE_TYPE_NORMAL
  /** used for mission saves */
  missionMapName: string = ''

  set(that: SaveGameInfo): SaveGameInfo {
    this.saveGameMapName = that.saveGameMapName
    this.pristineMapName = that.pristineMapName
    this.mapLabel = that.mapLabel
    this.date.set(that.date)
    this.campaignSide = that.campaignSide
    this.missionNumber = that.missionNumber
    this.description = that.description
    this.saveFileType = that.saveFileType
    this.missionMapName = that.missionMapName
    return this
  }
}

export class AvailableGameInfo {
  filename: string = ''
  saveGameInfo: SaveGameInfo = new SaveGameInfo()
  next: AvailableGameInfo | null = null
  prev: AvailableGameInfo | null = null
}

export class GameState_SnapshotBlock {
  /** the snapshot object that handles this block */
  declare snapshot: Snapshot
  /** the block name */
  declare blockName: string

  constructor(snapshot: Snapshot, blockName: string) {
    this.snapshot = snapshot
    this.blockName = blockName
  }
}

// Windows writes date and time as the settings of the user's country say. Intl does the same.
const UTC = (timeVal: SYSTEMTIME): number => Date.UTC(timeVal.wYear, timeVal.wMonth - 1, timeVal.wDay, timeVal.wHour, timeVal.wMinute)

export function getUnicodeDateBuffer(timeVal: SYSTEMTIME): string {
  return new Date(UTC(timeVal)).toLocaleDateString(undefined, { timeZone: 'UTC' })
}

export function getUnicodeTimeBuffer(timeVal: SYSTEMTIME): string {
  // The narrow space that Intl puts before AM and PM is in none of the game's fonts.
  return new Date(UTC(timeVal)).toLocaleTimeString(undefined, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).replace('\u202f', ' ')
}

/** Create game info and add to available list */
function addGameToAvailableList(filename: string, listHead: Ref<AvailableGameInfo | null>): void {
  try {
    // get header info from this file. The C++ gives the filename alone, since the save directory is the current one.
    const saveGameInfo = new SaveGameInfo()
    G.TheGameState!.getSaveGameInfoFromFile(G.TheGameState!.getFilePathInSaveDirectory(filename), saveGameInfo)

    // allocate new info
    const newInfo = new AvailableGameInfo()

    // assign data
    newInfo.saveGameInfo.set(saveGameInfo)
    newInfo.filename = filename

    // attach to list
    if (listHead.value === null) listHead.value = newInfo
    else {
      let curr: AvailableGameInfo | null
      let prev: AvailableGameInfo | null = null

      // insert this info so that the most recent games are always at the top of this list
      for (curr = listHead.value; curr !== null; curr = curr.next) {
        // save current as previous
        prev = curr

        // check to see if curr is older than the new info, if so, put new info just ahead of curr
        if (newInfo.saveGameInfo.date.isNewerThan(curr.saveGameInfo.date)) {
          if (curr.prev) curr.prev.next = newInfo
          else listHead.value = newInfo
          newInfo.prev = curr.prev
          curr.prev = newInfo
          newInfo.next = curr
          break
        }
      }

      // if not inserted, put at end
      if (curr === null) {
        prev!.next = newInfo
        newInfo.prev = prev
      }
    }
  } catch {
    // Do nothing - just return.
  }
}

/** -1 for the C++'s NULL. */
function findLastBackslashInRangeInclusive(s: string, start: number, end: number): number {
  while (end >= start) {
    if (s[end] === '\\') return end
    --end
  }
  return -1
}

function getMapLeafAndDirName(in_: string): string {
  const p = findLastBackslashInRangeInclusive(in_, 0, in_.length - 1)
  if (p !== -1) {
    const p2 = findLastBackslashInRangeInclusive(in_, 0, p - 1)
    if (p2 !== -1) {
      // we have something like:
      //  maps\foo\foo.map
      //  c:\mydocs\c&cdata\maps\foo\foo.map
      return in_.slice(p2 + 1)
    }
    // we have something like:
    //  save\foo.map
    return in_
  }
  return in_
}

const PORTABLE_SAVE = 'Save\\'
const PORTABLE_MAPS = 'Maps\\'
const PORTABLE_USER_MAPS = 'UserData\\Maps\\'

/** The block of the rules */
/** The player is told of it. */
class NoRoomError extends Error {}

/** For how many players the other blocks have room. rust/saves/src/gamestate.rs writes and reads the same. */
class ManyPlayersSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)
    const players = ref(xfer.m_players)
    xfer.xferUnsignedInt(players)
    if (players.value > MAX_PLAYER_COUNT) throw new NoRoomError('More than eight play in this game, and this page has no room for them. Open it with ?rust&armies=64&play=1 behind its address, and load the game there.')
    xfer.m_players = Math.max(players.value, ORIGINAL_PLAYERS)
  }
  loadPostProcess(): void {}
}

class GameRulesSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)
    const rules = ref(Large.on ? RULES_LARGE_BATTLES : RULES_ORIGINAL)
    xfer.xferInt(rules)
    if (rules.value < 0 || rules.value >= RULES_COUNT) throw new Error('SC_INVALID_DATA')
    G.TheGameState!.m_savedRules = rules.value
  }
  loadPostProcess(): void {}
}

class ProRulesSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    const version = ref<number>(2)
    xfer.xferVersion(version, 2)
    const rules = ref(writeProRules(Pro))
    xfer.xferAsciiString(rules)
    if (readProRules(rules.value) === null) throw new Error('SC_INVALID_DATA')
    G.TheGameState!.m_savedProRules = rules.value
    const repairs = ref(version.value >= 2 ? Pro.repairs : 0)
    if (version.value >= 2) xfer.xferInt(repairs)
    if (repairs.value < 0 || repairs.value > REPAIRS) throw new Error('SC_INVALID_DATA')
    G.TheGameState!.m_savedRepairs = repairs.value
  }
  loadPostProcess(): void {}
}

/** The whole list. The strings of saved games have 255 letters at most. */
class BalanceSnapshot extends Snapshot {
  crc(_xfer: Xfer): void {}
  xfer(xfer: Xfer): void {
    xfer.xferVersion(ref<number>(1), 1)
    const list = new TextEncoder().encode(InForce.list), size = ref(list.length)
    xfer.xferInt(size)
    if (size.value < 0 || size.value > MOST.list) throw new Error('SC_INVALID_DATA')
    const bytes = xfer.getXferMode() === XferMode.XFER_LOAD ? new Uint8Array(size.value) : list
    xfer.xferUser(bytes, size.value)
    G.TheGameState!.m_savedBalance = new TextDecoder().decode(bytes)
    if (size.value !== 0 && readChanges(G.TheGameState!.m_savedBalance) === null) throw new Error('SC_INVALID_DATA')
  }
  loadPostProcess(): void {}
}

export class GameState extends SubsystemInterface implements Snapshot {
  /** list of snapshot blocks of save file data */
  m_snapshotBlockList: GameState_SnapshotBlock[][] = Array.from({ length: SnapshotType.SNAPSHOT_MAX }, () => [])
  /** save game info struct */
  m_gameInfo: SaveGameInfo = new SaveGameInfo()
  m_snapshotPostProcessList: Snapshot[] = []
  /** list of available games we can save over or load from */
  m_availableGames: AvailableGameInfo | null = null
  /** Brutal hack to allow bone pos validation while loading games */
  m_isInLoadGame: boolean = false
  /** Of the saved game that is being loaded: RULES_... Its block stands before the map, which is loaded by these rules. */
  m_savedRules: number = RULES_ORIGINAL
  m_savedProRules: string = ''
  m_savedBalance: string = ''
  m_savedRepairs: number = 0

  override destroy(): void {
    // clear our snapshot block list
    for (let i = 0; i < SnapshotType.SNAPSHOT_MAX; ++i) this.m_snapshotBlockList[i]!.length = 0

    // make certain that the post process list is clean
    this.m_snapshotPostProcessList.length = 0

    // clear any available game
    this.clearAvailableGames()
  }

  override update(): void {}

  getSaveGameInfo(): SaveGameInfo {
    return this.m_gameInfo
  }
  isInLoadGame(): boolean {
    return this.m_isInLoadGame
  }
  setPristineMapName(name: string): void {
    this.m_gameInfo.pristineMapName = name
  }
  getPristineMapName(): string {
    return this.m_gameInfo.pristineMapName
  }

  crc(_xfer: Xfer): void {}
  loadPostProcess(): void {}

  /** Find a snapshot block info that matches the token passed in */
  findBlockInfoByToken(token: string, which: SnapshotType): GameState_SnapshotBlock | null {
    // sanity
    if (token === '') return null

    // search for match our list
    for (const blockInfo of this.m_snapshotBlockList[which]!) if (blockInfo.blockName === token) return blockInfo

    // not found
    return null
  }

  /** Init the game state subsystem */
  override init(): void {
    const { SNAPSHOT_SAVELOAD, SNAPSHOT_DEEPCRC_LOGICONLY } = SnapshotType

    // add all the snapshot objects to our list of data blocks for save game files
    this.addSnapshotBlock(MANY_PLAYERS_BLOCK_STRING, new ManyPlayersSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(GAME_STATE_BLOCK_STRING, G.TheGameState, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(CAMPAIGN_BLOCK_STRING, G.TheCampaignManager, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(RULES_BLOCK_STRING, new GameRulesSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(PRO_RULES_BLOCK_STRING, new ProRulesSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(BALANCE_BLOCK_STRING, new BalanceSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(PARTY_BLOCK_STRING, new PartySnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_GameStateMap', G.TheGameStateMap, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(TAKE_OVER_BLOCK_STRING, new TakeOverSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_TerrainLogic', G.TheTerrainLogic, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_TeamFactory', G.TheTeamFactory, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_Players', G.ThePlayerList, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_GameLogic', G.TheGameLogic, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock(STORIES_BLOCK_STRING, new StoriesSnapshot(), SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_Radar', G.TheRadar, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_ScriptEngine', G.TheScriptEngine, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_SidesList', G.TheSidesList, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_TacticalView', G.TheTacticalView, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_GameClient', G.TheGameClient, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_InGameUI', G.TheInGameUI, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_Partition', G.ThePartitionManager, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_ParticleSystem', G.TheParticleSystemManager, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_TerrainVisual', G.TheTerrainVisual, SNAPSHOT_SAVELOAD)
    this.addSnapshotBlock('CHUNK_GhostObject', G.TheGhostObjectManager, SNAPSHOT_SAVELOAD)

    // add all the snapshot objects to our list of data blocks for deep CRCs of logic
    this.addSnapshotBlock('CHUNK_TeamFactory', G.TheTeamFactory, SNAPSHOT_DEEPCRC_LOGICONLY)
    this.addSnapshotBlock('CHUNK_Players', G.ThePlayerList, SNAPSHOT_DEEPCRC_LOGICONLY)
    this.addSnapshotBlock('CHUNK_GameLogic', G.TheGameLogic, SNAPSHOT_DEEPCRC_LOGICONLY)
    this.addSnapshotBlock('CHUNK_ScriptEngine', G.TheScriptEngine, SNAPSHOT_DEEPCRC_LOGICONLY)
    this.addSnapshotBlock('CHUNK_SidesList', G.TheSidesList, SNAPSHOT_DEEPCRC_LOGICONLY)
    this.addSnapshotBlock('CHUNK_Partition', G.ThePartitionManager, SNAPSHOT_DEEPCRC_LOGICONLY)

    this.m_isInLoadGame = false
  }

  /** Reset */
  override reset(): void {
    // clear the post process snapshot list
    this.m_snapshotPostProcessList.length = 0

    // clear any available game
    this.clearAvailableGames()

    this.m_isInLoadGame = false
  }

  /** Clear any available games entries */
  clearAvailableGames(): void {
    this.m_availableGames = null
  }

  /** Add a snapshot and block name pair to the systems used to load and save */
  addSnapshotBlock(blockName: string, snapshot: Snapshot | null, which: SnapshotType): void {
    // sanity
    if (blockName === '' || snapshot === null) return

    // Of the reference: a stand-in has no block, and one from a file is passed over like an unknown one.
    if (snapshot.isXferEnabled?.() === false) return

    // add to the list
    this.m_snapshotBlockList[which]!.push(new GameState_SnapshotBlock(snapshot, blockName))
  }

  /** Given the save files on disk, find the "next" filename to use when saving a game */
  findNextSaveFilename(_desc: string): string {
    // The lowest number that no file has. (The C++ can also take the one above the highest, but nothing asks for that.)
    for (let i = 0; i <= MAX_SAVE_FILE_NUMBER; i++) {
      const filename = format('%08d%s', i, SAVE_GAME_EXTENSION)
      if (!XferDisk.files.has(this.getFilePathInSaveDirectory(filename))) return filename
    }
    return ''
  }

  /**
   * Save the current state of the engine in a save file
   * NOTE: filename is a *filename only*
   */
  saveGame(filename: string, desc: string, saveType: SaveFileType, which: SnapshotType = SnapshotType.SNAPSHOT_SAVELOAD): SaveCode {
    // if there is no filename, this is a new file being created, find an appropriate filename
    if (filename === '') filename = this.findNextSaveFilename(desc)
    if (filename === '') return SaveCode.SC_NO_FILE_AVAILABLE

    // make absolutely sure the save directory exists
    G.TheFileSystem!.createDirectory(this.getSaveDirectory())

    // construct path to file
    const filepath = this.getFilePathInSaveDirectory(filename)

    // save description as current description in the game state
    this.m_gameInfo.description = desc

    // open the save file
    const xferSave = new XferSave()
    try {
      xferSave.open(filepath)
    } catch {
      // print error message to the user
      G.TheInGameUI!.message_AsciiString('GUI:Error')
      return SaveCode.SC_ERROR
    }

    // save our save file type
    const gameInfo = this.getSaveGameInfo()
    gameInfo.saveFileType = saveType

    // save our mission map name if applicable
    if (saveType === SaveFileType.SAVE_FILE_TYPE_MISSION) gameInfo.missionMapName = G.TheCampaignManager!.getCurrentMap()
    else gameInfo.missionMapName = ''

    // write the save file
    try {
      // save file
      this.xferSaveData(xferSave, which)
    } catch (e) {
      console.error(e)

      const ufilepath = translate_AsciiString(filepath)

      const msg = format(G.TheGameText!.fetch('GUI:ErrorSavingGame'), ufilepath)

      MessageBoxOk(G.TheGameText!.fetch('GUI:Error'), msg, null)

      // close the file and get out of here
      xferSave.close()
      return SaveCode.SC_ERROR
    }

    // close the file
    xferSave.close()

    // print message to the user for game successfully saved
    const msg = G.TheGameText!.fetch('GUI:GameSaveComplete')
    G.TheInGameUI!.message(msg)

    return SaveCode.SC_OK
  }

  /** A mission save */
  missionSave(): SaveCode {
    // get campaign
    const campaign = G.TheCampaignManager!.getCurrentCampaign()!

    // get mission #
    const missionNumber = G.TheCampaignManager!.getCurrentMissionNumber() + 1

    // format a string for the mission save description
    const desc = format(G.TheGameText!.fetch('GUI:MissionSave'), G.TheGameText!.fetch(campaign.m_campaignNameLabel), missionNumber)

    // do an automatic mission save
    return G.TheGameState!.saveGame('', desc, SaveFileType.SAVE_FILE_TYPE_MISSION)
  }

  /** Not in the C++: the frames of this game are shorter than those of this engine, and only the one in Rust goes on with it, which is not there. */
  isForRustAlone(filename: string): boolean {
    const file = PlayedBy.engine === '' ? XferDisk.files.get(this.getFilePathInSaveDirectory(filename)) : undefined
    return file !== undefined && stepsOfFile(file) > 30
  }

  /** Load the save game pointed to by filename */
  loadGame(gameInfo: AvailableGameInfo): SaveCode {
    // sanity check for file
    if (!this.doesSaveGameExist(gameInfo.filename)) return SaveCode.SC_FILE_NOT_FOUND

    if (this.isForRustAlone(gameInfo.filename)) return SaveCode.SC_INVALID_DATA

    // clear game data just like loading from the debug map load screen for mission saves
    if (gameInfo.saveGameInfo.saveFileType === SaveFileType.SAVE_FILE_TYPE_MISSION) {
      if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
    }

    //
    // clear the save directory of any temporary "scratch pad" maps that were extracted
    // from any previously loaded save game files
    //
    G.TheGameStateMap!.clearScratchPadMaps()

    // construct path to file
    const filepath = this.getFilePathInSaveDirectory(gameInfo.filename)

    // open the save file
    const xferLoad = new XferLoad()
    xferLoad.open(filepath)

    // clear out the game engine
    G.TheGameEngine!.reset()

    // lock creation of new ghost objects
    G.TheGhostObjectManager!.saveLockGhostObjects(true)

    const valueToRestore = this.m_isInLoadGame
    this.m_isInLoadGame = true
    this.m_savedRules = RULES_ORIGINAL
    this.m_savedProRules = ''
    this.m_savedBalance = ''
    this.m_savedRepairs = 0
    Party.partners = []
    try {
      // load the save data
      let error = false
      let reason = ''
      try {
        // load file
        this.xferSaveData(xferLoad, SnapshotType.SNAPSHOT_SAVELOAD)
      } catch (e) {
        console.error(e)
        if (e instanceof NoRoomError) reason = e.message
        error = true
      }

      // close the file
      xferLoad.close()

      // un-savelock the ghost objects
      G.TheGhostObjectManager!.saveLockGhostObjects(false)

      try {
        // do the post-process from a save game load
        this.gameStatePostProcessLoad()
        showPropsAfterLoad(G.TheGameLogic!.m_propsToCome.splice(0))
        if (Comfort.m_repairSounds) startSoundsAfterLoad()
      } catch (e) {
        console.error(e)
        error = true
      }

      // check for error
      if (error) {
        // clear it out, again
        if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
        G.TheGameEngine!.reset()

        // print error message to the user
        const ufilepath = translate_AsciiString(filepath)

        const msg = reason || format(G.TheGameText!.fetch('GUI:ErrorLoadingGame'), ufilepath)

        MessageBoxOk(G.TheGameText!.fetch('GUI:Error'), msg, null)

        return SaveCode.SC_INVALID_DATA
      }

      //
      // when loading a mission save, we want to do as much normal loading stuff as we
      // can cause we don't have any real save game data to load other than the
      // game state map info and campaign manager stuff
      //
      if (this.getSaveGameInfo().saveFileType === SaveFileType.SAVE_FILE_TYPE_MISSION) {
        InitRandom(0)

        G.TheWritableGlobalData!.m_pendingFile = this.getSaveGameInfo().missionMapName
        const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
        msg.appendIntegerArgument(GAME_SINGLE_PLAYER)
        msg.appendIntegerArgument(G.TheCampaignManager!.getGameDifficulty())
        msg.appendIntegerArgument(G.TheCampaignManager!.getRankPoints())

        // remove the mission save data, we've got all we need and have started the load
        const gameInfo = this.getSaveGameInfo()
        gameInfo.saveFileType = SaveFileType.SAVE_FILE_TYPE_NORMAL
        gameInfo.missionMapName = ''
      }

      return SaveCode.SC_OK
    } finally {
      this.m_isInLoadGame = valueToRestore
    }
  }

  getSaveDirectory(): string {
    return G.TheWritableGlobalData!.getPath_UserData() + 'Save\\'
  }

  getFilePathInSaveDirectory(leaf: string): string {
    return this.getSaveDirectory() + leaf
  }

  isInSaveDirectory(path: string): boolean {
    return startsWithNoCase(path, this.getSaveDirectory())
  }

  getMapLeafName(in_: string): string {
    // without a backslash this is the whole name
    return in_.slice(in_.lastIndexOf('\\') + 1)
  }

  realMapPathToPortableMapPath(in_: string): string {
    let prefix: string
    if (startsWithNoCase(in_, this.getSaveDirectory())) prefix = PORTABLE_SAVE + this.getMapLeafName(in_)
    else if (startsWithNoCase(in_, G.TheMapCache!.getMapDir())) prefix = PORTABLE_MAPS + getMapLeafAndDirName(in_)
    else if (startsWithNoCase(in_, G.TheMapCache!.getUserMapDir())) prefix = PORTABLE_USER_MAPS + getMapLeafAndDirName(in_)
    // uncaught exceptions crash us. better to just use a bad path.
    else prefix = in_
    return toLower(prefix)
  }

  /** Empty for a path that begins otherwise or leads out of its folder, as in the reference: it can come from a stranger's saved game or recording. The original took any path. */
  portableMapPathToRealMapPath(in_: string): string {
    let containingBasePath: string
    let leaf: string
    if (startsWithNoCase(in_, PORTABLE_SAVE)) {
      // the save dir ends with "\\"
      containingBasePath = this.getSaveDirectory()
      leaf = this.getMapLeafName(in_)
    } else if (startsWithNoCase(in_, PORTABLE_MAPS)) {
      // the map dir DOES NOT end with "\\", must add it
      containingBasePath = G.TheMapCache!.getMapDir() + '\\'
      leaf = getMapLeafAndDirName(in_)
    } else if (startsWithNoCase(in_, PORTABLE_USER_MAPS)) {
      // the map dir DOES NOT end with "\\", must add it
      containingBasePath = G.TheMapCache!.getUserMapDir() + '\\'
      leaf = getMapLeafAndDirName(in_)
    } else {
      return ''
    }
    const prefix = containingBasePath + leaf
    if (!isPathInDirectory(prefix, containingBasePath)) return ''
    return toLower(prefix)
  }

  /** Does the save game file exist */
  doesSaveGameExist(filename: string): boolean {
    // construct full path to file
    const filepath = this.getFilePathInSaveDirectory(filename)

    // open file
    const xfer = new XferLoad()
    try {
      // try to open it
      xfer.open(filepath)
    } catch {
      // unable to open file, it must not be here
      return false
    }

    // close the file, we don't want to to anything with it right now
    xfer.close()

    return true
  }

  /** Get save game info from the filename specified */
  getSaveGameInfoFromFile(filename: string, saveGameInfo: SaveGameInfo | null): void {
    const token = ref('')
    let done = false

    // sanity
    if (filename === '' || saveGameInfo === null) return

    // open file for partial loading
    const xferLoad = new XferLoad()
    xferLoad.open(filename)

    //
    // disable post processing cause we're not really doing a load of game data that
    // needs post processing and we don't want to keep track of any snapshots we loaded
    //
    xferLoad.setOptions(XferOptions.XO_NO_POST_PROCESSING)

    // read all data blocks in the file
    while (!done) {
      // read next token
      xferLoad.xferAsciiString(token)

      // check for end of file token
      if (compareNoCase(token.value, SAVE_FILE_EOF) === 0) {
        // we should never get here, if we did, we didn't find block of data we needed
        done = true
      } else {
        // find matching token in the save file lexicon
        const blockInfo = this.findBlockInfoByToken(token.value, SnapshotType.SNAPSHOT_SAVELOAD)
        if (blockInfo === null) throw new Error('SC_UNKNOWN_BLOCK')

        // read the data size of this block
        const blockSize = xferLoad.beginBlock()

        // is this the block of game info data
        if (compareNoCase(token.value, GAME_STATE_BLOCK_STRING) === 0) {
          const tempGameState = new GameState()
          try {
            // load data
            xferLoad.xferSnapshot(tempGameState)

            // data was found, copy game state info over
            saveGameInfo.set(tempGameState.getSaveGameInfo())
          } finally {
            tempGameState.destroy()
          }

          // we're all done with this file now
          done = true
        } else {
          // not a block we care about, just skip it
          xferLoad.skip(blockSize)

          // end of block
          xferLoad.endBlock()
        }
      }
    }

    // close the file
    xferLoad.close()
  }

  /** Populate the listbox passed in with a list of the save games present on the hard drive */
  populateSaveGameListbox(listbox: GameWindow | null, layoutType: SaveLoadLayoutType): void {
    let index: number

    // sanity
    if (listbox === null) return

    // first clear all entries in the listbox
    GadgetListBoxReset(listbox)

    // setup the first entry of the listbox to be a new game when saving is allowed
    if (layoutType !== SaveLoadLayoutType.SLLT_LOAD_ONLY) {
      const newGameText = G.TheGameText!.fetch('GUI:NewSaveGame')
      const newGameColor = GameMakeColor(200, 200, 255, 255)

      index = GadgetListBoxAddEntryText(listbox, newGameText, newGameColor, -1)
      GadgetListBoxSetItemData(listbox, null, index)
    }

    // clear the available games
    this.clearAvailableGames()

    // iterate all the save files in the directory and populate the listbox
    this.iterateSaveFiles(addGameToAvailableList, refTo(this as GameState, 'm_availableGames'))

    // add all games found to the list box
    const systemTime = new SYSTEMTIME()
    let count = 0
    for (let info = this.m_availableGames; info; info = info.next, count++) {
      // get save game info
      const saveGameInfo = info.saveGameInfo

      // setup a system time structure given the data we saved in the file
      systemTime.wYear = saveGameInfo.date.year
      systemTime.wMonth = saveGameInfo.date.month
      systemTime.wDayOfWeek = saveGameInfo.date.dayOfWeek
      systemTime.wDay = saveGameInfo.date.day
      systemTime.wHour = saveGameInfo.date.hour
      systemTime.wMinute = saveGameInfo.date.minute
      systemTime.wSecond = saveGameInfo.date.second
      systemTime.wMilliseconds = saveGameInfo.date.milliseconds

      // setup date buffer for local region date format
      const displayDateBuffer = getUnicodeDateBuffer(systemTime)

      // setup time buffer for local region time format
      const displayTimeBuffer = getUnicodeTimeBuffer(systemTime)

      // description string
      let displayLabel = saveGameInfo.description
      if (displayLabel === '') {
        const exists = ref(false)

        displayLabel = G.TheGameText!.fetch(saveGameInfo.mapLabel, exists)
        if (!exists.value) displayLabel = format('%S', saveGameInfo.mapLabel)
      }

      // pick color for text (we alternate it each game)
      let color: number
      if (saveGameInfo.saveFileType === SaveFileType.SAVE_FILE_TYPE_MISSION) color = GameMakeColor(200, 255, 200, 255)
      else if (count & 0x1) color = RTS.GENERALS ? GameMakeColor(255, 128, 0, 255) : GameMakeColor(255, 255, 255, 255)
      else color = RTS.GENERALS ? GameMakeColor(255, 192, 0, 255) : GameMakeColor(170, 170, 235, 255)

      // add string to listbox
      index = GadgetListBoxAddEntryText(listbox, displayLabel, color, -1, 0)
      GadgetListBoxAddEntryText(listbox, displayTimeBuffer, color, index, 1)
      GadgetListBoxAddEntryText(listbox, displayDateBuffer, color, index, 2)

      // add this available game info in the user data pointer of that listbox item
      GadgetListBoxSetItemData(listbox, info, index)
    }

    // select the top "new game" entry
    GadgetListBoxSetSelected(listbox, 0)
  }

  /** Iterate the save game files. The C++ asks Windows for what is in the save directory; here the files are those that XferLoad can open, in the order of Windows. */
  iterateSaveFiles<T>(callback: IterateSaveFileCallback<T> | null, userData: Ref<T>): void {
    // sanity
    if (callback === null) return

    // iterate all items in the directory
    const saveDirectory = this.getSaveDirectory()
    const items: string[] = []
    for (const path of XferDisk.files.keys()) if (startsWithNoCase(path, saveDirectory)) items.push(path.slice(saveDirectory.length))
    for (const item of items.sort(compareNoCase)) {
      // see if this is a file, and therefore a possible save file
      if (!item.includes('\\')) {
        // see if there is a ".sav" at end of this filename
        if (endsWithNoCase(item, '.sav')) callback(item, userData)
      }
    }
  }

  /** Save game to xfer or load game using xfer */
  friend_xferSaveDataForCRC(xfer: Xfer | null, which: SnapshotType): void {
    const gameInfo = this.getSaveGameInfo()
    gameInfo.description = ''
    gameInfo.saveFileType = SaveFileType.SAVE_FILE_TYPE_NORMAL
    gameInfo.missionMapName = ''
    gameInfo.pristineMapName = ''
    this.xferSaveData(xfer, which)
  }

  /** Save game to xfer or load game using xfer */
  xferSaveData(xfer: Xfer | null, which: SnapshotType): void {
    // sanity
    if (xfer === null) throw new Error('SC_INVALID_XFER')

    // save or load all blocks
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // save all blocks
      const blockName = ref('')
      for (const blockInfo of this.m_snapshotBlockList[which]!) {
        // get block name
        blockName.value = blockInfo.blockName
        if ((blockName.value === RULES_BLOCK_STRING && !Large.on) || (blockName.value === PRO_RULES_BLOCK_STRING && writeProRules(Pro) === '' && Pro.repairs === 0)) continue
        if (blockName.value === BALANCE_BLOCK_STRING && InForce.list === '') continue
        if (blockName.value === TAKE_OVER_BLOCK_STRING && !wasTakenOver()) continue
        if (blockInfo.snapshot instanceof StoriesSnapshot && !hasStories()) continue
        if (blockName.value === PARTY_BLOCK_STRING && !G.TheScriptEngine!.m_party) continue
        if (blockName.value === MANY_PLAYERS_BLOCK_STRING && xfer.m_players <= ORIGINAL_PLAYERS) continue

        //
        // for mission save files, we only save the game state block and campaign manager
        // because anything else is not needed.
        //
        if (
          this.getSaveGameInfo().saveFileType !== SaveFileType.SAVE_FILE_TYPE_MISSION ||
          compareNoCase(blockName.value, GAME_STATE_BLOCK_STRING) === 0 ||
          compareNoCase(blockName.value, CAMPAIGN_BLOCK_STRING) === 0
        ) {
          // xfer block name
          xfer.xferAsciiString(blockName)

          // begin new data block
          xfer.beginBlock()

          // xfer block data
          xfer.xferSnapshot(blockInfo.snapshot)

          // end this block
          xfer.endBlock()
        }
      }

      // write an end of file token
      const eofToken = ref(SAVE_FILE_EOF)
      xfer.xferAsciiString(eofToken)
    } else {
      const token = ref('')
      let done = false

      // read all data blocks in the file
      while (!done) {
        // read next token
        xfer.xferAsciiString(token)

        // check for end of file token
        if (compareNoCase(token.value, SAVE_FILE_EOF) === 0) {
          // all done
          done = true
        } else {
          // find matching token in the save file lexicon
          const blockInfo = this.findBlockInfoByToken(token.value, which)
          if (blockInfo === null) {
            //
            // block was not found, this could have been a block from an older file
            // format where the block was removed, skip the block data and try to continue
            //
            const dataSize = xfer.beginBlock()
            xfer.skip(dataSize)

            // continue with while loop reading block tokens
            continue
          }

          // read block start
          xfer.beginBlock()

          // parse this data
          xfer.xferSnapshot(blockInfo.snapshot)

          // read block end
          xfer.endBlock()
        }
      }
    }
  }

  /** Add a snapshot to the post process list for later */
  addPostProcessSnapshot(snapshot: Snapshot | null): void {
    // sanity
    if (snapshot === null) return

    // add to the list
    this.m_snapshotPostProcessList.push(snapshot)
  }

  /** Post process entry point after all game data has been xferd from disk */
  gameStatePostProcessLoad(): void {
    // post process each snapshot that registered with us
    for (const snapshot of this.m_snapshotPostProcessList) snapshot.loadPostProcess()

    // clear the snapshot post process list as we are now done with it
    this.m_snapshotPostProcessList.length = 0

    // evil... must ensure this is updated prior to the script engine running the first time.
    G.ThePartitionManager!.update()
  }

  /**
   * Xfer method for the game state itself
   * Version Info:
   * 1: Initial version
   * 2: Added save file type and mission map name (regular save vs automatic mission save)
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // get structure for our current game info
    const saveGameInfo = this.getSaveGameInfo()

    // version 2
    if (version.value >= 2) {
      // file type
      xfer.xferUser_Ref(refTo(saveGameInfo, 'saveFileType') as Ref<number>, XferType.Enum)

      // mission map name
      xfer.xferAsciiString(refTo(saveGameInfo, 'missionMapName'))
    }

    // current system time
    const systemTime = new SYSTEMTIME()
    GetLocalTime(systemTime)

    // date and time
    const date = saveGameInfo.date
    date.year = systemTime.wYear
    xfer.xferUnsignedShort(refTo(date, 'year'))
    date.month = systemTime.wMonth
    xfer.xferUnsignedShort(refTo(date, 'month'))
    date.day = systemTime.wDay
    xfer.xferUnsignedShort(refTo(date, 'day'))
    date.dayOfWeek = systemTime.wDayOfWeek
    xfer.xferUnsignedShort(refTo(date, 'dayOfWeek'))
    date.hour = systemTime.wHour
    xfer.xferUnsignedShort(refTo(date, 'hour'))
    date.minute = systemTime.wMinute
    xfer.xferUnsignedShort(refTo(date, 'minute'))
    date.second = systemTime.wSecond
    xfer.xferUnsignedShort(refTo(date, 'second'))
    date.milliseconds = systemTime.wMilliseconds
    xfer.xferUnsignedShort(refTo(date, 'milliseconds'))

    // user description
    xfer.xferUnicodeString(refTo(saveGameInfo, 'description'))

    const exists = ref(false)
    const dict = MapObject.getWorldDict()
    if (dict) saveGameInfo.mapLabel = dict.getAsciiString(TheKey_mapName.key(), exists)

    // if no label was found, we'll use the map name (just filename, no directory info)
    if (!exists.value || saveGameInfo.mapLabel === '') {
      const mapName = G.TheWritableGlobalData!.m_mapName
      saveGameInfo.mapLabel = mapName.slice(mapName.lastIndexOf('\\') + 1)
    }

    // xfer map label
    xfer.xferAsciiString(refTo(saveGameInfo, 'mapLabel'))

    // campaign info
    const campaign: Campaign | null = G.TheCampaignManager!.getCurrentCampaign()
    if (campaign) {
      // campaign side
      saveGameInfo.campaignSide = campaign.m_name
      xfer.xferAsciiString(refTo(saveGameInfo, 'campaignSide'))

      // campaign mission number
      saveGameInfo.missionNumber = G.TheCampaignManager!.getCurrentMissionNumber()
      xfer.xferInt(refTo(saveGameInfo, 'missionNumber'))
    } else {
      // write empty campaign side
      saveGameInfo.campaignSide = ''
      xfer.xferAsciiString(refTo(saveGameInfo, 'campaignSide'))

      // invalid mission number
      saveGameInfo.missionNumber = CampaignManager_INVALID_MISSION_NUMBER
      xfer.xferInt(refTo(saveGameInfo, 'missionNumber'))
    }
  }
}
