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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Squad.h. Take this line away when the file is translated.

import { AIGroup, Object, ObjectID, Snapshot, Team, Xfer, untranslated } from './all.ts'

export class Squad extends Snapshot {
  m_objectIDs: (ObjectID)[] = []
  m_objectsCached: (Object | null)[] = []
  override destroy(): void { return untranslated('Squad::~Squad') }
  override crc(xfer: Xfer | null): void { return untranslated('Squad::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Squad::xfer') }
  override loadPostProcess(): void { return untranslated('Squad::loadPostProcess') }
  addObject(objectToAdd: Object | null): void { return untranslated('Squad::addObject') }
  addObjectID(objectID: ObjectID): void { return untranslated('Squad::addObjectID') }
  removeObject(objectToRemove: Object | null): void { return untranslated('Squad::removeObject') }
  clearSquad(): void { return untranslated('Squad::clearSquad') }
  getAllObjects(): (Object | null)[] { return untranslated('Squad::getAllObjects') }
  getLiveObjects(): (Object | null)[] { return untranslated('Squad::getLiveObjects') }
  getSizeOfGroup(): number { return untranslated('Squad::getSizeOfGroup') }
  isOnSquad(objToTest: Object | null): boolean { return untranslated('Squad::isOnSquad') }
  squadFromTeam(fromTeam: Team | null, clearSquadFirst: boolean): void { return untranslated('Squad::squadFromTeam') }
  squadFromAIGroup(fromAIGroup: AIGroup | null, clearSquadFirst: boolean): void { return untranslated('Squad::squadFromAIGroup') }
  aiGroupFromSquad(aiGroupToFill: AIGroup | null): void { return untranslated('Squad::aiGroupFromSquad') }
}
