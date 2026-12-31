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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/CaveSystem.h. Take this line away when the file is translated.

import { Snapshot, SubsystemInterface, TunnelTracker, Xfer, untranslated } from './all.ts'

export class CaveSystem extends SubsystemInterface implements Snapshot {
  m_tunnelTrackerVector: (TunnelTracker | null)[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('CaveSystem::~CaveSystem') }
  override init(): void { return untranslated('CaveSystem::init') }
  override reset(): void { return untranslated('CaveSystem::reset') }
  override update(): void { return untranslated('CaveSystem::update') }
  canSwitchIndexToIndex(oldIndex: number, newIndex: number): boolean { return untranslated('CaveSystem::canSwitchIndexToIndex') }
  registerNewCave(theIndex: number): void { return untranslated('CaveSystem::registerNewCave') }
  unregisterCave(theIndex: number): void { return untranslated('CaveSystem::unregisterCave') }
  getTunnelTrackerForCaveIndex(theIndex: number): TunnelTracker | null { return untranslated('CaveSystem::getTunnelTrackerForCaveIndex') }
  crc(xfer: Xfer | null): void { return untranslated('CaveSystem::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('CaveSystem::xfer') }
  loadPostProcess(): void { return untranslated('CaveSystem::loadPostProcess') }
}
