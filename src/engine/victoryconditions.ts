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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/VictoryConditions.h. Take this line away when the file is translated.

import { Player, SubsystemInterface, untranslated } from './all.ts'

export class VictoryConditionsInterface extends SubsystemInterface {
  m_victoryConditions: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override init(): void { return untranslated('VictoryConditionsInterface::init = 0') }
  override reset(): void { return untranslated('VictoryConditionsInterface::reset = 0') }
  override update(): void { return untranslated('VictoryConditionsInterface::update = 0') }
  setVictoryConditions(victoryConditions: number): void { return untranslated('VictoryConditionsInterface::setVictoryConditions') }
  getVictoryConditions(): number { return untranslated('VictoryConditionsInterface::getVictoryConditions') }
  hasAchievedVictory(player: Player | null): boolean { return untranslated('VictoryConditionsInterface::hasAchievedVictory = 0') }
  hasBeenDefeated(player: Player | null): boolean { return untranslated('VictoryConditionsInterface::hasBeenDefeated = 0') }
  hasSinglePlayerBeenDefeated(player: Player | null): boolean { return untranslated('VictoryConditionsInterface::hasSinglePlayerBeenDefeated = 0') }
  cachePlayerPtrs(): void { return untranslated('VictoryConditionsInterface::cachePlayerPtrs = 0') }
  isLocalAlliedVictory(): boolean { return untranslated('VictoryConditionsInterface::isLocalAlliedVictory = 0') }
  isLocalAlliedDefeat(): boolean { return untranslated('VictoryConditionsInterface::isLocalAlliedDefeat = 0') }
  isLocalDefeat(): boolean { return untranslated('VictoryConditionsInterface::isLocalDefeat = 0') }
  amIObserver(): boolean { return untranslated('VictoryConditionsInterface::amIObserver = 0') }
  getEndFrame(): number { return untranslated('VictoryConditionsInterface::getEndFrame = 0') }
}

export function createVictoryConditions(): VictoryConditionsInterface | null { return untranslated('createVictoryConditions') }
