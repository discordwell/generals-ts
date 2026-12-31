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

// Translated to TypeScript and changed: BridgeScaffoldBehavior.cpp and BridgeScaffoldBehavior.h.

import {
  Coord3D, type Module, type ModuleData, type NameKeyType, ScaffoldTargetMotion, StaticNameKey, type Thing, UpdateModule, UpdateSleepTime, type Xfer, XferType, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('BridgeScaffoldBehavior')

/**
 * Bridge scaffold. It stands still: only the repair of a bridge sets it in motion, and ActionManager::canRepairObject
 * refuses every bridge ("repairing bridges cut 12/12/02", in both games). What builds, moves and removes it, here and
 * in BridgeBehavior, DozerAIUpdate and WorkerAIUpdate, is left out; saved games hold its positions.
 */
export class BridgeScaffoldBehavior extends UpdateModule {
  /** which way our motion should be going (build up, still, tear down etc) */
  m_targetMotion: ScaffoldTargetMotion = ScaffoldTargetMotion.STM_STILL
  /** initial position of object creation (in ground) */
  m_createPos: Coord3D = new Coord3D()
  /** position we "rise to" out of the ground */
  m_riseToPos: Coord3D = new Coord3D()
  /** position we move to and stop at on the bridge surface */
  m_buildPos: Coord3D = new Coord3D()
  /** speed for lateral motions */
  m_lateralSpeed: number = 1
  /** speed for vertical motions */
  m_verticalSpeed: number = 1
  /** current target position for our motion type */
  m_targetPos: Coord3D = new Coord3D()

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BridgeScaffoldBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  override update(): UpdateSleepTime { return UpdateSleepTime.UPDATE_SLEEP_NONE }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferUser_Ref(refTo(this, 'm_targetMotion'), XferType.Enum as XferType<ScaffoldTargetMotion>)
    xfer!.xferCoord3D(this.m_createPos)
    xfer!.xferCoord3D(this.m_riseToPos)
    xfer!.xferCoord3D(this.m_buildPos)
    xfer!.xferReal(refTo(this, 'm_lateralSpeed'))
    xfer!.xferReal(refTo(this, 'm_verticalSpeed'))
    xfer!.xferCoord3D(this.m_targetPos)
  }
}
