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

// Translated to TypeScript and changed: HijackerUpdate.cpp and HijackerUpdate.h.

import {
  CommandSourceType, Coord3D, type FieldParse, G, INI, MAKE_OBJECT_STATUS_MASK, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, StaticNameKey,
  type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type VeterancyLevel, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('HijackerUpdate')

const HIDDEN = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS, ObjectStatusTypes.OBJECT_STATUS_MASKED, ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)

const dataFieldParse: readonly FieldParse<HijackerUpdateModuleData>[] = [
  ['AttachToTargetBone', INI.parseAsciiString, null, 'm_attachToBone'],
  ['ParachuteName', INI.parseAsciiString, null, 'm_parachuteName'],
  [null, null, null, 0],
]

export class HijackerUpdateModuleData extends UpdateModuleData {
  m_attachToBone = ''
  m_parachuteName = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Allows hijacker to keep with his hijacked vehicle (though hidden) until it dies, then to become a hijacker once more */
export class HijackerUpdate extends UpdateModule {
  m_targetID: ObjectID = ObjectID.INVALID_ID
  m_ejectPos = new Coord3D()
  m_update = false
  m_isInVehicle = false
  m_wasTargetAirborne = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HijackerUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getHijackerUpdateModuleData(): HijackerUpdateModuleData { return this.getModuleData() as HijackerUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HijackerUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, HijackerUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    // have not flagged for updating
    if (!this.m_update) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (this.m_isInVehicle) {
      const obj = this.getObject()!

      // If hijacker has hijacked a vehicle, he needs to move along with it...
      // Continually reset position of hijacker to match the position of the target.
      const target = this.getTargetObject()
      if (target) {
        obj.setPosition(target.getPosition())
        this.m_wasTargetAirborne = target.isSignificantlyAboveTerrain()
        this.m_ejectPos.set(target.getPosition()!)

        // So, if while I am driving this American war vehicle, I gain skill points, I get to keep them when I wreck the vehicle
        const targetExp = target.getExperienceTracker()
        const jackerExp = obj.getExperienceTracker()
        if (targetExp && jackerExp) {
          const highestLevel = Math.max(targetExp.getVeterancyLevel(), jackerExp.getVeterancyLevel()) as VeterancyLevel
          jackerExp.setVeterancyLevel(highestLevel)
          targetExp.setVeterancyLevel(highestLevel)
        }
      } else {
        // the car we have been "driving" is dead now, and has safely ejected us

        // THIS BLOCK RESTORES HIJACKER TO PARTITION MANAGER AND UNHIDES HIM
        G.ThePartitionManager!.registerObject(obj)

        // so it is time to unhide ourselves and be a pedestrian hijacker again
        if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(false)

        // We won't come back here until and unless we have hijacked another vehicle
        obj.clearStatus(HIDDEN)

        const ai = obj.getAIUpdateInterface()
        if (ai) ai.aiIdle(CommandSourceType.CMD_FROM_AI)

        if (this.m_wasTargetAirborne) {
          const putInContainerTmpl = G.TheThingFactory!.findTemplate(this.getHijackerUpdateModuleData().m_parachuteName)
          if (putInContainerTmpl) {
            const container = G.TheThingFactory!.newObject(putInContainerTmpl, obj.getTeam())!
            container.setPosition(this.m_ejectPos)
            if (container.getContain()!.isValidContainerFor(obj, true)) container.getContain()!.addToContain(obj)
          }
        }

        this.setTargetObject(null)
        this.setIsInVehicle(false)
        this.setUpdate(false)
        this.m_wasTargetAirborne = false
      }
    } else {
      // not in vehicle
      this.m_wasTargetAirborne = false
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  setTargetObject(object: Object | null): void {
    if (object) this.m_targetID = object.getID()
    else this.m_targetID = ObjectID.INVALID_ID
  }

  getTargetObject(): Object | null {
    if (this.m_targetID !== ObjectID.INVALID_ID) return G.TheGameLogic!.findObjectByID(this.m_targetID)
    return null
  }

  setUpdate(u: boolean): void { this.m_update = u }
  setIsInVehicle(i: boolean): void { this.m_isInVehicle = i }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferObjectID(refTo(this, 'm_targetID'))
    xfer.xferCoord3D(this.m_ejectPos)
    xfer.xferBool(refTo(this, 'm_update'))
    xfer.xferBool(refTo(this, 'm_isInVehicle'))
    xfer.xferBool(refTo(this, 'm_wasTargetAirborne'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    const obj = G.TheGameLogic!.findObjectByID(this.m_targetID)
    this.setTargetObject(obj)
  }
}
