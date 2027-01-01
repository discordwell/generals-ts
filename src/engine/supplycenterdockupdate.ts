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

// Translated to TypeScript and changed: SupplyCenterDockUpdate.cpp and SupplyCenterDockUpdate.h.

import {
  Coord3D, DockUpdate, type DockUpdateInterface, DockUpdateModuleData, type FieldParse, G, GameMakeColor, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes,
  StaticNameKey, type Thing, type UpdateSleepTime, type Xfer, format, ref, Pro,
} from './all.ts'

const { OBJECT_STATUS_CAN_STEALTH, OBJECT_STATUS_DETECTED, OBJECT_STATUS_STEALTHED } = ObjectStatusTypes

const nk = new StaticNameKey('SupplyCenterDockUpdate')

export class SupplyCenterDockUpdateModuleData extends DockUpdateModuleData {
  m_grantTemporaryStealthFrames = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DockUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<SupplyCenterDockUpdateModuleData>[] = [
  ['GrantTemporaryStealth', INI.parseDurationUnsignedInt, null, 'm_grantTemporaryStealthFrames'],
  [null, null, null, 0],
]

/** The action of this dock update is taking boxes and turning them into money for my ownerplayer */
export class SupplyCenterDockUpdate extends DockUpdate {
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SupplyCenterDockUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSupplyCenterDockUpdateModuleData(): SupplyCenterDockUpdateModuleData {
    return this.getModuleData() as SupplyCenterDockUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SupplyCenterDockUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SupplyCenterDockUpdateModuleData.buildFieldParse)
    return data
  }

  override getDockUpdateInterface(): DockUpdateInterface | null {
    return this
  }

  override action(docker: Object | null, drone: Object | null = null): boolean {
    const data = this.getSupplyCenterDockUpdateModuleData()
    if (docker!.getAIUpdateInterface() === null) return false

    const supplyTruckAI = docker!.getAIUpdateInterface()!.getSupplyTruckAIInterface()
    if (supplyTruckAI === null) return false

    let value = 0, boxes = 0
    const ownerPlayer = this.getObject()!.getControllingPlayer()!
    if (Pro.repairs && docker!.getControllingPlayer() !== ownerPlayer) return false // A closed fault: whoever captures the centre is paid by the trucks that stand at it.
    while (supplyTruckAI.loseOneBox()) {
      value = (value + ownerPlayer.getSupplyBoxValue()) >>> 0
      boxes++
    }

    // Add money boost from upgrades that give extra money
    const boost = supplyTruckAI.getUpgradedSupplyBoost()
    // A closed fault: who brings a single box, or none, gets the bonus of a full load.
    value = (value + (Pro.repairs ? Math.floor(boost * boxes / Math.max(supplyTruckAI.getMaxBoxes(), 1)) : boost)) >>> 0

    if (value > 0) {
      const ownerPlayerMoney = ownerPlayer.getMoney()!
      ownerPlayerMoney.deposit(value)
      ownerPlayer.getScoreKeeper()!.addMoneyEarned(value)

      if (data.m_grantTemporaryStealthFrames > 0) {
        const stealth = docker!.getStealth()
        // Only grant temporary stealth to the default stealth update. It's
        // possible that another type of stealth was granted... like the
        // GPS scrambler. We want that to take precendence.
        if (this.getObject()!.testStatus(OBJECT_STATUS_STEALTHED)) {
          if (stealth && (stealth.isTemporaryGrant() || !docker!.testStatus(OBJECT_STATUS_CAN_STEALTH))) stealth.receiveGrant(true, data.m_grantTemporaryStealthFrames)
        }
      }
    }

    let displayMoney = value > 0
    if (this.getObject()!.testStatus(OBJECT_STATUS_STEALTHED)) {
      // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
      if (!this.getObject()!.isLocallyControlled() && !this.getObject()!.testStatus(OBJECT_STATUS_DETECTED)) displayMoney = false
    }

    if (displayMoney) {
      // OY LOOK!  I AM USING LOCAL PLAYER.  Do not put anything other than TheInGameUI->addFloatingText in the block this controls!!!
      // Setup info for adding a floating text
      const pos = new Coord3D()
      const moneys = format(G.TheGameText!.fetch('GUI:AddCash'), value)
      const dockerPos = docker!.getPosition()!
      pos.x = dockerPos.x
      pos.y = dockerPos.y
      pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)
      const color = ownerPlayer.getPlayerColor() | GameMakeColor(0, 0, 0, 230)

      G.TheInGameUI!.addFloatingText(moneys, pos, color)
    }

    return false
  }

  override update(): UpdateSleepTime {
    const result = super.update()

    return result
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)
    super.xfer(xfer)
  }
}
