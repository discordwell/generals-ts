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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Energy.h. Take this line away when the file is translated.

import { Object, Player, Snapshot, Xfer, untranslated } from './all.ts'

export class Energy extends Snapshot {
  m_energyProduction: number = 0
  m_energyConsumption: number = 0
  m_powerSabotagedTillFrame: number = 0
  m_owner: Player | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  init(owner: Player | null): void { return untranslated('Energy::init') }
  getProduction(): number { return untranslated('Energy::getProduction') }
  getConsumption(): number { return untranslated('Energy::getConsumption') }
  hasSufficientPower(): boolean { return untranslated('Energy::hasSufficientPower') }
  adjustPower(powerDelta: number, adding: boolean): void { return untranslated('Energy::adjustPower') }
  objectEnteringInfluence(obj: Object | null): void { return untranslated('Energy::objectEnteringInfluence') }
  objectLeavingInfluence(obj: Object | null): void { return untranslated('Energy::objectLeavingInfluence') }
  addPowerBonus(obj: Object | null): void { return untranslated('Energy::addPowerBonus') }
  removePowerBonus(obj: Object | null): void { return untranslated('Energy::removePowerBonus') }
  setPowerSabotagedTillFrame(frame: number): void { return untranslated('Energy::setPowerSabotagedTillFrame') }
  getPowerSabotagedTillFrame(): number { return untranslated('Energy::getPowerSabotagedTillFrame') }
  getEnergySupplyRatio(): number { return untranslated('Energy::getEnergySupplyRatio') }
  override crc(xfer: Xfer | null): void { return untranslated('Energy::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Energy::xfer') }
  override loadPostProcess(): void { return untranslated('Energy::loadPostProcess') }
  addProduction(amt: number): void { return untranslated('Energy::addProduction') }
  addConsumption(amt: number): void { return untranslated('Energy::addConsumption') }
}
