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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameState.h. Take this line away when the file is translated.

import { GameWindow, SaveCode, SaveFileType, SaveLoadLayoutType, Snapshot, SnapshotType, SubsystemInterface, Xfer, blank, untranslated } from './all.ts'

export class SaveDate {
  year: number = 0
  month: number = 0
  day: number = 0
  dayOfWeek: number = 0
  hour: number = 0
  minute: number = 0
  second: number = 0
  milliseconds: number = 0
  constructor() {  }
  isNewerThan(other: SaveDate | null): boolean { return untranslated('SaveDate::isNewerThan') }
}

export class SaveGameInfo {
  saveGameMapName: string = ''
  pristineMapName: string = ''
  mapLabel: string = ''
  date: SaveDate = blank(() => new SaveDate())
  campaignSide: string = ''
  missionNumber: number = 0
  description: string = ''
  saveFileType: SaveFileType = 0 as SaveFileType
  missionMapName: string = ''
  constructor() {  }
  destroy(): void { return untranslated('SaveGameInfo::~SaveGameInfo') }
}

export class AvailableGameInfo {
  filename: string = ''
  saveGameInfo: SaveGameInfo = blank(() => new SaveGameInfo())
  next: AvailableGameInfo | null = null
  prev: AvailableGameInfo | null = null
}

export class GameState extends SubsystemInterface implements Snapshot {
  m_snapshotBlockList: ((GameState_SnapshotBlock)[])[] = Array.from({ length: 3 }, () => [])
  m_gameInfo: SaveGameInfo = blank(() => new SaveGameInfo())
  m_snapshotPostProcessList: (Snapshot | null)[] = []
  m_availableGames: AvailableGameInfo | null = null
  m_isInLoadGame: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameState::~GameState') }
  override init(): void { return untranslated('GameState::init') }
  override reset(): void { return untranslated('GameState::reset') }
  override update(): void { return untranslated('GameState::update') }
  saveGame(filename: string, desc: string, saveType: SaveFileType, which?: SnapshotType): SaveCode { return untranslated('GameState::saveGame') }
  missionSave(): SaveCode { return untranslated('GameState::missionSave') }
  loadGame(gameInfo: AvailableGameInfo): SaveCode { return untranslated('GameState::loadGame') }
  getSaveGameInfo(): SaveGameInfo | null { return untranslated('GameState::getSaveGameInfo') }
  addPostProcessSnapshot(snapshot: Snapshot | null): void { return untranslated('GameState::addPostProcessSnapshot') }
  doesSaveGameExist(filename: string): boolean { return untranslated('GameState::doesSaveGameExist') }
  populateSaveGameListbox(listbox: GameWindow | null, layoutType: SaveLoadLayoutType): void { return untranslated('GameState::populateSaveGameListbox') }
  getSaveGameInfoFromFile(filename: string, saveGameInfo: SaveGameInfo | null): void { return untranslated('GameState::getSaveGameInfoFromFile') }
  friend_xferSaveDataForCRC(xfer: Xfer | null, which: SnapshotType): void { return untranslated('GameState::friend_xferSaveDataForCRC') }
  isInLoadGame(): boolean { return untranslated('GameState::isInLoadGame') }
  setPristineMapName(name: string): void { return untranslated('GameState::setPristineMapName') }
  getPristineMapName(): string { return untranslated('GameState::getPristineMapName') }
  getSaveDirectory(): string { return untranslated('GameState::getSaveDirectory') }
  getFilePathInSaveDirectory(leaf: string): string { return untranslated('GameState::getFilePathInSaveDirectory') }
  isInSaveDirectory(path: string): boolean { return untranslated('GameState::isInSaveDirectory') }
  realMapPathToPortableMapPath(in_: string): string { return untranslated('GameState::realMapPathToPortableMapPath') }
  portableMapPathToRealMapPath(in_: string): string { return untranslated('GameState::portableMapPathToRealMapPath') }
  getMapLeafName(in_: string): string { return untranslated('GameState::getMapLeafName') }
  crc(xfer: Xfer | null): void { return untranslated('GameState::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('GameState::xfer') }
  loadPostProcess(): void { return untranslated('GameState::loadPostProcess') }
  findNextSaveFilename(desc: string): string { return untranslated('GameState::findNextSaveFilename') }
  iterateSaveFiles(callback: ((...args: any[]) => any) | null, userData: void | null): void { return untranslated('GameState::iterateSaveFiles') }
  xferSaveData(xfer: Xfer | null, which: SnapshotType): void { return untranslated('GameState::xferSaveData') }
  gameStatePostProcessLoad(): void { return untranslated('GameState::gameStatePostProcessLoad') }
  clearAvailableGames(): void { return untranslated('GameState::clearAvailableGames') }
  addSnapshotBlock(blockName: string, snapshot: Snapshot | null, which: SnapshotType): void { return untranslated('GameState::addSnapshotBlock') }
  findBlockInfoByToken(token: string, which: SnapshotType): GameState_SnapshotBlock | null { return untranslated('GameState::findBlockInfoByToken') }
}

export class GameState_SnapshotBlock {
  snapshot: Snapshot | null = null
  blockName: string = ''
}

export function getUnicodeTimeBuffer(timeVal: unknown): string { return untranslated('getUnicodeTimeBuffer') }

export function getUnicodeDateBuffer(timeVal: unknown): string { return untranslated('getUnicodeDateBuffer') }
