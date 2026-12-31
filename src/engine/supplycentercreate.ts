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

// Translated to TypeScript and changed: SupplyCenterCreate.cpp and SupplyCenterCreate.h.

import { CreateModule, G, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('SupplyCenterCreate')

/** When a Supply Center is created, it needs to update all the Resource brains in all players */
export class SupplyCenterCreate extends CreateModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SupplyCenterCreate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override onCreate(): void {}

  override onBuildComplete(): void {
    if (!this.shouldDoOnBuildComplete()) return

    super.onBuildComplete() // extend

    if (G.ThePlayerList === null) return

    for (let playerIndex = G.ThePlayerList.getPlayerCount() - 1; playerIndex >= 0; playerIndex--) {
      const currentPlayer = G.ThePlayerList.getNthPlayer(playerIndex)
      if (currentPlayer === null) continue
      const manager = currentPlayer.getResourceGatheringManager()
      if (manager === null) continue
      manager.addSupplyCenter(this.getObject())
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
