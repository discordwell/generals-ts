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

// Translated to TypeScript and changed: ObjectHelper.cpp and ObjectHelper.h.

import { FOREVER, G, type ModuleData, NEVER, ObjectStatusTypes, type Thing, UPDATE_SLEEP, UpdateModule, UpdateSleepTime, type Xfer, ref } from './all.ts'

export abstract class ObjectHelper extends UpdateModule {
  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }
  override destroy(): void {
    super.destroy()
  }

  abstract override update(): UpdateSleepTime

  sleepUntil(when: number): void {
    if (this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DESTROYED)) return

    // note the setWakeFrame(NEVER) actually awakens immediately, since NEVER==0.
    // when we get NEVER in this case, we really want to sleep forever.
    // so just special case it.
    const wakeDelay = when === NEVER || when === FOREVER ? UpdateSleepTime.UPDATE_SLEEP_FOREVER : UPDATE_SLEEP((when - G.TheGameLogic!.getFrame()) | 0)
    this.setWakeFrame(this.getObject(), wakeDelay)
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version 1: the initial version. */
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
