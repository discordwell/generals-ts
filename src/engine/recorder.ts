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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Recorder.h. Take this line away when the file is translated.

import { GameDifficulty, GameMessage, GameMessageArgumentDataType, GameMessageArgumentType, RecorderModeType, SubsystemInterface, blank, untranslated } from './all.ts'

export class ReplayGameInfo {
  m_ReplaySlot: (unknown)[] = Array.from({ length: 8 }, () => null)
  constructor() {  }
}

export class RecorderClass extends SubsystemInterface {
  m_crcInfo: unknown = null
  m_file: unknown = null
  m_fileName: string = ''
  m_currentFilePosition: number = 0
  m_mode: RecorderModeType = 0 as RecorderModeType
  m_currentReplayFilename: string = ''
  m_gameInfo: ReplayGameInfo = blank(() => new ReplayGameInfo())
  m_wasDesync: boolean = false
  m_doingAnalysis: boolean = false
  m_originalGameMode: number = 0
  m_nextFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('RecorderClass::~RecorderClass') }
  override init(): void { return untranslated('RecorderClass::init') }
  override reset(): void { return untranslated('RecorderClass::reset') }
  override update(): void { return untranslated('RecorderClass::update') }
  updateRecord(): void { return untranslated('RecorderClass::updateRecord') }
  updatePlayback(): void { return untranslated('RecorderClass::updatePlayback') }
  playbackFile(filename: string): boolean { return untranslated('RecorderClass::playbackFile') }
  testVersionPlayback(filename: string): boolean { return untranslated('RecorderClass::testVersionPlayback') }
  getCurrentReplayFilename(): string { return untranslated('RecorderClass::getCurrentReplayFilename') }
  stopPlayback(): void { return untranslated('RecorderClass::stopPlayback') }
  handleCRCMessage(newCRC: number, playerIndex: number, fromPlayback: boolean): void { return untranslated('RecorderClass::handleCRCMessage') }
  readReplayHeader(header: RecorderClass_ReplayHeader): boolean { return untranslated('RecorderClass::readReplayHeader') }
  getMode(): RecorderModeType { return untranslated('RecorderClass::getMode') }
  initControls(): void { return untranslated('RecorderClass::initControls') }
  getReplayDir(): string { return untranslated('RecorderClass::getReplayDir') }
  getReplayExtention(): string { return untranslated('RecorderClass::getReplayExtention') }
  getLastReplayFileName(): string { return untranslated('RecorderClass::getLastReplayFileName') }
  getGameInfo(): unknown { return untranslated('RecorderClass::getGameInfo') }
  isMultiplayer(): boolean { return untranslated('RecorderClass::isMultiplayer') }
  getGameMode(): number { return untranslated('RecorderClass::getGameMode') }
  logPlayerDisconnect(player: string, slot: number): void { return untranslated('RecorderClass::logPlayerDisconnect') }
  logCRCMismatch(): void { return untranslated('RecorderClass::logCRCMismatch') }
  cleanUpReplayFile(): void { return untranslated('RecorderClass::cleanUpReplayFile') }
  stopRecording(): void { return untranslated('RecorderClass::stopRecording') }
  startRecording(diff: GameDifficulty, originalGameMode: number, rankPoints: number, maxFPS: number): void { return untranslated('RecorderClass::startRecording') }
  writeToFile(msg: GameMessage | null): void { return untranslated('RecorderClass::writeToFile') }
  logGameStart(options: string): void { return untranslated('RecorderClass::logGameStart') }
  logGameEnd(): void { return untranslated('RecorderClass::logGameEnd') }
  readAsciiString(): string { return untranslated('RecorderClass::readAsciiString') }
  readUnicodeString(): string { return untranslated('RecorderClass::readUnicodeString') }
  readNextFrame(): void { return untranslated('RecorderClass::readNextFrame') }
  appendNextCommand(): void { return untranslated('RecorderClass::appendNextCommand') }
  writeArgument(type: GameMessageArgumentDataType, arg: GameMessageArgumentType): void { return untranslated('RecorderClass::writeArgument') }
  readArgument(type: GameMessageArgumentDataType, msg: GameMessage | null): void { return untranslated('RecorderClass::readArgument') }
  cullBadCommands(): void { return untranslated('RecorderClass::cullBadCommands') }
}

export class RecorderClass_ReplayHeader {
  filename: string = ''
  forPlayback: boolean = false
  replayName: string = ''
  timeVal: unknown = null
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
  playerDiscons: (boolean)[] = Array.from({ length: 8 }, () => false)
  gameOptions: string = ''
  localPlayerIndex: number = 0
}

export function createRecorder(): RecorderClass | null { return untranslated('createRecorder') }

/** Variables of Recorder.cpp. A replay sets the interval from its file. */
export const RecorderFile = { REPLAY_CRC_INTERVAL: 100 }
