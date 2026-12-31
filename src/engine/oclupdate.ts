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

// Translated to TypeScript and changed: OCLUpdate.cpp and OCLUpdate.h.

import {
  Coord3D, DISABLEDMASK_ALL, type DisabledMaskType, type FieldParse, G, GameLogicRandomValue, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, ObjectStatusTypes,
  type Ref, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo, stricmp, RTS, INVALID_ANGLE, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('OCLUpdate')

export function parseFactionObjectCreationList(ini: INI, instance: unknown, store: Ref<OCLUpdateModuleData_FactionOCLInfo[]>, _userData: unknown): void {
  const info = new OCLUpdateModuleData_FactionOCLInfo()

  let token = ini.getNextToken(ini.getSepsColon())

  if (stricmp(token, 'Faction') === 0) {
    token = ini.getNextToken(ini.getSepsColon())

    info.m_factionName = token
  } else throw new Error('INI_INVALID_DATA')

  // The original asks for a token or NULL here and compares also NULL. As in the reference, a line that ends too early is an error.
  token = ini.getNextToken(ini.getSepsColon())
  if (stricmp(token, 'OCL') === 0) INI.parseObjectCreationList(ini, instance, refTo(info, 'm_ocl'), null)
  else throw new Error('INI_INVALID_DATA')

  store.value.push(info)
}

const dataFieldParse: readonly FieldParse<OCLUpdateModuleData>[] = [
  ['OCL', INI.parseObjectCreationList, null, 'm_ocl'],
  ['FactionOCL', parseFactionObjectCreationList, null, 'm_factionOCL'],
  ['MinDelay', INI.parseDurationUnsignedInt, null, 'm_minDelay'],
  ['MaxDelay', INI.parseDurationUnsignedInt, null, 'm_maxDelay'],
  ['CreateAtEdge', INI.parseBool, null, 'm_isCreateAtEdge'],
  ['FactionTriggered', INI.parseBool, null, 'm_isFactionTriggered'],
  [null, null, null, 0],
]

export class OCLUpdateModuleData extends UpdateModuleData {
  m_ocl: ObjectCreationList | null = null
  m_factionOCL: OCLUpdateModuleData_FactionOCLInfo[] = []
  m_minDelay = 0
  m_maxDelay = 0
  /** Otherwise, it is created on top of myself */
  m_isCreateAtEdge = false
  /** Faction has to be present before update will happen */
  m_isFactionTriggered = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class OCLUpdateModuleData_FactionOCLInfo {
  m_factionName = ''
  m_ocl: ObjectCreationList | null = null
}

/** Spits out an OCL on a timer */
export class OCLUpdate extends UpdateModule {
  m_nextCreationFrame = 0
  m_timerStartedFrame = 0
  m_isFactionNeutral = true
  m_currentPlayerColor = 0

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new OCLUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getOCLUpdateModuleData(): OCLUpdateModuleData { return this.getModuleData() as OCLUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new OCLUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, OCLUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    if (!RTS.GENERALS && this.getObject()!.isDisabled()) {
      // 0 says that its time has not begun. A closed fault: whatever is disabled while it is finished counts up from there.
      if (this.m_nextCreationFrame !== 0 || !Pro.faultsClosed) this.m_nextCreationFrame = (this.m_nextCreationFrame + 1) >>> 0
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    const data = this.getOCLUpdateModuleData()

    // Test if the OCL update is faction dependant. If so, check for faction changes
    if (data.m_isFactionTriggered) {
      const player = this.getObject()!.getControllingPlayer()

      // Test for when a player captures the building
      if (this.m_isFactionNeutral) {
        if (player && player.isPlayableSide()) {
          this.m_currentPlayerColor = player.getPlayerColor()
          this.m_isFactionNeutral = false
          this.setNextCreationFrame()
        }
      } else {
        // Test for when the building has been made neutral or when it changes faction
        if (!player || !player.isPlayableSide()) {
          // If this is no longer under player control, then we set the faction to neutral
          this.m_isFactionNeutral = true
        } else if (player && player.getPlayerColor() !== this.m_currentPlayerColor) {
          // If another player has taken control, reset the timer
          this.m_currentPlayerColor = player.getPlayerColor()
          this.setNextCreationFrame()
        }
      }

      // If the building is neutal, skip futher update
      if (this.m_isFactionNeutral) return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (this.shouldCreate()) {
      if (this.m_nextCreationFrame === 0) {
        // You don't get to actually spread the first try, you start on a timer, then go
        this.setNextCreationFrame()
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }

      this.setNextCreationFrame()

      const creationCoord = new Coord3D()
      if (this.getOCLUpdateModuleData().m_isCreateAtEdge) creationCoord.set(G.TheTerrainLogic!.findClosestEdgePoint(this.getObject()!.getPosition()))
      else creationCoord.set(this.getObject()!.getPosition()!)

      // If this is faction triggered, search through the faction specific OCLs to find the match
      if (data.m_isFactionTriggered) {
        const player = this.getObject()!.getControllingPlayer()
        if (!player) return UpdateSleepTime.UPDATE_SLEEP_NONE

        const playerT = player.getPlayerTemplate()
        if (!playerT) return UpdateSleepTime.UPDATE_SLEEP_NONE

        // Get and store the faction side to compare with the faction ocl list
        const playerFactionName = playerT.getSide()

        // Loop through the list of faction ocls to find the matching faction that triggeres the specific ocls
        for (const info of data.m_factionOCL) {
          if (playerFactionName === info.m_factionName) {
            ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(info.m_ocl, this.getObject(), creationCoord, this.getObject()!.getPosition(), this.getObject()!.getOrientation())
            break
          }
        }
      } else {
        // Use the non faction OCL information
        ObjectCreationList.create_ObjectCreationList_Object_Coord3D_Coord3D_Real_UnsignedInt(data.m_ocl, this.getObject(), creationCoord, this.getObject()!.getPosition(), RTS.GENERALS ? INVALID_ANGLE : this.getObject()!.getOrientation())
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** added for sabotage purposes. */
  resetTimer(): void {
    this.setNextCreationFrame()
  }

  shouldCreate(): boolean {
    if (G.TheGameLogic!.getFrame() < this.m_nextCreationFrame) return false // too soon

    if (this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false // not built yet

    return true
  }

  setNextCreationFrame(): void {
    const delay = GameLogicRandomValue(this.getOCLUpdateModuleData().m_minDelay | 0, this.getOCLUpdateModuleData().m_maxDelay | 0) >>> 0
    this.m_timerStartedFrame = G.TheGameLogic!.getFrame()
    this.m_nextCreationFrame = (this.m_timerStartedFrame + delay) >>> 0
  }

  /** goes from 0% to 100% */
  getCountdownPercent(): number {
    const now = G.TheGameLogic!.getFrame()

    // As in the reference. The original divides by 0 when no time passes between two creations.
    const totalTime = (this.m_nextCreationFrame - this.m_timerStartedFrame) >>> 0
    if (totalTime > 0) return fround(1 - fround(fround((this.m_nextCreationFrame - now) >>> 0) / fround(totalTime)))
    return 1
  }

  /** For feedback display */
  getRemainingFrames(): number {
    const now = G.TheGameLogic!.getFrame()

    return (this.m_nextCreationFrame - now) >>> 0
  }

  /** Generals lacks this function: there nothing is counted or created while the building is disabled. */
  override getDisabledTypesToProcess(): DisabledMaskType { return RTS.GENERALS ? super.getDisabledTypesToProcess() : DISABLEDMASK_ALL }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_nextCreationFrame'))
    xfer!.xferUnsignedInt(refTo(this, 'm_timerStartedFrame'))
    if (RTS.GENERALS) return
    xfer!.xferBool(refTo(this, 'm_isFactionNeutral'))
    xfer!.xferInt(refTo(this, 'm_currentPlayerColor'))
  }
}
