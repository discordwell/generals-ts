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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/PlayerList.h. Take this line away when the file is translated.

import { NameKeyType, Player, type Ref, Snapshot, SubsystemInterface, Team, Xfer, untranslated } from './all.ts'

export class PlayerList extends SubsystemInterface implements Snapshot {
  m_local: Player | null = null
  m_playerCount: number = 0
  m_players: (Player | null)[] = Array.from({ length: 16 }, () => null)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('PlayerList::~PlayerList') }
  override init(): void { return untranslated('PlayerList::init') }
  override reset(): void { return untranslated('PlayerList::reset') }
  override update(): void { return untranslated('PlayerList::update') }
  newGame(): void { return untranslated('PlayerList::newGame') }
  newMap(): void { return untranslated('PlayerList::newMap') }
  teamAboutToBeDeleted(team: Team | null): void { return untranslated('PlayerList::teamAboutToBeDeleted') }
  getPlayerCount(): number { return untranslated('PlayerList::getPlayerCount') }
  getNthPlayer(i: number): Player | null { return untranslated('PlayerList::getNthPlayer') }
  getNeutralPlayer(): Player | null { return untranslated('PlayerList::getNeutralPlayer') }
  findPlayerWithNameKey(key: NameKeyType): Player | null { return untranslated('PlayerList::findPlayerWithNameKey') }
  getLocalPlayer(): Player | null { return untranslated('PlayerList::getLocalPlayer') }
  setLocalPlayer(player: Player | null): void { return untranslated('PlayerList::setLocalPlayer') }
  getPlayerFromMask(mask: number): Player | null { return untranslated('PlayerList::getPlayerFromMask') }
  getEachPlayerFromMask(maskToAdjust: Ref<number>): Player | null { return untranslated('PlayerList::getEachPlayerFromMask') }
  validateTeam(owner: string): Team | null { return untranslated('PlayerList::validateTeam') }
  updateTeamStates(): void { return untranslated('PlayerList::updateTeamStates') }
  getPlayersWithRelationship(srcPlayerIndex: number, allowedRelationships: number): number { return untranslated('PlayerList::getPlayersWithRelationship') }
  crc(xfer: Xfer | null): void { return untranslated('PlayerList::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('PlayerList::xfer') }
  loadPostProcess(): void { return untranslated('PlayerList::loadPostProcess') }
}
