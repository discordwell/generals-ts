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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/LocomotorSet.h. Take this line away when the file is translated.

import { Locomotor, LocomotorTemplate, Snapshot, Xfer, untranslated } from './all.ts'

export class LocomotorSet extends Snapshot {
  m_locomotors: (Locomotor | null)[] = []
  m_validLocomotorSurfaces: number = 0
  m_downhillOnly: boolean = false
  /** The C++ has others: () */
  constructor(that: LocomotorSet) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('LocomotorSet::LocomotorSet') }
  set(that: LocomotorSet): LocomotorSet { return untranslated('LocomotorSet::operator=') }
  override crc(xfer: Xfer | null): void { return untranslated('LocomotorSet::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('LocomotorSet::xfer') }
  override loadPostProcess(): void { return untranslated('LocomotorSet::loadPostProcess') }
  override destroy(): void { return untranslated('LocomotorSet::~LocomotorSet') }
  clear(): void { return untranslated('LocomotorSet::clear') }
  addLocomotor(lt: LocomotorTemplate | null): void { return untranslated('LocomotorSet::addLocomotor') }
  findLocomotor(t: number): Locomotor | null { return untranslated('LocomotorSet::findLocomotor') }
  xferSelfAndCurLocoPtr(xfer: Xfer | null, loco: Locomotor | null): void { return untranslated('LocomotorSet::xferSelfAndCurLocoPtr') }
  getValidSurfaces(): number { return untranslated('LocomotorSet::getValidSurfaces') }
  isDownhillOnly(): boolean { return untranslated('LocomotorSet::isDownhillOnly') }
}
