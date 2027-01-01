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

// Translated to TypeScript and changed: Energy.h, Energy.cpp.

import { G, type Object, type Player, RTS, Snapshot, type Xfer, XferMode, isHelpedWithPower, isNetworkGame, ref, refTo, Pro, withFriends } from './all.ts'

const fround = Math.fround

/** What a player's buildings give and take of power, in kilowatts. */
export class Energy extends Snapshot {
  m_energyProduction = 0
  m_energyConsumption = 0
  /** If power is sabotaged, the frame will be greater than now. */
  m_powerSabotagedTillFrame = 0
  m_owner: Player | null = null

  /** Leaves m_powerSabotagedTillFrame alone, as Electronic Arts does: a sabotage at the end of one game goes on in the next. The reference sets it to 0, and so does a game over a network, since another player may have a fresh engine. */
  init(owner: Player | null): void {
    this.m_energyProduction = 0
    this.m_energyConsumption = 0
    if (isNetworkGame()) this.m_powerSabotagedTillFrame = 0
    this.m_owner = owner
  }

  getProduction(): number {
    // Power sabotaged, therefore no power.
    if (G.TheGameLogic!.getFrame() < this.m_powerSabotagedTillFrame) return 0
    return this.m_energyProduction
  }

  getConsumption(): number {
    return this.m_energyConsumption
  }

  hasSufficientPower(): boolean {
    if (G.TheGameLogic!.getFrame() < this.m_powerSabotagedTillFrame) return false
    return this.m_energyProduction >= this.m_energyConsumption || this.m_owner !== null && isHelpedWithPower(this.m_owner)
  }

  /** If adding is false, we're supposed to be removing this. */
  adjustPower(powerDelta: number, adding: boolean): void {
    if (powerDelta === 0) return

    if (powerDelta > 0) {
      if (adding) this.addProduction(powerDelta)
      else this.addProduction(-powerDelta)
    } else {
      // Negative power is positive consumption.
      if (adding) this.addConsumption(-powerDelta)
      else this.addConsumption(powerDelta)
    }
  }

  objectEnteringInfluence(obj: Object | null): void {
    if (obj === null) return

    const energy = obj.getTemplate()!.getEnergyProduction()

    if (energy < 0) this.addConsumption(-energy)
    else if (energy > 0) this.addProduction(energy)
  }

  objectLeavingInfluence(obj: Object | null): void {
    if (obj === null) return

    const energy = obj.getTemplate()!.getEnergyProduction()

    if (energy < 0) this.addConsumption(energy)
    else if (energy > 0) this.addProduction(-energy)
  }

  // A closed fault of these two: what a disabled building gives has been taken away as a whole and comes back as a whole (Object::onDisabledEdge), also when its bonus came or went in between.

  addPowerBonus(obj: Object | null): void {
    if (obj === null || (Pro.repairs && obj.isDisabled())) return
    this.addProduction(obj.getTemplate()!.getEnergyBonus())
  }

  removePowerBonus(obj: Object | null): void {
    if (obj === null || (Pro.repairs && obj.isDisabled())) return
    this.addProduction(-obj.getTemplate()!.getEnergyBonus())
  }

  setPowerSabotagedTillFrame(frame: number): void {
    this.m_powerSabotagedTillFrame = frame
  }
  getPowerSabotagedTillFrame(): number {
    return this.m_powerSabotagedTillFrame
  }

  /** How much of the energy needed is produced. Without consumption it is the production itself. */
  getEnergySupplyRatio(): number {
    // Power sabotaged, therefore no power, no ratio.
    if (G.TheGameLogic!.getFrame() < this.m_powerSabotagedTillFrame) return 0

    if (this.m_energyConsumption === 0) return fround(this.m_energyProduction)
    if (this.m_energyProduction < this.m_energyConsumption && this.hasSufficientPower()) return 1

    return fround(fround(this.m_energyProduction) / fround(this.m_energyConsumption))
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 2 : 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // From version 2 on the buildings give their energy anew when they are loaded.
    if (version.value < 2) xfer.xferInt(refTo(this, 'm_energyProduction'))
    if (version.value < 2) xfer.xferInt(refTo(this, 'm_energyConsumption'))

    // owning player index
    const owningPlayerIndex = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) owningPlayerIndex.value = this.m_owner!.getPlayerIndex()
    xfer.xferInt(owningPlayerIndex)
    this.m_owner = G.ThePlayerList!.getNthPlayer(owningPlayerIndex.value)

    if (version.value >= 3) xfer.xferUnsignedInt(refTo(this, 'm_powerSabotagedTillFrame'))
  }

  override loadPostProcess(): void {}

  addProduction(amt: number): void {
    this.m_energyProduction = (this.m_energyProduction + amt) | 0

    this.changed()
  }

  addConsumption(amt: number): void {
    this.m_energyConsumption = (this.m_energyConsumption + amt) | 0

    this.changed()
  }

  changed(): void {
    if (this.m_owner === null) return

    // A repeated Brownout signal does nothing bad, and we need to handle more than just edge cases.
    // Like low power, now even more low power, refresh disable.
    for (const player of withFriends(this.m_owner)) player.onPowerBrownOutChange(!player.getEnergy().hasSufficientPower())
  }
}
