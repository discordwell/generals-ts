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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/GhostObject.h. Take this line away when the file is translated.

import { Coord3D, GeometryType, Object, PartitionData, type Ref, Snapshot, Xfer, blank, untranslated } from './all.ts'

export class GhostObject extends Snapshot {
  m_parentObject: Object | null = null
  m_parentGeometryType: GeometryType = 0 as GeometryType
  m_parentGeometryIsSmall: boolean = false
  m_parentGeometryMajorRadius: number = 0
  m_parentGeometryminorRadius: number = 0
  m_parentAngle: number = 0
  m_parentPosition: Coord3D = blank(() => new Coord3D())
  m_partitionData: PartitionData | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('GhostObject::~GhostObject') }
  snapShot(playerIndex: number): void { return untranslated('GhostObject::snapShot = 0') }
  updateParentObject(object: Object | null, mod: PartitionData | null): void { return untranslated('GhostObject::updateParentObject = 0') }
  freeSnapShot(playerIndex: number): void { return untranslated('GhostObject::freeSnapShot = 0') }
  friend_getPartitionData(): PartitionData | null { return untranslated('GhostObject::friend_getPartitionData') }
  getGeometryType(): GeometryType { return untranslated('GhostObject::getGeometryType') }
  getGeometrySmall(): boolean { return untranslated('GhostObject::getGeometrySmall') }
  getGeometryMajorRadius(): number { return untranslated('GhostObject::getGeometryMajorRadius') }
  getGeometryMinorRadius(): number { return untranslated('GhostObject::getGeometryMinorRadius') }
  getParentAngle(): number { return untranslated('GhostObject::getParentAngle') }
  getParentPosition(): Coord3D | null { return untranslated('GhostObject::getParentPosition') }
  override crc(xfer: Xfer | null): void { return untranslated('GhostObject::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GhostObject::xfer') }
  override loadPostProcess(): void { return untranslated('GhostObject::loadPostProcess') }
}

export class GhostObjectManager extends Snapshot {
  m_localPlayer: number = 0
  m_lockGhostObjects: boolean = false
  m_saveLockGhostObjects: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('GhostObjectManager::~GhostObjectManager') }
  reset(): void { return untranslated('GhostObjectManager::reset') }
  addGhostObject(object: Object | null, pd: PartitionData | null): GhostObject | null { return untranslated('GhostObjectManager::addGhostObject') }
  removeGhostObject(mod: GhostObject | null): void { return untranslated('GhostObjectManager::removeGhostObject') }
  setLocalPlayerIndex(index: number): void { return untranslated('GhostObjectManager::setLocalPlayerIndex') }
  getLocalPlayerIndex(): number { return untranslated('GhostObjectManager::getLocalPlayerIndex') }
  updateOrphanedObjects(playerIndexList: Ref<number> | null, numNonLocalPlayers: number): void { return untranslated('GhostObjectManager::updateOrphanedObjects') }
  releasePartitionData(): void { return untranslated('GhostObjectManager::releasePartitionData') }
  restorePartitionData(): void { return untranslated('GhostObjectManager::restorePartitionData') }
  lockGhostObjects(enableLock: boolean): void { return untranslated('GhostObjectManager::lockGhostObjects') }
  saveLockGhostObjects(enableLock: boolean): void { return untranslated('GhostObjectManager::saveLockGhostObjects') }
  override crc(xfer: Xfer | null): void { return untranslated('GhostObjectManager::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('GhostObjectManager::xfer') }
  override loadPostProcess(): void { return untranslated('GhostObjectManager::loadPostProcess') }
}
