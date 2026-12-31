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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ScoreKeeper.h. Take this line away when the file is translated.

import { KindOfMaskType, Object, Snapshot, ThingTemplate, Xfer, untranslated } from './all.ts'

export class ScoreKeeper extends Snapshot {
  m_totalMoneyEarned: number = 0
  m_totalMoneySpent: number = 0
  m_totalUnitsDestroyed: (number)[] = Array.from({ length: 16 }, () => 0)
  m_totalUnitsBuilt: number = 0
  m_totalUnitsLost: number = 0
  m_totalBuildingsDestroyed: (number)[] = Array.from({ length: 16 }, () => 0)
  m_totalBuildingsBuilt: number = 0
  m_totalBuildingsLost: number = 0
  m_totalTechBuildingsCaptured: number = 0
  m_totalFactionBuildingsCaptured: number = 0
  m_currentScore: number = 0
  m_myPlayerIdx: number = 0
  m_objectsBuilt: Map<ThingTemplate | null, number> = new Map()
  m_objectsDestroyed: (Map<ThingTemplate | null, number>)[] = Array.from({ length: 16 }, () => new Map())
  m_objectsLost: Map<ThingTemplate | null, number> = new Map()
  m_objectsCaptured: Map<ThingTemplate | null, number> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('ScoreKeeper::~ScoreKeeper') }
  reset(playerIdx: number): void { return untranslated('ScoreKeeper::reset') }
  calculateScore(): number { return untranslated('ScoreKeeper::calculateScore') }
  addMoneySpent(money: number): void { return untranslated('ScoreKeeper::addMoneySpent') }
  addMoneyEarned(money: number): void { return untranslated('ScoreKeeper::addMoneyEarned') }
  addObjectBuilt(o: Object | null): void { return untranslated('ScoreKeeper::addObjectBuilt') }
  addObjectDestroyed(o: Object | null): void { return untranslated('ScoreKeeper::addObjectDestroyed') }
  addObjectLost(o: Object | null): void { return untranslated('ScoreKeeper::addObjectLost') }
  addObjectCaptured(o: Object | null): void { return untranslated('ScoreKeeper::addObjectCaptured') }
  removeObjectBuilt(o: Object | null): void { return untranslated('ScoreKeeper::removeObjectBuilt') }
  getTotalMoneyEarned(): number { return untranslated('ScoreKeeper::getTotalMoneyEarned') }
  getTotalMoneySpent(): number { return untranslated('ScoreKeeper::getTotalMoneySpent') }
  getTotalUnitsDestroyed(): number { return untranslated('ScoreKeeper::getTotalUnitsDestroyed') }
  getTotalUnitsBuilt(): number { return untranslated('ScoreKeeper::getTotalUnitsBuilt') }
  getTotalUnitsLost(): number { return untranslated('ScoreKeeper::getTotalUnitsLost') }
  getTotalBuildingsDestroyed(): number { return untranslated('ScoreKeeper::getTotalBuildingsDestroyed') }
  getTotalBuildingsBuilt(): number { return untranslated('ScoreKeeper::getTotalBuildingsBuilt') }
  getTotalBuildingsLost(): number { return untranslated('ScoreKeeper::getTotalBuildingsLost') }
  getTotalTechBuildingsCaptured(): number { return untranslated('ScoreKeeper::getTotalTechBuildingsCaptured') }
  getTotalFactionBuildingsCaptured(): number { return untranslated('ScoreKeeper::getTotalFactionBuildingsCaptured') }
  getTotalObjectsBuilt(pTemplate: ThingTemplate | null): number { return untranslated('ScoreKeeper::getTotalObjectsBuilt') }
  getTotalUnitsBuilt_KindOfMaskType_KindOfMaskType(validMask: KindOfMaskType, invalidMask: KindOfMaskType): number { return untranslated('ScoreKeeper::getTotalUnitsBuilt(KindOfMaskType, KindOfMaskType)') }
  override crc(xfer: Xfer | null): void { return untranslated('ScoreKeeper::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('ScoreKeeper::xfer') }
  override loadPostProcess(): void { return untranslated('ScoreKeeper::loadPostProcess') }
  xferObjectCountMap(xfer: Xfer | null, map: Map<ThingTemplate | null, number> | null): void { return untranslated('ScoreKeeper::xferObjectCountMap') }
}
