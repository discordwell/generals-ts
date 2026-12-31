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

// Translated to TypeScript and changed: ResourceGatheringManager.h and ResourceGatheringManager.cpp.

import {
  DistanceCalculationType, G, type Object, type ObjectID, type Ref, Snapshot, StaticNameKey, type SupplyCenterDockUpdate, type SupplyWarehouseDockUpdate, type Xfer, ref,
} from './all.ts'

const fround = Math.fround
const FLT_MAX = 3.4028234663852886e38

const key_warehouseUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')
const key_centerUpdate = new StaticNameKey('SupplyCenterDockUpdate')

const distanceSquared = ref(0)

function erase(list: ObjectID[], targetID: ObjectID): void {
  let iterator = 0
  while (iterator !== list.length) {
    if (targetID === list[iterator]) list.splice(iterator, 1)
    else iterator++
  }
}

/** A good score is a very small number. */
function computeRelativeCost(queryObject: Object | null, destObject: Object | null, pureDistanceSquared: Ref<number> | null): number {
  if (queryObject === null || destObject === null) return FLT_MAX

  if (!G.TheActionManager!.canTransferSuppliesAt(queryObject, destObject)) return FLT_MAX // Handles emptyness and alliances

  const dockInterface = destObject.getDockUpdateInterface()!
  if (!dockInterface.isClearToApproach(queryObject)) return FLT_MAX

  // since we don't care about the distance as a distance per se, but rather as
  // a goodness-factor, save some time by getting the dist-sqr (srj)
  const distSquared = G.ThePartitionManager!.getDistanceSquared(queryObject, destObject, DistanceCalculationType.FROM_CENTER_3D)

  if (pureDistanceSquared) pureDistanceSquared.value = distSquared

  return distSquared
}

/** The part of a Player's brain that keeps track of all Resource type Objects and makes gathering type decisions based on them. */
export class ResourceGatheringManager extends Snapshot {
  m_supplyWarehouses: ObjectID[] = []
  m_supplyCenters: ObjectID[] = []

  override destroy(): void {
    this.m_supplyWarehouses.length = 0
    this.m_supplyCenters.length = 0
    super.destroy()
  }

  /** I captured or built a Supply Center, so record it */
  addSupplyCenter(newCenter: Object | null): void {
    if (newCenter === null) return

    this.m_supplyCenters.push(newCenter.getID())
  }

  /** Lost a supply center */
  removeSupplyCenter(oldCenter: Object | null): void {
    if (oldCenter === null) return

    erase(this.m_supplyCenters, oldCenter.getID())
  }

  /** Warehouse created, or this is starrt of game recording */
  addSupplyWarehouse(newWarehouse: Object | null): void {
    if (newWarehouse === null) return

    this.m_supplyWarehouses.push(newWarehouse.getID())
  }

  /** Warehouse that doesn't replinish has run out of Supply */
  removeSupplyWarehouse(oldWarehouse: Object | null): void {
    if (oldWarehouse === null) return

    erase(this.m_supplyWarehouses, oldWarehouse.getID())
  }

  /** What Warehouse should this truck go to? */
  findBestSupplyWarehouse(queryObject: Object | null): Object | null {
    let bestWarehouse: Object | null = null
    let maxDistanceSquared = 100000

    if ((queryObject === null) || (queryObject.getAI() === null)) return null

    const supplyTruckAI = queryObject.getAI()!.getSupplyTruckAIInterface()
    if (supplyTruckAI) {
      // Check for a dock override being set.
      const dockID = supplyTruckAI.getPreferredDockID()
      const dock = G.TheGameLogic!.findObjectByID(dockID)
      if (dock) {
        const warehouseModule = dock.findUpdateModule(key_warehouseUpdate.key()) as SupplyWarehouseDockUpdate | null
        // If remotely okay, let User win.
        if (warehouseModule && computeRelativeCost(queryObject, dock, null) !== FLT_MAX) return dock
      }
      // Please note, there is not a separate Warehouse and Center memory by Design.  Because
      // we lack a UI way to click Warehouse and drag to center to set up a specific path, the
      // practical realization has been made that you do not want separate memory.

      // Design wants a harvester to give up and return to base if it is "too far" to the warehouse.
      // Note, the "PreferedDock" will override this, and there is no distance max on Centers.
      maxDistanceSquared = fround(supplyTruckAI.getWarehouseScanDistance() * supplyTruckAI.getWarehouseScanDistance())
    }

    // Otherwise, search for a good one.
    let bestCost = FLT_MAX

    let iterator = 0
    while (iterator !== this.m_supplyWarehouses.length) {
      const currentID = this.m_supplyWarehouses[iterator]!
      const currentWarehouse = G.TheGameLogic!.findObjectByID(currentID)

      if (currentWarehouse === null) {
        this.m_supplyWarehouses.splice(iterator, 1)
      } else {
        const currentCost = computeRelativeCost(queryObject, currentWarehouse, distanceSquared)
        if ((currentCost < bestCost) && (distanceSquared.value < maxDistanceSquared)) {
          bestWarehouse = currentWarehouse
          bestCost = currentCost
        }

        iterator++
      }
    }

    return bestWarehouse
  }

  /** What Center should this truck return to? */
  findBestSupplyCenter(queryObject: Object | null): Object | null {
    let bestCenter: Object | null = null

    if ((queryObject === null) || (queryObject.getAI() === null)) return null

    const supplyTruckAI = queryObject.getAI()!.getSupplyTruckAIInterface()
    if (supplyTruckAI) {
      // Check for a dock override being set.
      const dockID = supplyTruckAI.getPreferredDockID()
      const dock = G.TheGameLogic!.findObjectByID(dockID)
      if (dock) {
        const centerModule = dock.findUpdateModule(key_centerUpdate.key()) as SupplyCenterDockUpdate | null
        // If remotely okay, let User win.
        if (centerModule && computeRelativeCost(queryObject, dock, null) !== FLT_MAX) return dock
      }
    }

    // Otherwise, search for a good one.
    let bestCost = FLT_MAX

    let iterator = 0
    while (iterator !== this.m_supplyCenters.length) {
      const currentID = this.m_supplyCenters[iterator]!
      const currentCenter = G.TheGameLogic!.findObjectByID(currentID)

      if (currentCenter === null) {
        // The original calls erase of m_supplyWarehouses with this iterator. That takes the center out of its own list, since a list does not look whose node it is.
        this.m_supplyCenters.splice(iterator, 1)
      } else {
        const currentCost = computeRelativeCost(queryObject, currentCenter, null)
        if (currentCost < bestCost) {
          bestCenter = currentCenter
          bestCost = currentCost
        }

        iterator++
      }
    }

    return bestCenter
  }

  override crc(xfer: Xfer): void {}

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // supply warehouses
    xfer.xferSTLObjectIDList(this.m_supplyWarehouses)

    // supply centers
    xfer.xferSTLObjectIDList(this.m_supplyCenters)
  }

  override loadPostProcess(): void {}
}
