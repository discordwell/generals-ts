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

// Translated to TypeScript and changed: CollideModule.cpp and CollideModule.h.

import { BehaviorModule, BehaviorModuleData, type Coord3D, type INI, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type Object, type Thing, type Xfer, ref } from './all.ts'

/**
 * OBJECT COLLIDE MODULE
 * - Called when two objects collide (or when object collides with ground)
 * - Note in the 'collide' method that 'other' can be NULL, this indicates a collision with the ground
 * - Also note the 'collide' method is the response for the object that THIS module belongs to, we do not need to worry about the collision module of 'other',
 *   it will have its own collide action called separately
 */
export abstract class CollideModuleInterface {
  abstract onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void
  abstract wouldLikeToCollideWith(other: Object | null): boolean
  abstract isHijackedVehicleCrateCollide(): boolean
  abstract isSabotageBuildingCrateCollide(): boolean
  abstract isCarBombCrateCollide(): boolean
  abstract isRailroad(): boolean
  abstract isSalvageCrateCollide(): boolean
}

export class CollideModuleData extends BehaviorModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
  }
}

export abstract class CollideModule extends BehaviorModule implements CollideModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  getCollideModuleData(): CollideModuleData { return this.getModuleData() as CollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, CollideModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_COLLIDE }

  override getCollide(): CollideModuleInterface | null { return this }

  abstract onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void

  /** this is used for things like pilots, to determine if they can "enter" something */
  wouldLikeToCollideWith(other: Object | null): boolean { return false }
  isHijackedVehicleCrateCollide(): boolean { return false }
  isSabotageBuildingCrateCollide(): boolean { return false }
  isCarBombCrateCollide(): boolean { return false }
  isRailroad(): boolean { return false }
  isSalvageCrateCollide(): boolean { return false }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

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
