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

// Translated to TypeScript and changed: Recorder.cpp, Recorder.h.

import { Clock, Coord3D, CopyFile, type File, File_access, File_seekMode, fileOfGame, G, GAME_NONE, GAME_REPLAY, GAME_SHELL, GAME_SINGLE_PLAYER, GameDifficulty, GameInfo, GameInfoToAsciiString, GameMessage, GameMessageArgumentDataType, type GameMessageArgumentType, GameMessageParser, GameMessage_Type, GameSlot, GetGameLogicRandomSeed, GetLocalTime, ICoord2D, IRegion2D, InitRandom, LANRoomFile, MAX_SLOTS, MOST, NAMEKEY, ParseAsciiStringToGameInfo, PlayedBy, isCrew, isSameEngine, RTS, RecorderModeType, SYSTEMTIME, SubsystemInterface, XferDisk, winnersOf } from './all.ts'

/** Variables of Recorder.cpp. A replay sets the interval from its file. */
export const RecorderFile = { REPLAY_CRC_INTERVAL: 100 }

const replayExtention = '.rep'
const lastReplayFileName = '00000000' // a name the user is unlikely to ever type, but won't cause panic & confusion

// The head of a recording. time_t has 32 bits.
const startTimeOffset = 6
const endTimeOffset = startTimeOffset + 4
const framesOffset = endTimeOffset + 4
const desyncOffset = framesOffset + 4

/** The -1 of m_nextFrame, which is unsigned. */
const NO_FRAME = 0xffffffff

// The C++ opens its files with fopen(). Here they come from TheFileSystem, as in the reference.
const bytes = new Uint8Array(4)
const view = new DataView(bytes.buffer)

const writeByte = (file: File, value: number): void => {
  bytes[0] = value
  file.write(bytes, 1)
}
const writeShort = (file: File, value: number): void => {
  view.setUint16(0, value, true)
  file.write(bytes, 2)
}
const writeInt = (file: File, value: number): void => {
  view.setInt32(0, value, true)
  file.write(bytes, 4)
}
const writeReal = (file: File, value: number): void => {
  view.setFloat32(0, value, true)
  file.write(bytes, 4)
}
const writeAsciiString = (file: File, s: string): void => {
  for (let i = 0; i < s.length; ++i) writeByte(file, s.charCodeAt(i))
  writeByte(file, 0)
}
const writeUnicodeString = (file: File, s: string): void => {
  for (let i = 0; i < s.length; ++i) writeShort(file, s.charCodeAt(i))
  writeShort(file, 0)
}

// At the end of the file a variable keeps what it had, which is the second argument.
const readByte = (file: File, value = 0): number => {
  bytes[0] = value
  file.read(bytes, 1)
  return bytes[0]
}
const readShort = (file: File): number => {
  view.setUint16(0, 0, true)
  file.read(bytes, 2)
  return view.getUint16(0, true)
}
const readInt = (file: File, value = 0): number => {
  view.setInt32(0, value, true)
  file.read(bytes, 4)
  return view.getInt32(0, true)
}
const readUnsignedInt = (file: File): number => readInt(file) >>> 0
const readReal = (file: File): number => {
  view.setFloat32(0, 0, true)
  file.read(bytes, 4)
  return view.getFloat32(0, true)
}

/** Moves to a place in the head, writes there, and moves back to the end. */
function writeAtOffset(file: File, offset: number, write: (file: File, value: number) => void, value: number): void {
  const fileSize = file.position()
  if (file.seek(offset, File_seekMode.START) === offset) write(file, value)
  file.seek(fileSize, File_seekMode.START)
}

const SYSTEMTIME_FIELDS = ['wYear', 'wMonth', 'wDayOfWeek', 'wDay', 'wHour', 'wMinute', 'wSecond', 'wMilliseconds'] as const

const time = (): number => Math.floor(Clock.now().getTime() / 1000)

/** When it was, who played, and who has won if that is known. */
function keptName(time: SYSTEMTIME, game: GameInfo): string {
  const [month, day, hour, minute] = [time.wMonth, time.wDay, time.wHour, time.wMinute].map(part => String(part).padStart(2, '0'))
  const winners = winnersOf(game)
  const names = Array.from({ length: MAX_SLOTS }, (_, i) => game.getConstSlot(i)!).filter(slot => slot.isHuman()).map(slot => slot.getName() + (winners.includes(slot.getName()) ? ' (won)' : ''))
  return `${time.wYear}-${month}-${day} ${hour}.${minute} ${names.join(', ').replace(/[<>"/\\|?*]/g, '_')}`
}

/** Information about the replay game and the contents of its slot list for reconstructing multiplayer games. */
export class ReplayGameInfo extends GameInfo {
  m_ReplaySlot: GameSlot[] = Array.from({ length: MAX_SLOTS }, () => new GameSlot())

  constructor() {
    super()
    for (let i = 0; i < MAX_SLOTS; ++i) this.setSlotPointer(i, this.m_ReplaySlot[i]!)
  }
}

export class CRCInfo {
  m_sawCRCMismatch: boolean = false
  m_data: number[] = []
  m_localPlayer: number = 0xffffffff

  addCRC(val: number): void {
    this.m_data.push(val)
  }

  readCRC(): number {
    if (this.m_data.length === 0) return 0
    return this.m_data.shift()!
  }

  setLocalPlayer(index: number): void {
    this.m_localPlayer = index >>> 0
  }

  getLocalPlayer(): number {
    return this.m_localPlayer
  }

  setSawCRCMismatch(): void {
    this.m_sawCRCMismatch = true
  }

  sawCRCMismatch(): boolean {
    return this.m_sawCRCMismatch
  }
}

/** Info relating to a replay */
export class RecorderClass_ReplayHeader {
  filename: string = ''
  forPlayback: boolean = false
  replayName: string = ''
  timeVal: SYSTEMTIME = new SYSTEMTIME()
  versionString: string = ''
  versionTimeString: string = ''
  versionNumber: number = 0
  exeCRC: number = 0
  iniCRC: number = 0
  startTime: number = 0
  endTime: number = 0
  frameDuration: number = 0
  quitEarly: boolean = false
  desyncGame: boolean = false
  playerDiscons: boolean[] = Array.from({ length: MAX_SLOTS }, () => false)
  gameOptions: string = ''
  localPlayerIndex: number = 0
}

// appendNextCommand's arguments, which GameMessage copies.
const loc = new Coord3D()
const pixel = new ICoord2D()
const reg = new IRegion2D()

export class RecorderClass extends SubsystemInterface {
  m_crcInfo: CRCInfo | null = null
  m_file: File | null = null
  m_fileName: string = ''
  m_mode: RecorderModeType = RecorderModeType.RECORDERMODETYPE_RECORD
  /** valid during playback only */
  m_currentReplayFilename: string = ''
  /** Ours: a game against others, whose recording stays under a name of its own. The next game would write over it. */
  m_keptGame: { began: SYSTEMTIME; info: GameInfo } | null = null
  /** Ours: this machine has come in the middle of that game and goes on from the state of another one, so the orders before it stand in no recording of its own. */
  m_lacks: boolean = false
  m_gameInfo: ReplayGameInfo = new ReplayGameInfo()
  m_doingAnalysis: boolean = false
  /** valid in replays: a recording resets it when it starts */
  m_originalGameMode: number = GAME_NONE
  /** The frame that the next message is to be executed on. NO_FRAME when there is none. */
  m_nextFrame: number = 0

  constructor() {
    super()
    this.init() // just for the heck of it.
  }

  logGameStart(options: string): void {
    if (!this.m_file) return

    // save off start time
    writeAtOffset(this.m_file, startTimeOffset, writeInt, time())
  }

  /** save off desync status */
  logCRCMismatch(): void {
    if (this.m_file) writeAtOffset(this.m_file, desyncOffset, writeByte, 1)
  }

  logGameEnd(): void {
    if (!this.m_file) return

    const t = time()
    const duration = G.TheGameLogic!.getFrame()
    // save off end time
    writeAtOffset(this.m_file, endTimeOffset, writeInt, t)
    // save off duration
    writeAtOffset(this.m_file, framesOffset, writeInt, duration)
  }

  /**
   * The recorder will record by default since every game will be recorded.
   * Obviously a game that is being played back will not be recorded.
   * Since the playback is done through a special interface, that interface
   * will set the recorder mode to RECORDERMODETYPE_PLAYBACK.
   */
  override init(): void {
    this.m_originalGameMode = GAME_NONE
    this.m_mode = RecorderModeType.RECORDERMODETYPE_NONE
    this.m_file = null
    this.m_fileName = ''
    this.m_gameInfo.clearSlotList()
    this.m_gameInfo.reset()
    if (G.TheWritableGlobalData!.m_pendingFile === '') this.m_gameInfo.setMap(G.TheWritableGlobalData!.m_mapName)
    else this.m_gameInfo.setMap(G.TheWritableGlobalData!.m_pendingFile)
    this.m_gameInfo.setSeed(GetGameLogicRandomSeed())
    this.m_doingAnalysis = false
  }

  /** Reset the recorder to the "initialized state." */
  override reset(): void {
    if (this.m_file !== null) {
      this.m_file.close()
      this.m_file = null
    }
    this.m_fileName = ''

    this.init()
  }

  /** Do the update for this frame. */
  override update(): void {
    if (this.m_mode === RecorderModeType.RECORDERMODETYPE_RECORD || this.m_mode === RecorderModeType.RECORDERMODETYPE_NONE) {
      this.updateRecord()
    } else if (this.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK) {
      this.updatePlayback()
    }
  }

  /** Do the update for the next frame of this playback. */
  updatePlayback(): void {
    // Remove any bad commands that have been inserted by the local user that shouldn't be executed during playback.
    // The return is the reference's repair: the original appends the commands of frame 0 behind MSG_NEW_GAME, so that they run before the map is
    // loaded. In the game that was recorded they ran after it.
    if (this.cullBadCommands()) return

    if (this.m_nextFrame === NO_FRAME) {
      // This is reached if there are no more commands to be executed.
      return
    }
    let curFrame = G.TheGameLogic!.getFrame()
    if (this.m_doingAnalysis) curFrame = this.m_nextFrame

    // While there are commands to be queued up for this frame, do it.
    while (this.m_nextFrame === curFrame) {
      this.appendNextCommand() // append the next command to TheCommandQueue
      this.readNextFrame() // Read the next command's frame number for playback.
    }
  }

  /**
   * Stop the currently running playback. This is probably due either to the user exiting out of the playback or
   * reaching the end of the playback file.
   */
  stopPlayback(): void {
    if (this.m_file !== null) {
      this.m_file.close()
      this.m_file = null
    }
    this.m_fileName = ''
    if (!this.m_doingAnalysis) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
  }

  /** Update function for recording a game. Basically all the pertinent logic commands for this frame are written out to a file. */
  updateRecord(): void {
    let needFlush = false
    let msg = G.TheCommandList!.getFirstMessage()
    while (msg !== null) {
      if (
        msg.getType() === GameMessage_Type.MSG_NEW_GAME &&
        msg.getArgument(0)!.integer !== GAME_SHELL &&
        ((RTS.GENERALS && !isCrew()) || msg.getArgument(0)!.integer !== GAME_SINGLE_PLAYER) && // Due to the massive amount of scripts that use <local player> in GC and single player, replays have been cut for them.
        msg.getArgument(0)!.integer !== GAME_NONE
      ) {
        this.m_originalGameMode = msg.getArgument(0)!.integer
        let diff: GameDifficulty = GameDifficulty.DIFFICULTY_NORMAL
        if (msg.getArgumentCount() >= 2) diff = msg.getArgument(1)!.integer as GameDifficulty
        let rankPoints = 0
        if (msg.getArgumentCount() >= 3) rankPoints = msg.getArgument(2)!.integer
        let maxFPS = 0
        if (msg.getArgumentCount() >= 4) maxFPS = msg.getArgument(3)!.integer

        this.startRecording(diff, this.m_originalGameMode, rankPoints, maxFPS)
      } else if (msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) {
        if (this.m_file !== null) this.stopRecording()
        this.m_fileName = ''
      } else {
        if (this.m_file !== null) {
          if (msg.getType() > GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && msg.getType() < GameMessage_Type.MSG_END_NETWORK_MESSAGES) {
            // Only write the important messages to the file.
            this.writeToFile(msg)
            needFlush = true
          }
        }
      }
      msg = msg.next()
    }
    if (needFlush) this.m_file?.flush()
  }

  /**
   * Start a new file for recording. This will always overwrite the "LastReplay.rep" file with the new one.
   * So don't call this unless you really mean it.
   */
  startRecording(diff: GameDifficulty, originalGameMode: number, rankPoints: number, maxFPS: number): void {
    this.reset()

    this.m_mode = RecorderModeType.RECORDERMODETYPE_RECORD

    let filepath = this.getReplayDir()

    // We have to make sure the replay dir exists.
    G.TheFileSystem!.createDirectory(filepath)

    this.m_fileName = this.getLastReplayFileName()
    this.m_fileName += this.getReplayExtention()
    filepath += this.m_fileName
    const file = G.TheFileSystem!.openFile(filepath, File_access.WRITE | File_access.CREATE | File_access.BINARY)
    this.m_file = file
    if (file === null) return
    for (const c of 'GENREP') writeByte(file, c.charCodeAt(0))

    //
    // save space for stats to be filled in.
    //
    writeInt(file, 0) // reserve space for start time
    writeInt(file, 0) // reserve space for end time

    writeInt(file, 0) // reserve space for duration in frames

    writeByte(file, 0) // reserve space for flag (true if we desync)
    writeByte(file, 0) // reserve space for flag (true if we quit early)
    for (let i = 0; i < MAX_SLOTS; ++i) writeByte(file, 0) // reserve space for flag (true if player i disconnects)

    // Print out the name of the replay.
    writeUnicodeString(file, G.TheGameText!.fetch('GUI:LastReplay'))

    // Date and Time
    const systemTime = new SYSTEMTIME()
    GetLocalTime(systemTime)
    for (const field of SYSTEMTIME_FIELDS) writeShort(file, systemTime[field])

    // write out version info
    const versionString = G.TheVersion!.getUnicodeVersion()
    const versionTimeString = G.TheVersion!.getUnicodeBuildTime()
    const versionNumber = G.TheVersion!.getVersionNumber()
    writeUnicodeString(file, versionString)
    writeUnicodeString(file, versionTimeString)
    writeInt(file, versionNumber)
    writeInt(file, G.TheWritableGlobalData!.m_exeCRC)
    writeInt(file, G.TheWritableGlobalData!.m_iniCRC)

    // Write the slot list. Of a game in a room the room has said who plays it.
    if (!G.TheNetwork) (G.TheSkirmishGameInfo ?? this.m_gameInfo).setEngine(PlayedBy.leavesMissions && this.m_originalGameMode === GAME_SINGLE_PLAYER ? '' : PlayedBy.engine)
    let theSlotList: string
    let localIndex = -1
    if (G.TheNetwork) {
      theSlotList = GameInfoToAsciiString(G.TheNetwork.getGameInfo())
      localIndex = G.TheNetwork.getLocalPlayerID()
      this.m_keptGame = { began: systemTime, info: G.TheNetwork.getGameInfo() }
      this.m_lacks = false
    } else if (G.TheSkirmishGameInfo) {
      G.TheSkirmishGameInfo.setCRCInterval(RecorderFile.REPLAY_CRC_INTERVAL)
      theSlotList = GameInfoToAsciiString(G.TheSkirmishGameInfo)
      localIndex = 0
    } else {
      // single player. format the generic (empty) slotlist
      this.m_gameInfo.setCRCInterval(RecorderFile.REPLAY_CRC_INTERVAL)
      theSlotList = GameInfoToAsciiString(this.m_gameInfo)
    }
    this.logGameStart(theSlotList)

    // write slot list (starting spots, color, alliances, etc
    writeAsciiString(file, theSlotList)
    writeAsciiString(file, String(localIndex))

    // Write the game difficulty.
    writeInt(file, diff)

    // Write original game mode
    writeInt(file, originalGameMode)

    // Write rank points to add at game start
    writeInt(file, rankPoints)

    // Write maxFPS chosen
    writeInt(file, maxFPS)
  }

  /** This will stop the current recording session and close the file. This should always be called at the end of every game. */
  stopRecording(): void {
    this.logGameEnd()
    if (this.m_file !== null) {
      this.writeEnd()
      this.m_file.close()
      this.m_file = null
      if (this.m_keptGame) {
        const name = this.getReplayDir() + keptName(this.m_keptGame.began, this.m_keptGame.info)
        if (this.m_lacks) {
          XferDisk.files.delete(this.getReplayDir() + this.m_fileName)
          LANRoomFile.recordedByOthers?.(name + replayExtention)
        } else {
          for (let count = 1; !CopyFile(this.getReplayDir() + this.m_fileName, `${name}${count > 1 ? ` ${count}` : ''}${replayExtention}`, true) && count < 10;) ++count
          LANRoomFile.recorded?.(this.getReplayDir() + this.m_fileName, winnersOf(this.m_keptGame.info))
        }
      }
    }
    this.m_fileName = ''
    this.m_keptGame = null
  }

  /** The game is decided. Many close the page now and never come to its end. */
  recordedSoFar(): void {
    if (this.m_file === null || !this.m_keptGame || this.m_lacks) return
    this.logGameEnd()
    const next = this.m_file.position()
    this.writeEnd()
    this.m_file.flush()
    LANRoomFile.recorded?.(this.getReplayDir() + this.m_fileName, winnersOf(this.m_keptGame.info))
    this.m_file.seek(next, File_seekMode.START) // If the game goes on the next order takes the place of this end.
  }

  /** In the C++ only whoever has left the game has written that, and any other recording ends with its last order: nobody who plays it sees how the game went on. */
  private writeEnd(): void { this.writeToFile(new GameMessage(GameMessage_Type.MSG_CLEAR_GAME_DATA)) }

  /** Write this game message to the record file. This also writes the game message's execution frame. */
  writeToFile(msg: GameMessage): void {
    const file = this.m_file!
    // Write the frame number for this command.
    writeInt(file, G.TheGameLogic!.getFrame())

    // Write the command type
    writeInt(file, msg.getType())

    // Write the player index
    writeInt(file, msg.getPlayerIndex())

    const parser = new GameMessageParser(msg)
    writeByte(file, parser.getNumTypes())

    let argType = parser.getFirstArgumentType()
    while (argType !== null) {
      writeByte(file, argType.getType())
      writeByte(file, argType.getArgCount())

      argType = argType.getNext()
    }

    const numArgs = msg.getArgumentCount()
    for (let i = 0; i < numArgs; ++i) this.writeArgument(msg.getArgumentDataType(i), msg.getArgument(i)!)

    parser.destroy()
  }

  writeArgument(type: GameMessageArgumentDataType, arg: GameMessageArgumentType): void {
    const file = this.m_file!
    if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_INTEGER) {
      writeInt(file, arg.integer)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_REAL) {
      writeReal(file, arg.real)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_BOOLEAN) {
      writeByte(file, arg.boolean ? 1 : 0)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_OBJECTID) {
      writeInt(file, arg.objectID)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_DRAWABLEID) {
      writeInt(file, arg.drawableID)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_TEAMID) {
      writeInt(file, arg.teamID)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_LOCATION) {
      writeReal(file, arg.location.x)
      writeReal(file, arg.location.y)
      writeReal(file, arg.location.z)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXEL) {
      writeInt(file, arg.pixel.x)
      writeInt(file, arg.pixel.y)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXELREGION) {
      writeInt(file, arg.pixelRegion.lo.x)
      writeInt(file, arg.pixelRegion.lo.y)
      writeInt(file, arg.pixelRegion.hi.x)
      writeInt(file, arg.pixelRegion.hi.y)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_TIMESTAMP) {
      writeInt(file, arg.timestamp)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_WIDECHAR) {
      writeShort(file, arg.wChar)
    }
  }

  /** Read in a replay header, for (1) populating a replay listbox or (2) starting playback. In case (2), set m_file. */
  readReplayHeader(header: RecorderClass_ReplayHeader): boolean {
    const filepath = this.getReplayDir() + header.filename
    const file = G.TheFileSystem!.openFile(filepath, File_access.READ | File_access.BINARY)
    this.m_file = file
    if (file === null) return false

    // Read the GENREP header.
    let genrep = ''
    for (let i = 0; i < 6; ++i) genrep += String.fromCharCode(readByte(file))
    if (genrep !== 'GENREP') {
      file.close()
      this.m_file = null
      return false
    }

    // read in some stats
    header.startTime = readInt(file)
    header.endTime = readInt(file)

    header.frameDuration = readUnsignedInt(file)

    header.desyncGame = readByte(file) !== 0
    header.quitEarly = readByte(file) !== 0
    for (let i = 0; i < MAX_SLOTS; ++i) header.playerDiscons[i] = readByte(file) !== 0

    // Read the Replay Name. We don't actually do anything with it. Oh well.
    header.replayName = this.readUnicodeString()

    // Read the date and time. We don't really do anything with this either. Oh well.
    for (const field of SYSTEMTIME_FIELDS) header.timeVal[field] = readShort(file)

    // Read in the Version info
    header.versionString = this.readUnicodeString()
    header.versionTimeString = this.readUnicodeString()
    header.versionNumber = readUnsignedInt(file)
    header.exeCRC = readUnsignedInt(file)
    header.iniCRC = readUnsignedInt(file)

    // Read in the GameInfo
    header.gameOptions = this.readAsciiString(MOST.list + 1024)
    this.m_gameInfo.reset()
    this.m_gameInfo.enterGame()
    if (!ParseAsciiStringToGameInfo(this.m_gameInfo, header.gameOptions)) {
      file.close()
      this.m_file = null
      return false
    }
    this.m_gameInfo.startGame(0)

    const playerIndex = this.readAsciiString()
    header.localPlayerIndex = parseInt(playerIndex, 10) | 0
    if (header.localPlayerIndex < -1 || header.localPlayerIndex >= MAX_SLOTS) {
      this.m_gameInfo.endGame()
      this.m_gameInfo.reset()
      file.close()
      this.m_file = null
      return false
    }
    if (header.localPlayerIndex >= 0) {
      const localIP = this.m_gameInfo.getSlot(header.localPlayerIndex)!.getIP()
      this.m_gameInfo.setLocalIP(localIP)
    }

    if (!header.forPlayback) {
      this.m_gameInfo.endGame()
      this.m_gameInfo.reset()
      file.close()
      this.m_file = null
    }
    return true
  }

  getCurrentReplayFilename(): string {
    if (this.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK) return this.m_currentReplayFilename
    return ''
  }

  /** During playback the game's own checksum of a frame comes first (fromPlayback) and waits for the one in the file. */
  handleCRCMessage(newCRC: number, playerIndex: number, fromPlayback: boolean): void {
    const crcInfo = this.m_crcInfo!
    if (fromPlayback) {
      crcInfo.addCRC(newCRC)
      return
    }

    const localPlayerIndex = crcInfo.getLocalPlayer() | 0
    let samePlayer = false
    const playerName = `player${localPlayerIndex}`
    const p = G.ThePlayerList!.getNthPlayer(playerIndex)
    if (!p || p.getPlayerNameKey() === NAMEKEY(playerName)) samePlayer = true
    if (samePlayer || localPlayerIndex < 0) {
      const playbackCRC = crcInfo.readCRC()
      // The C++ says no more about it: its message to the player was taken out in patch 1.01.
      if (G.TheGameLogic!.getFrame() > 0 && newCRC !== playbackCRC && !crcInfo.sawCRCMismatch()) crcInfo.setSawCRCMismatch()
    }
  }

  /** Whether the file is from another version of the game. The C++'s comment says the opposite. 'engine': it cannot be played here at all. */
  /**
   * Not in the C++: whether the head says that the program of 2005 has written it, Zero Hour 1.04 as it was sold, with the rules that are here. It calculated with other last bits, so that the game of such a recording is another one here after
   * some seconds. A page may have an engine that calculates as it did (docs/compared.md).
   */
  isOfSoldProgram(filename: string): boolean {
    const header = new RecorderClass_ReplayHeader()
    header.filename = filename
    return !RTS.GENERALS && this.readReplayHeader(header) && header.versionNumber === G.TheVersion!.getVersionNumber() && /\b2005\b/.test(header.versionTimeString)
      && header.iniCRC === G.TheWritableGlobalData!.m_iniCRC
  }

  testVersionPlayback(filename: string): boolean | 'engine' {
    const header = new RecorderClass_ReplayHeader()
    header.forPlayback = true
    header.filename = filename
    const success = this.readReplayHeader(header)
    if (!success) return false
    const versionStringDiff = header.versionString !== G.TheVersion!.getUnicodeVersion()
    const versionTimeStringDiff = header.versionTimeString !== G.TheVersion!.getUnicodeBuildTime()
    const versionNumberDiff = header.versionNumber !== G.TheVersion!.getVersionNumber()
    const exeCRCDiff = header.exeCRC !== G.TheWritableGlobalData!.m_exeCRC
    // Not in the C++: this engine is on every page, and the one in Rust plays none of its recordings otherwise than it did. But a recording of that one is nothing for a page that has it not.
    const engine = this.m_gameInfo.getEngine()
    if (engine !== '' && !isSameEngine(engine, PlayedBy.engine)) return 'engine'
    const exeDifferent = (engine !== '' && engine !== PlayedBy.engine) || versionStringDiff || versionTimeStringDiff || versionNumberDiff || exeCRCDiff
    const iniDifferent = header.iniCRC !== G.TheWritableGlobalData!.m_iniCRC

    if (exeDifferent || iniDifferent) return true
    return false
  }

  /** Start playback of the file. Return true or false depending on if the file is a valid replay file or not. */
  playbackFile(filename: string): boolean {
    if (!this.m_doingAnalysis) {
      if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData()
    }

    const header = new RecorderClass_ReplayHeader()
    header.forPlayback = true
    header.filename = filename
    const success = this.readReplayHeader(header)
    if (!success) return false

    // The original does this first, and reads from no file in the next frame when the file could not be opened.
    this.m_mode = RecorderModeType.RECORDERMODETYPE_PLAYBACK

    const file = this.m_file!
    // Not in the C++: one of our maps may have another file by now than the one that was played on.
    const map = fileOfGame(this.m_gameInfo.getMap(), this.m_gameInfo.getMapCRC(), header.startTime)
    if (map !== this.m_gameInfo.getMap()) {
      G.TheMapCache!.loadOldMap(map)
      this.m_gameInfo.setMap(map)
    }
    G.TheWritableGlobalData!.m_pendingFile = this.m_gameInfo.getMap()

    this.m_crcInfo = new CRCInfo()
    this.m_crcInfo.setLocalPlayer(header.localPlayerIndex)
    RecorderFile.REPLAY_CRC_INTERVAL = this.m_gameInfo.getCRCInterval()

    const difficulty = readInt(file)

    this.m_originalGameMode = readInt(file, this.m_originalGameMode)

    const rankPoints = readInt(file)

    const maxFPS = readInt(file)

    this.readNextFrame()

    // send a message to the logic for a new game
    if (!this.m_doingAnalysis) {
      const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)!
      msg.appendIntegerArgument(GAME_REPLAY)
      msg.appendIntegerArgument(difficulty)
      msg.appendIntegerArgument(rankPoints)
      if (maxFPS !== 0) msg.appendIntegerArgument(maxFPS)
      InitRandom(this.m_gameInfo.getSeed())
    }

    this.m_currentReplayFilename = filename
    return true
  }

  /** Read a unicode string from the current file position. The string is assumed to be 0-terminated, and is cut off at 1023 characters. */
  readUnicodeString(): string {
    let str = ''
    for (let index = 0; index <= 1024; ++index) {
      const c = readShort(this.m_file!)
      if (c === 0) break
      str += String.fromCharCode(c)
    }
    return str.slice(0, 1023)
  }

  /** Read an ascii string from the current file position. The string is assumed to be 0-terminated, and is cut off at 1023 characters. */
  /** `most` is the original's, and its settings are never so long. Ours are when a balance set stands in them. */
  readAsciiString(most = 1024): string {
    let str = ''
    for (let index = 0; index <= most; ++index) {
      const c = readByte(this.m_file!)
      if (c === 0) break
      str += String.fromCharCode(c)
    }
    return str.slice(0, most - 1)
  }

  /**
   * Read the frame number for the next command in the playback file. If the end of the file is reached, the playback
   * is stopped and the next frame is said to be -1.
   */
  readNextFrame(): void {
    const retcode = this.m_file!.read(bytes, 4)
    this.m_nextFrame = view.getUint32(0, true)
    if (retcode !== 4) {
      this.m_nextFrame = NO_FRAME
      this.stopPlayback()
    }
  }

  /** This reads the next command from the replay file and appends it to TheCommandList. */
  appendNextCommand(): void {
    const file = this.m_file!
    const retcode = file.read(bytes, 4)
    if (retcode !== 4) return
    const type = view.getInt32(0, true) as GameMessage_Type

    const msg = new GameMessage(type)

    const playerIndex = readInt(file, -1)
    msg.friend_setPlayerIndex(playerIndex)

    let totalArgs = 0
    const numTypes = readByte(file)

    const parser = new GameMessageParser()
    for (let i = 0; i < numTypes; ++i) {
      const type = readByte(file, GameMessageArgumentDataType.ARGUMENTDATATYPE_UNKNOWN)
      const numArgs = readByte(file)
      parser.addArgType(type as GameMessageArgumentDataType, numArgs)
      totalArgs += numArgs
    }

    let parserArgType = parser.getFirstArgumentType()
    let lasttype: GameMessageArgumentDataType = GameMessageArgumentDataType.ARGUMENTDATATYPE_UNKNOWN
    let argsLeftForType = 0
    if (parserArgType !== null) {
      lasttype = parserArgType.getType()
      argsLeftForType = parserArgType.getArgCount()
    }
    for (let j = 0; j < totalArgs; ++j) {
      this.readArgument(lasttype, msg)

      --argsLeftForType
      if (argsLeftForType === 0) {
        if (parserArgType === null) return

        parserArgType = parserArgType.getNext()
        // parserArgType is allowed to be null here, this is the case if there are no more arguments.
        if (parserArgType !== null) {
          argsLeftForType = parserArgType.getArgCount()
          lasttype = parserArgType.getType()
        }
      }
    }

    // The original appends the message before it reads the arguments.
    if (type !== GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && type !== GameMessage_Type.MSG_CLEAR_GAME_DATA && !this.m_doingAnalysis) {
      G.TheCommandList!.appendMessage(msg)
    } else {
      msg.destroy()
    }

    parser.destroy()
  }

  readArgument(type: GameMessageArgumentDataType, msg: GameMessage): void {
    const file = this.m_file!
    if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_INTEGER) {
      msg.appendIntegerArgument(readInt(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_REAL) {
      msg.appendRealArgument(readReal(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_BOOLEAN) {
      msg.appendBooleanArgument(readByte(file) !== 0)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_OBJECTID) {
      msg.appendObjectIDArgument(readInt(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_DRAWABLEID) {
      msg.appendDrawableIDArgument(readInt(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_TEAMID) {
      msg.appendTeamIDArgument(readUnsignedInt(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_LOCATION) {
      loc.x = readReal(file)
      loc.y = readReal(file)
      loc.z = readReal(file)
      msg.appendLocationArgument(loc)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXEL) {
      pixel.x = readInt(file)
      pixel.y = readInt(file)
      msg.appendPixelArgument(pixel)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_PIXELREGION) {
      reg.lo.x = readInt(file)
      reg.lo.y = readInt(file)
      reg.hi.x = readInt(file)
      reg.hi.y = readInt(file)
      msg.appendPixelRegionArgument(reg)
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_TIMESTAMP) {
      msg.appendTimestampArgument(readUnsignedInt(file))
    } else if (type === GameMessageArgumentDataType.ARGUMENTDATATYPE_WIDECHAR) {
      msg.appendWideCharArgument(readShort(file))
    }
  }

  /**
   * This needs to be called for every frame during playback. Basically it prevents the user from inserting.
   * Returns whether a game begins or ends with these commands, which the reference added.
   */
  cullBadCommands(): boolean {
    if (this.m_doingAnalysis) return false

    let beginsOrEnds = false
    let msg = G.TheCommandList!.getFirstMessage()
    let next: GameMessage | null = null

    while (msg !== null) {
      next = msg.next()
      const type = msg.getType()
      if (type > GameMessage_Type.MSG_BEGIN_NETWORK_MESSAGES && type < GameMessage_Type.MSG_END_NETWORK_MESSAGES && type !== GameMessage_Type.MSG_LOGIC_CRC) {
        msg.destroy()
      } else if (type === GameMessage_Type.MSG_CLEAR_GAME_DATA || type === GameMessage_Type.MSG_NEW_GAME) {
        beginsOrEnds = true
      }

      msg = next
    }
    return beginsOrEnds
  }

  /** returns the directory that holds the replay files. */
  getReplayDir(): string {
    return G.TheWritableGlobalData!.getPath_UserData() + 'Replays\\'
  }

  /** returns the file extention for the replay files. */
  getReplayExtention(): string {
    return replayExtention
  }

  /** returns the file name used for the replay file that is recorded to. */
  getLastReplayFileName(): string {
    return lastReplayFileName
  }

  /** return the current operating mode of TheRecorder. */
  getMode(): RecorderModeType {
    return this.m_mode
  }

  /** Show or Hide the Replay controls */
  initControls(): void {
    const parentReplayControlID = G.TheNameKeyGenerator!.nameToKey('ReplayControl.wnd:ParentReplayControl')
    const parentReplayControl = G.TheWindowManager!.winGetWindowFromId(null, parentReplayControlID)

    const show = this.getMode() !== RecorderModeType.RECORDERMODETYPE_PLAYBACK
    if (parentReplayControl) parentReplayControl.winHide(show) // show the replay control window.
  }

  /** Returns the slot list for playback game start */
  getGameInfo(): GameInfo {
    return this.m_gameInfo
  }

  getGameMode(): number {
    return this.m_originalGameMode
  }

  /** is this a multiplayer game (record OR playback)? */
  isMultiplayer(): boolean {
    if (this.m_mode === RecorderModeType.RECORDERMODETYPE_PLAYBACK) {
      for (let i = 0; i < MAX_SLOTS; ++i) {
        const slot = this.m_gameInfo.getSlot(i)
        if (slot && slot.isOccupied()) return true // slots default to closed for non-networked games
      }
    }
    if (G.TheGameLogic!.getGameMode() === GAME_SINGLE_PLAYER) return false // single player isn't multiplayer.
    if (G.TheGameLogic!.getGameMode() === GAME_SHELL) return false // shell isn't multiplayer.
    if (G.TheNetwork || G.TheSkirmishGameInfo) return true

    return false
  }
}

/** Create a new recorder object. */
export function createRecorder(): RecorderClass {
  return new RecorderClass()
}
