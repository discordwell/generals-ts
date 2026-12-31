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

// Translated to TypeScript and changed: WanderAIUpdate.cpp and WanderAIUpdate.h.
// Will give self random move commands

import {
  AIStateMachine, AIUpdateInterface, CommandSourceType, Coord3D, GameLogicRandomValue, type Module, type ModuleData, type NameKeyType, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('WanderAIUpdate')

/** Of update, which runs each frame. */
const dest = new Coord3D()

export class WanderAIUpdate extends AIUpdateInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new WanderAIUpdate(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  override makeStateMachine(): AIStateMachine | null {
    return new AIStateMachine(this.getObject(), 'WanderAIUpdateMachine')
  }

  override update(): UpdateSleepTime {
    // If I'm standing still, move somewhere
    if (this.isIdle()) {
      dest.set(this.getObject()!.getPosition()!)
      dest.x = fround(dest.x + GameLogicRandomValue(5, 50))
      dest.y = fround(dest.y + GameLogicRandomValue(5, 50))
      this.aiMoveToPosition(dest, CommandSourceType.CMD_FROM_AI)
    }

    // extend
    super.update()
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
