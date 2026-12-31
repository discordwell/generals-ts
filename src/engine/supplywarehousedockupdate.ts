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

// Translated to TypeScript and changed: SupplyWarehouseDockUpdate.cpp and SupplyWarehouseDockUpdate.h.

import {
  CommandSourceType, DistanceCalculationType, DockUpdate, type DockUpdateInterface, DockUpdateModuleData, type FieldParse, G, GameLogicRandomValue, INI, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, PATHFIND_CELL_SIZE_F, StaticNameKey, type Thing, type Xfer, ref, refTo, sqr, toInt,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID

const nk = new StaticNameKey('SupplyWarehouseDockUpdate')

export class SupplyWarehouseDockUpdateModuleData extends DockUpdateModuleData {
  m_startingBoxesData = 1
  m_deleteWhenEmpty = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DockUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<SupplyWarehouseDockUpdateModuleData>[] = [
  ['StartingBoxes', INI.parseInt, null, 'm_startingBoxesData'],
  ['DeleteWhenEmpty', INI.parseBool, null, 'm_deleteWhenEmpty'],
  [null, null, null, 0],
]

/** The action of this dock update is identifying who is docking and either taking Boxes away or giving them */
export class SupplyWarehouseDockUpdate extends DockUpdate {
  m_boxesStored = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_boxesStored = this.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new SupplyWarehouseDockUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getSupplyWarehouseDockUpdateModuleData(): SupplyWarehouseDockUpdateModuleData {
    return this.getModuleData() as SupplyWarehouseDockUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SupplyWarehouseDockUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SupplyWarehouseDockUpdateModuleData.buildFieldParse)
    return data
  }

  override getDockUpdateInterface(): DockUpdateInterface | null {
    return this
  }

  override onObjectCreated(): void {
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(this.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData, this.m_boxesStored)
  }

  override action(docker: Object | null, drone: Object | null = null): boolean {
    if (this.m_boxesStored === 0) return false

    // Make sure that the docker is at least reasonably close to the dock.
    // Basically, one bounding diameter of space or less between us.
    const closeEnoughSqr = sqr(fround(docker!.getGeometryInfo().getBoundingCircleRadius() * 2))
    const curDistSqr = G.ThePartitionManager!.getDistanceSquared(docker, this.getObject(), DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    if (curDistSqr > closeEnoughSqr) {
      // Make it twitch a little.
      const newPos = docker!.getPosition()!.clone()
      const range = fround(0.4 * PATHFIND_CELL_SIZE_F)
      newPos.x = fround(newPos.x + fround(GameLogicRandomValue(toInt(-range), toInt(range))))
      newPos.y = fround(newPos.y + fround(GameLogicRandomValue(toInt(-range), toInt(range))))
      docker!.setPosition(newPos)
      return false // not close enough.
    }

    --this.m_boxesStored // so the docker sees that I am shy by one box (or empty) from within his gainOneBox()

    const ai = docker!.getAIUpdateInterface()!.getSupplyTruckAIInterface()
    if (ai && ai.gainOneBox(this.m_boxesStored)) {
      if (this.m_boxesStored === 0 && this.getSupplyWarehouseDockUpdateModuleData().m_deleteWhenEmpty) {
        G.TheGameLogic!.destroyObject(this.getObject())
        return false // Yer done.  And so am I.
      } else {
        const draw = this.getObject()!.getDrawable()
        if (draw) draw.updateDrawableSupplyStatus(this.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData, this.m_boxesStored)
      }

      return true
    } else ++this.m_boxesStored // take it back, since there was noone to gain the box
    // this is important so that I have one less boxes as perceived by the docker when he gains one

    return false
  }

  override setDockCrippled(setting: boolean): void {
    // At this level, Crippling means I kill any activeDocker between enter and exit.
    if (setting) {
      if (this.m_activeDocker !== INVALID_ID) {
        const victim = G.TheGameLogic!.findObjectByID(this.m_activeDocker)
        if (victim) {
          if (this.m_dockerInside) {
            if (!victim.isUsingAirborneLocomotor()) victim.kill()
          } else {
            // Else, he was between Approach and Enter.  Lucky guy.  Tell him to stop, but then
            // remind him that he wants to try again later
            const supplyTruckAI = victim.getAI()!.getSupplyTruckAIInterface()
            if (supplyTruckAI) {
              victim.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)
              supplyTruckAI.setForceWantingState(true)
            }
          }
        }
      }
    }

    super.setDockCrippled(setting)
  }

  getBoxesStored(): number {
    return this.m_boxesStored
  }

  setCashValue(cashValue: number): void {
    // A script can tell us our set value, and we need to figure out the boxes needed to provide that.
    this.m_boxesStored = toInt(Math.ceil(fround(fround(cashValue) / fround(G.TheWritableGlobalData!.m_baseValuePerSupplyBox))))
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(this.getSupplyWarehouseDockUpdateModuleData().m_startingBoxesData, this.m_boxesStored)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // boxes stored
    xfer!.xferInt(refTo(this, 'm_boxesStored'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()

    // update the drawable supply status
    const modData = this.getSupplyWarehouseDockUpdateModuleData()
    const us = this.getObject()!
    const draw = us.getDrawable()
    if (draw) draw.updateDrawableSupplyStatus(modData.m_startingBoxesData, this.m_boxesStored)
  }
}
