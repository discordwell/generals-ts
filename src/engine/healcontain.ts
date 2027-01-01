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

// Translated to TypeScript and changed: HealContain.cpp and HealContain.h.

import {
  DamageInfo, DamageType, DeathType, ExitDoorType, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, OpenContain, OpenContainModuleData,
  StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, type Coord3D, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('HealContain')

export class HealContainModuleData extends OpenContainModuleData {
  m_framesForFullHeal = 0 // time (in frames) something becomes fully healed

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<HealContainModuleData>[] = [
  ['TimeForFullHeal', INI.parseDurationUnsignedInt, null, 'm_framesForFullHeal'],
  [null, null, null, 0],
]

const healInfo = new DamageInfo()

/** The healing container ... bright white light ahhhhh goes here */
export class HealContain extends OpenContain {
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new HealContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getHealContainModuleData(): HealContainModuleData | null { return this.getModuleData() as HealContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new HealContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, HealContainModuleData.buildFieldParse)
    return data
  }

  override isHealContain(): boolean { return true } // true when container only contains units while healing (not a transport!)
  override isTunnelContain(): boolean { return false }

  /** A closed fault: who was healed stayed at the door, for only whoever is made here knew of the building's rally point. */
  override getRallyPoint(): Coord3D | null {
    const own = super.getRallyPoint()
    if (own || !Pro.repairs) return own
    const exit = this.getObject()!.getObjectExitInterface()
    return exit && exit !== this.getContainExitInterface() ? exit.getRallyPoint() : null
  }

  /** Per frame update */
  override update(): UpdateSleepTime {
    // extending functionality
    super.update()

    // get the module data
    const modData = this.getHealContainModuleData()!

    //
    // for each of our objects, we give them a little health each frame so that when the
    // the TimeTillHealed is up, the object will exit and be fully healed
    //
    const list = this.getContainList()
    let it = 0
    while (it >= 0 && it < list.length) {
      const obj = list[it]!
      // the next one, since an exit takes this one out of the list
      const next = list[it + 1]

      // do the healing on this object
      const doneHealing = this.doHeal(obj, modData.m_framesForFullHeal)

      // if we're done healing, we need to remove us from the healing container
      if (doneHealing === true) {
        const exitDoor = this.reserveDoorForExit(obj.getTemplate(), obj)
        if (exitDoor !== ExitDoorType.DOOR_NONE_AVAILABLE) this.exitObjectViaDoor(obj, exitDoor)
      }

      it = next ? list.indexOf(next) : -1
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** Do the healing for a single object for a single frame. */
  doHeal(obj: Object | null, framesForFullHeal: number): boolean {
    let doneHealing = false

    // setup the healing damageInfo structure with all but the amount
    healInfo.in.m_damageType = DamageType.DAMAGE_HEALING
    healInfo.in.m_deathType = DeathType.DEATH_NONE
    healInfo.in.m_sourceID = this.getObject()!.getID()
    healInfo.out.m_actualDamageDealt = 0
    healInfo.out.m_actualDamageClipped = 0
    healInfo.out.m_noEffect = false

    // get body module of the thing to heal
    const body = obj!.getBodyModule()!

    // if we've been in here long enough ... set our health to max
    if ((G.TheGameLogic!.getFrame() - obj!.getContainedByFrame()) >>> 0 >= framesForFullHeal) {
      // set the amount to max just to be sure we're at the top
      healInfo.in.m_amount = body.getMaxHealth()

      // set max health
      body.attemptHealing(healInfo)

      // we're done healing
      doneHealing = true
    } else {
      //
      // given the *whole* time it would take to heal this object, lets pretend that the
      // object is at zero health ... and give it a sliver of health as if it were at 0 health
      // and would be fully healed at 'framesForFullHeal'
      //
      healInfo.in.m_amount = fround(body.getMaxHealth() / fround(framesForFullHeal))

      // do the healing
      body.attemptHealing(healInfo)
    }

    // return if we're done healing
    return doneHealing
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }
}
