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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameNetwork/NetworkInterface.h. Take this line away when the file is translated.

import { GameInfo, SubsystemInterface, untranslated } from './all.ts'

export class NetworkInterface extends SubsystemInterface {
  override destroy(): void { return untranslated('NetworkInterface::~NetworkInterface') }
  static createNetwork(): NetworkInterface | null { return untranslated('NetworkInterface::createNetwork') }
  override init(): void { return untranslated('NetworkInterface::init = 0') }
  override reset(): void { return untranslated('NetworkInterface::reset = 0') }
  override update(): void { return untranslated('NetworkInterface::update = 0') }
  liteupdate(): void { return untranslated('NetworkInterface::liteupdate = 0') }
  setLocalAddress(ip: number, port: number): void { return untranslated('NetworkInterface::setLocalAddress = 0') }
  isFrameDataReady(): boolean { return untranslated('NetworkInterface::isFrameDataReady = 0') }
  parseUserList(game: GameInfo | null): void { return untranslated('NetworkInterface::parseUserList = 0') }
  startGame(): void { return untranslated('NetworkInterface::startGame = 0') }
  getRunAhead(): number { return untranslated('NetworkInterface::getRunAhead = 0') }
  getFrameRate(): number { return untranslated('NetworkInterface::getFrameRate = 0') }
  getPacketArrivalCushion(): number { return untranslated('NetworkInterface::getPacketArrivalCushion = 0') }
  sendChat(text: string, playerMask: number): void { return untranslated('NetworkInterface::sendChat = 0') }
  sendDisconnectChat(text: string): void { return untranslated('NetworkInterface::sendDisconnectChat = 0') }
  sendFile(path: string, playerMask: number, commandID: number): void { return untranslated('NetworkInterface::sendFile = 0') }
  sendFileAnnounce(path: string, playerMask: number): number { return untranslated('NetworkInterface::sendFileAnnounce = 0') }
  getFileTransferProgress(playerID: number, path: string): number { return untranslated('NetworkInterface::getFileTransferProgress = 0') }
  areAllQueuesEmpty(): boolean { return untranslated('NetworkInterface::areAllQueuesEmpty = 0') }
  quitGame(): void { return untranslated('NetworkInterface::quitGame = 0') }
  selfDestructPlayer(index: number): void { return untranslated('NetworkInterface::selfDestructPlayer = 0') }
  voteForPlayerDisconnect(slot: number): void { return untranslated('NetworkInterface::voteForPlayerDisconnect = 0') }
  isPacketRouter(): boolean { return untranslated('NetworkInterface::isPacketRouter = 0') }
  getIncomingBytesPerSecond(): number { return untranslated('NetworkInterface::getIncomingBytesPerSecond = 0') }
  getIncomingPacketsPerSecond(): number { return untranslated('NetworkInterface::getIncomingPacketsPerSecond = 0') }
  getOutgoingBytesPerSecond(): number { return untranslated('NetworkInterface::getOutgoingBytesPerSecond = 0') }
  getOutgoingPacketsPerSecond(): number { return untranslated('NetworkInterface::getOutgoingPacketsPerSecond = 0') }
  getUnknownBytesPerSecond(): number { return untranslated('NetworkInterface::getUnknownBytesPerSecond = 0') }
  getUnknownPacketsPerSecond(): number { return untranslated('NetworkInterface::getUnknownPacketsPerSecond = 0') }
  updateLoadProgress(percent: number): void { return untranslated('NetworkInterface::updateLoadProgress = 0') }
  loadProgressComplete(): void { return untranslated('NetworkInterface::loadProgressComplete = 0') }
  sendTimeOutGameStart(): void { return untranslated('NetworkInterface::sendTimeOutGameStart = 0') }
  getLocalPlayerID(): number { return untranslated('NetworkInterface::getLocalPlayerID = 0') }
  getPlayerName(playerNum: number): string { return untranslated('NetworkInterface::getPlayerName = 0') }
  getNumPlayers(): number { return untranslated('NetworkInterface::getNumPlayers = 0') }
  getAverageFPS(): number { return untranslated('NetworkInterface::getAverageFPS = 0') }
  getSlotAverageFPS(slot: number): number { return untranslated('NetworkInterface::getSlotAverageFPS = 0') }
  attachTransport(transport: unknown): void { return untranslated('NetworkInterface::attachTransport = 0') }
  initTransport(): void { return untranslated('NetworkInterface::initTransport = 0') }
  sawCRCMismatch(): boolean { return untranslated('NetworkInterface::sawCRCMismatch = 0') }
  setSawCRCMismatch(): void { return untranslated('NetworkInterface::setSawCRCMismatch = 0') }
  isPlayerConnected(playerID: number): boolean { return untranslated('NetworkInterface::isPlayerConnected = 0') }
  notifyOthersOfCurrentFrame(): void { return untranslated('NetworkInterface::notifyOthersOfCurrentFrame = 0') }
  notifyOthersOfNewFrame(frame: number): void { return untranslated('NetworkInterface::notifyOthersOfNewFrame = 0') }
  getExecutionFrame(): number { return untranslated('NetworkInterface::getExecutionFrame = 0') }
  getPingFrame(): number { return untranslated('NetworkInterface::getPingFrame = 0') }
  getPingsSent(): number { return untranslated('NetworkInterface::getPingsSent = 0') }
  getPingsRecieved(): number { return untranslated('NetworkInterface::getPingsRecieved = 0') }
}

export function ClearCommandPacket(frame: number): void { return untranslated('ClearCommandPacket') }

export function GetCommandPacket(): unknown { return untranslated('GetCommandPacket') }

export function ResolveIP(host: string): number { return untranslated('ResolveIP') }
