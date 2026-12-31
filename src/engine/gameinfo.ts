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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameNetwork/GameInfo.h. Take this line away when the file is translated.

import { FirewallHelperClass_tFirewallBehaviorType, Money, SlotState, Snapshot, type UnsignedInt, Xfer, blank, untranslated } from './all.ts'

export class GameSlot {
  m_state: SlotState = 0 as SlotState
  m_isAccepted: boolean = false
  m_hasMap: boolean = false
  m_isMuted: boolean = false
  m_color: number = 0
  m_startPos: number = 0
  m_playerTemplate: number = 0
  m_teamNumber: number = 0
  m_origColor: number = 0
  m_origStartPos: number = 0
  m_origPlayerTemplate: number = 0
  m_name: string = ''
  m_IP: number = 0
  m_port: number = 0
  m_NATBehavior: FirewallHelperClass_tFirewallBehaviorType = 0 as FirewallHelperClass_tFirewallBehaviorType
  m_lastFrameInGame: number = 0
  m_disconnected: boolean = false
  constructor() {  }
  reset(): void { return untranslated('GameSlot::reset') }
  setAccept(): void { return untranslated('GameSlot::setAccept') }
  unAccept(): void { return untranslated('GameSlot::unAccept') }
  isAccepted(): boolean { return untranslated('GameSlot::isAccepted') }
  setMapAvailability(hasMap: boolean): void { return untranslated('GameSlot::setMapAvailability') }
  hasMap(): boolean { return untranslated('GameSlot::hasMap') }
  setState(state: SlotState, name?: string, IP?: number): void { return untranslated('GameSlot::setState') }
  getState(): SlotState { return untranslated('GameSlot::getState') }
  setColor(color: number): void { return untranslated('GameSlot::setColor') }
  getColor(): number { return untranslated('GameSlot::getColor') }
  setStartPos(startPos: number): void { return untranslated('GameSlot::setStartPos') }
  getStartPos(): number { return untranslated('GameSlot::getStartPos') }
  setPlayerTemplate(playerTemplate: number): void { return untranslated('GameSlot::setPlayerTemplate') }
  getPlayerTemplate(): number { return untranslated('GameSlot::getPlayerTemplate') }
  setTeamNumber(teamNumber: number): void { return untranslated('GameSlot::setTeamNumber') }
  getTeamNumber(): number { return untranslated('GameSlot::getTeamNumber') }
  setName(name: string): void { return untranslated('GameSlot::setName') }
  getName(): string { return untranslated('GameSlot::getName') }
  setIP(IP: number): void { return untranslated('GameSlot::setIP') }
  getIP(): number { return untranslated('GameSlot::getIP') }
  setPort(port: number): void { return untranslated('GameSlot::setPort') }
  getPort(): number { return untranslated('GameSlot::getPort') }
  setNATBehavior(NATBehavior: FirewallHelperClass_tFirewallBehaviorType): void { return untranslated('GameSlot::setNATBehavior') }
  getNATBehavior(): FirewallHelperClass_tFirewallBehaviorType { return untranslated('GameSlot::getNATBehavior') }
  saveOffOriginalInfo(): void { return untranslated('GameSlot::saveOffOriginalInfo') }
  getOriginalPlayerTemplate(): number { return untranslated('GameSlot::getOriginalPlayerTemplate') }
  getOriginalColor(): number { return untranslated('GameSlot::getOriginalColor') }
  getOriginalStartPos(): number { return untranslated('GameSlot::getOriginalStartPos') }
  getApparentPlayerTemplate(): number { return untranslated('GameSlot::getApparentPlayerTemplate') }
  getApparentColor(): number { return untranslated('GameSlot::getApparentColor') }
  getApparentStartPos(): number { return untranslated('GameSlot::getApparentStartPos') }
  getApparentPlayerTemplateDisplayName(): string { return untranslated('GameSlot::getApparentPlayerTemplateDisplayName') }
  isHuman(): boolean { return untranslated('GameSlot::isHuman') }
  isOccupied(): boolean { return untranslated('GameSlot::isOccupied') }
  isAI(): boolean { return untranslated('GameSlot::isAI') }
  isPlayer(userName: string): boolean { return untranslated('GameSlot::isPlayer') }
  isPlayer_UnicodeString(userName: string): boolean { return untranslated('GameSlot::isPlayer(UnicodeString)') }
  isPlayer_UnsignedInt(ip: number): boolean { return untranslated('GameSlot::isPlayer(UnsignedInt)') }
  isOpen(): boolean { return untranslated('GameSlot::isOpen') }
  setLastFrameInGame(frame: number): void { return untranslated('GameSlot::setLastFrameInGame') }
  markAsDisconnected(): void { return untranslated('GameSlot::markAsDisconnected') }
  lastFrameInGame(): number { return untranslated('GameSlot::lastFrameInGame') }
  disconnected(): boolean { return untranslated('GameSlot::disconnected') }
  mute(isMuted: boolean): void { return untranslated('GameSlot::mute') }
  isMuted(): boolean { return untranslated('GameSlot::isMuted') }
}

export class GameInfo {
  m_preorderMask: number = 0
  m_crcInterval: number = 0
  m_inGame: boolean = false
  m_inProgress: boolean = false
  m_surrendered: boolean = false
  m_gameID: number = 0
  m_slot: (GameSlot | null)[] = Array.from({ length: 8 }, () => null)
  m_localIP: number = 0
  m_mapName: string = ''
  m_mapCRC: number = 0
  m_mapSize: number = 0
  m_mapMask: number = 0
  m_seed: number = 0
  m_useStats: number = 0
  m_startingCash: Money = blank(() => new Money())
  m_superweaponRestriction: number = 0
  m_oldFactionsOnly: boolean = false
  constructor() {  }
  init(): void { return untranslated('GameInfo::init') }
  reset(): void { return untranslated('GameInfo::reset') }
  clearSlotList(): void { return untranslated('GameInfo::clearSlotList') }
  getNumPlayers(): number { return untranslated('GameInfo::getNumPlayers') }
  getNumNonObserverPlayers(): number { return untranslated('GameInfo::getNumNonObserverPlayers') }
  getMaxPlayers(): number { return untranslated('GameInfo::getMaxPlayers') }
  enterGame(): void { return untranslated('GameInfo::enterGame') }
  leaveGame(): void { return untranslated('GameInfo::leaveGame') }
  startGame(gameID: number): void { return untranslated('GameInfo::startGame') }
  endGame(): void { return untranslated('GameInfo::endGame') }
  getGameID(): number { return untranslated('GameInfo::getGameID') }
  setInGame(): void { return untranslated('GameInfo::setInGame') }
  isInGame(): boolean { return untranslated('GameInfo::isInGame') }
  isGameInProgress(): boolean { return untranslated('GameInfo::isGameInProgress') }
  setGameInProgress(inProgress: boolean): void { return untranslated('GameInfo::setGameInProgress') }
  setSlot(slotNum: number, slotInfo: GameSlot): void { return untranslated('GameInfo::setSlot') }
  getSlot(slotNum: number): GameSlot | null { return untranslated('GameInfo::getSlot') }
  getConstSlot(slotNum: number): GameSlot | null { return untranslated('GameInfo::getConstSlot') }
  amIHost(): boolean { return untranslated('GameInfo::amIHost') }
  getLocalSlotNum(): number { return untranslated('GameInfo::getLocalSlotNum') }
  getSlotNum(userName: string): number { return untranslated('GameInfo::getSlotNum') }
  setMap(mapName: string): void { return untranslated('GameInfo::setMap') }
  setMapCRC(mapCRC: number): void { return untranslated('GameInfo::setMapCRC') }
  setMapSize(mapSize: number): void { return untranslated('GameInfo::setMapSize') }
  setMapContentsMask(mask: number): void { return untranslated('GameInfo::setMapContentsMask') }
  getMap(): string { return untranslated('GameInfo::getMap') }
  getMapCRC(): number { return untranslated('GameInfo::getMapCRC') }
  getMapSize(): number { return untranslated('GameInfo::getMapSize') }
  getMapContentsMask(): number { return untranslated('GameInfo::getMapContentsMask') }
  setSeed(seed: number): void { return untranslated('GameInfo::setSeed') }
  getSeed(): number { return untranslated('GameInfo::getSeed') }
  getUseStats(): number { return untranslated('GameInfo::getUseStats') }
  setUseStats(useStats: number): void { return untranslated('GameInfo::setUseStats') }
  getSuperweaponRestriction(): number { return untranslated('GameInfo::getSuperweaponRestriction') }
  setSuperweaponRestriction(restriction: number): void { return untranslated('GameInfo::setSuperweaponRestriction') }
  getStartingCash(): Money { return untranslated('GameInfo::getStartingCash') }
  setStartingCash(startingCash: Money): void { return untranslated('GameInfo::setStartingCash') }
  setSlotPointer(index: number, slot: GameSlot | null): void { return untranslated('GameInfo::setSlotPointer') }
  setLocalIP(ip: number): void { return untranslated('GameInfo::setLocalIP') }
  getLocalIP(): number { return untranslated('GameInfo::getLocalIP') }
  isColorTaken(colorIdx: number, slotToIgnore?: number): boolean { return untranslated('GameInfo::isColorTaken') }
  isStartPositionTaken(positionIdx: number, slotToIgnore?: number): boolean { return untranslated('GameInfo::isStartPositionTaken') }
  resetAccepted(): void { return untranslated('GameInfo::resetAccepted') }
  resetStartSpots(): void { return untranslated('GameInfo::resetStartSpots') }
  adjustSlotsForMap(): void { return untranslated('GameInfo::adjustSlotsForMap') }
  closeOpenSlots(): void { return untranslated('GameInfo::closeOpenSlots') }
  setCRCInterval(val: number): void { return untranslated('GameInfo::setCRCInterval') }
  getCRCInterval(): number { return untranslated('GameInfo::getCRCInterval') }
  haveWeSurrendered(): boolean { return untranslated('GameInfo::haveWeSurrendered') }
  markAsSurrendered(): void { return untranslated('GameInfo::markAsSurrendered') }
  isSkirmish(): boolean { return untranslated('GameInfo::isSkirmish') }
  isMultiPlayer(): boolean { return untranslated('GameInfo::isMultiPlayer') }
  isSandbox(): boolean { return untranslated('GameInfo::isSandbox') }
  isPlayerPreorder(index: number): boolean { return untranslated('GameInfo::isPlayerPreorder') }
  markPlayerAsPreorder(index: number): void { return untranslated('GameInfo::markPlayerAsPreorder') }
  oldFactionsOnly(): boolean { return untranslated('GameInfo::oldFactionsOnly') }
  setOldFactionsOnly(oldFactionsOnly: boolean): void { return untranslated('GameInfo::setOldFactionsOnly') }
}

export class SkirmishGameInfo extends GameInfo implements Snapshot {
  m_skirmishSlot: (GameSlot)[] = Array.from({ length: 8 }, () => blank(() => new GameSlot()))
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GameInfo>));  }
  crc(xfer: Xfer | null): void { return untranslated('SkirmishGameInfo::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('SkirmishGameInfo::xfer') }
  loadPostProcess(): void { return untranslated('SkirmishGameInfo::loadPostProcess') }
  destroy(): void {}
}

export function GameInfoToAsciiString(game: GameInfo | null): string { return untranslated('GameInfoToAsciiString') }

export function ParseAsciiStringToGameInfo(game: GameInfo | null, options: string): boolean { return untranslated('ParseAsciiStringToGameInfo') }
