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

// Translated to TypeScript and changed: RailedTransportContain.cpp and RailedTransportContain.h.

import { type ExitDoorType, type Module, type ModuleData, type NameKeyType, type Object, StaticNameKey, type Thing, TransportContain, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('RailedTransportContain')

export class RailedTransportContain extends TransportContain {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RailedTransportContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  /** object no longer contains 'obj' */
  override onRemoving(obj: Object | null): void {
    // extend functionality
    super.onRemoving(obj)

    // once we have removed all our contents we are "open" for docking again for more transportation
    if (this.getContainCount() === 0) {
      const dui = this.getObject()!.getDockUpdateInterface()
      if (dui) dui.setDockOpen(true)
    }
  }

  override isSpecificRiderFreeToExit(obj: Object | null): boolean {
    const us = this.getObject()!

    // if we are in transit we cannot exit, when we're in transit, the dock is closed
    const dui = us.getDockUpdateInterface()
    if (dui && dui.isDockOpen() === false) return false

    // we can now exit, note we're not extending the base class cause *we* handle it all
    return true
  }

  override exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void {
    // A fault of the original: without an argument this is the function of BehaviorModule, which gives null here, and not the static one of the
    // same name in RailedTransportContain.cpp, which looks through the object's modules and is never called. So nobody leaves the train one by one.
    const rtdui = this.getRailedTransportDockUpdateInterface()

    if (rtdui === null) return

    // tell the railed dock to exit ONE object, this one
    rtdui.unloadSingleObject(newObj)
  }

  override exitObjectByBudding(newObj: Object | null, budHost: Object | null): void {}

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
