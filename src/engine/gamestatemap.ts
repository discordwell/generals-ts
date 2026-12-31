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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameStateMap.h. Take this line away when the file is translated.

import { Snapshot, SubsystemInterface, Xfer, untranslated } from './all.ts'

export class GameStateMap extends SubsystemInterface implements Snapshot {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('GameStateMap::~GameStateMap') }
  override init(): void { return untranslated('GameStateMap::init') }
  override reset(): void { return untranslated('GameStateMap::reset') }
  override update(): void { return untranslated('GameStateMap::update') }
  crc(xfer: Xfer | null): void { return untranslated('GameStateMap::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('GameStateMap::xfer') }
  loadPostProcess(): void { return untranslated('GameStateMap::loadPostProcess') }
  clearScratchPadMaps(): void { return untranslated('GameStateMap::clearScratchPadMaps') }
}
