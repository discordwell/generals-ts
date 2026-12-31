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

// Translated to TypeScript and changed: RepairDockUpdate.cpp and RepairDockUpdate.h.

import {
  DamageInfo, DamageType, DeathType, DockUpdate, type DockUpdateInterface, DockUpdateModuleData, type FieldParse, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  StaticNameKey, type Thing, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID

const nk = new StaticNameKey('RepairDockUpdate')

/** Of action, which runs each frame. Healing changes nothing in it but `out`. */
const healingInfo = new DamageInfo()

export class RepairDockUpdateModuleData extends DockUpdateModuleData {
  /** time (in frames) something becomes fully repaired. 1 frame, instant heal by default (keeps away from divide by 0's) */
  m_framesForFullHeal = 1

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DockUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<RepairDockUpdateModuleData>[] = [
  ['TimeForFullHeal', INI.parseDurationReal, null, 'm_framesForFullHeal'],
  [null, null, null, 0],
]

/** The action of docking with a structure for repairs */
export class RepairDockUpdate extends DockUpdate {
  /** object we were repairing last */
  m_lastRepair: ObjectID = INVALID_ID
  /** health to add per frame to current docked object */
  m_healthToAddPerFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new RepairDockUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getRepairDockUpdateModuleData(): RepairDockUpdateModuleData {
    return this.getModuleData() as RepairDockUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RepairDockUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, RepairDockUpdateModuleData.buildFieldParse)
    return data
  }

  override getDockUpdateInterface(): DockUpdateInterface | null {
    return this
  }

  /** Do the action while docked. Return true to continue the docking process, false to complete it. */
  override action(docker: Object | null, drone: Object | null = null): boolean {
    // sanity
    if (docker === null) return false

    // get our module data
    const modData = this.getRepairDockUpdateModuleData()

    // get the body module for the docker
    let body = docker.getBodyModule()!

    //
    // no matter if the object is damaged just a little bit, or on the brink of death, we will
    // heal the object over a fixed amount of *TIME* that is specified in the INI file.  Whenever
    // we get a new docker, given its current health we figure out how much health we will add
    // to this docked object each frame so that it is fully healed after the correct amount
    // of time has passed
    //
    // As in the original, whoever comes after a docker that left before he was whole gets the health per frame of that one.
    if (this.m_lastRepair === 0) {
      // save ID of this docker as the last docker
      this.m_lastRepair = docker.getID()

      //
      // figure out how much health we need to add each frame to this object so that it's
      // fully healed at the right time
      //
      this.m_healthToAddPerFrame = fround(fround(body.getMaxHealth() - body.getHealth()) / modData.m_framesForFullHeal)
    }

    // if we're at max health we're done
    if (body.getHealth() >= body.getMaxHealth()) {
      // repair is complete, clear our last docker
      this.m_lastRepair = INVALID_ID

      // returning false will complete the docking process
      return false
    }

    // give us some health buddy
    healingInfo.out.m_actualDamageDealt = 0
    healingInfo.out.m_actualDamageClipped = 0
    healingInfo.out.m_noEffect = false
    healingInfo.in.m_amount = this.m_healthToAddPerFrame
    healingInfo.in.m_sourceID = this.getObject()!.getID()
    healingInfo.in.m_damageType = DamageType.DAMAGE_HEALING
    healingInfo.in.m_deathType = DeathType.DEATH_NONE
    body.attemptHealing(healingInfo)
    if (drone) {
      body = drone.getBodyModule()!
      healingInfo.in.m_amount = body.getMaxHealth()
      body.attemptHealing(healingInfo)
    }

    // stay docked
    return true
  }

  override isRallyPointAfterDockType(): boolean {
    return true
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

    // last repair
    xfer!.xferObjectID(refTo(this, 'm_lastRepair'))

    // health to add per frame
    xfer!.xferReal(refTo(this, 'm_healthToAddPerFrame'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
