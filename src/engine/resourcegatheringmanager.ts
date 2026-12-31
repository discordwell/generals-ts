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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ResourceGatheringManager.h. Take this line away when the file is translated.

import { Object, ObjectID, Snapshot, Xfer, untranslated } from './all.ts'

export class ResourceGatheringManager extends Snapshot {
  m_supplyWarehouses: (ObjectID)[] = []
  m_supplyCenters: (ObjectID)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('ResourceGatheringManager::~ResourceGatheringManager') }
  findBestSupplyWarehouse(queryObject: Object | null): Object | null { return untranslated('ResourceGatheringManager::findBestSupplyWarehouse') }
  findBestSupplyCenter(queryObject: Object | null): Object | null { return untranslated('ResourceGatheringManager::findBestSupplyCenter') }
  addSupplyCenter(newCenter: Object | null): void { return untranslated('ResourceGatheringManager::addSupplyCenter') }
  removeSupplyCenter(oldCenter: Object | null): void { return untranslated('ResourceGatheringManager::removeSupplyCenter') }
  addSupplyWarehouse(newWarehouse: Object | null): void { return untranslated('ResourceGatheringManager::addSupplyWarehouse') }
  removeSupplyWarehouse(oldWarehouse: Object | null): void { return untranslated('ResourceGatheringManager::removeSupplyWarehouse') }
  override crc(xfer: Xfer | null): void { return untranslated('ResourceGatheringManager::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ResourceGatheringManager::xfer') }
  override loadPostProcess(): void { return untranslated('ResourceGatheringManager::loadPostProcess') }
}
