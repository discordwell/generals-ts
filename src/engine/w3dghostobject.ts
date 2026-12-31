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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameLogic/W3DGhostObject.h. Take this line away when the file is translated.

import { DrawableInfo, GhostObject, GhostObjectManager, Object, PartitionData, type Ref, Xfer, blank, untranslated } from './all.ts'

export class W3DGhostObject extends GhostObject {
  m_parentSnapshots: (unknown)[] = Array.from({ length: 16 }, () => null)
  m_drawableInfo: DrawableInfo = blank(() => new DrawableInfo())
  m_nextSystem: W3DGhostObject | null = null
  m_prevSystem: W3DGhostObject | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GhostObject>));  }
  override destroy(): void { return untranslated('W3DGhostObject::~W3DGhostObject') }
  override snapShot(playerIndex: number): void { return untranslated('W3DGhostObject::snapShot') }
  override updateParentObject(object: Object | null, mod: PartitionData | null): void { return untranslated('W3DGhostObject::updateParentObject') }
  override freeSnapShot(playerIndex: number): void { return untranslated('W3DGhostObject::freeSnapShot') }
  override crc(xfer: Xfer | null): void { return untranslated('W3DGhostObject::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('W3DGhostObject::xfer') }
  override loadPostProcess(): void { return untranslated('W3DGhostObject::loadPostProcess') }
  removeParentObject(): void { return untranslated('W3DGhostObject::removeParentObject') }
  restoreParentObject(): void { return untranslated('W3DGhostObject::restoreParentObject') }
  addToScene(playerIndex: number): void { return untranslated('W3DGhostObject::addToScene') }
  removeFromScene(playerIndex: number): void { return untranslated('W3DGhostObject::removeFromScene') }
  release(): void { return untranslated('W3DGhostObject::release') }
  getShroudStatus(playerIndex: number): void { return untranslated('W3DGhostObject::getShroudStatus') }
  freeAllSnapShots(): void { return untranslated('W3DGhostObject::freeAllSnapShots') }
}

export class W3DGhostObjectManager extends GhostObjectManager {
  m_freeModules: W3DGhostObject | null = null
  m_usedModules: W3DGhostObject | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof GhostObjectManager>));  }
  override destroy(): void { return untranslated('W3DGhostObjectManager::~W3DGhostObjectManager') }
  override reset(): void { return untranslated('W3DGhostObjectManager::reset') }
  override addGhostObject(object: Object | null, pd: PartitionData | null): GhostObject | null { return untranslated('W3DGhostObjectManager::addGhostObject') }
  override removeGhostObject(mod: GhostObject | null): void { return untranslated('W3DGhostObjectManager::removeGhostObject') }
  override setLocalPlayerIndex(index: number): void { return untranslated('W3DGhostObjectManager::setLocalPlayerIndex') }
  override releasePartitionData(): void { return untranslated('W3DGhostObjectManager::releasePartitionData') }
  override restorePartitionData(): void { return untranslated('W3DGhostObjectManager::restorePartitionData') }
  override crc(xfer: Xfer | null): void { return untranslated('W3DGhostObjectManager::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('W3DGhostObjectManager::xfer') }
  override loadPostProcess(): void { return untranslated('W3DGhostObjectManager::loadPostProcess') }
}
