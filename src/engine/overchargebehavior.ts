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

// Translated to TypeScript and changed: OverchargeBehavior.cpp and OverchargeBehavior.h.
//
// Objects with this behavior module get the ability to produce more power for a short amount of time. During this "overcharge" state object health is slowly reduced.

import {
  type BodyDamageType, DamageInfo, type DamageModuleInterface, DamageType, DeathType, type FieldParse, G, INI, LOGICFRAMES_PER_SECOND, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse,
  type NameKeyType, type Player, RadarEventType, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('OverchargeBehavior')

// of update()
const damageInfo = new DamageInfo()

const dataFieldParse: readonly FieldParse<OverchargeBehaviorModuleData>[] = [
  ['HealthPercentToDrainPerSecond', INI.parsePercentToReal, null, 'm_healthPercentToDrainPerSecond'],
  ['NotAllowedWhenHealthBelowPercent', INI.parsePercentToReal, null, 'm_notAllowedWhenHealthBelowPercent'],
  [null, null, null, 0],
]

export class OverchargeBehaviorModuleData extends UpdateModuleData {
  /** when active, this much health is drained */
  m_healthPercentToDrainPerSecond: number = 0
  /** you cannot overcharge when object is below this health % */
  m_notAllowedWhenHealthBelowPercent: number = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export abstract class OverchargeBehaviorInterface {
  abstract toggle(): void
  abstract enable(enable: boolean): void
  abstract isOverchargeActive(): boolean
}

export class OverchargeBehavior extends UpdateModule implements DamageModuleInterface, OverchargeBehaviorInterface {
  /** Overcharge is currently on/off for this object */
  m_overchargeActive: boolean = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    // start off sleeping forever until we become active
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new OverchargeBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getOverchargeBehaviorModuleData(): OverchargeBehaviorModuleData { return this.getModuleData() as OverchargeBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new OverchargeBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, OverchargeBehaviorModuleData.buildFieldParse)
    return data
  }

  override getOverchargeBehaviorInterface(): OverchargeBehaviorInterface | null { return this }
  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  override getDamage(): DamageModuleInterface | null { return this }

  override update(): UpdateSleepTime {
    // if the overcharge is active we need to take away some life
    if (this.m_overchargeActive) {
      const us = this.getObject()!

      // get mod data
      const modData = this.getOverchargeBehaviorModuleData()

      // do some damage
      const body = us.getBodyModule()!
      damageInfo.in.m_sourceTemplate = null
      damageInfo.out.m_actualDamageDealt = 0
      damageInfo.out.m_actualDamageClipped = 0
      damageInfo.out.m_noEffect = false
      damageInfo.in.m_amount = fround(fround(body.getMaxHealth() * modData.m_healthPercentToDrainPerSecond) / LOGICFRAMES_PER_SECOND)
      damageInfo.in.m_sourceID = us.getID()
      damageInfo.in.m_damageType = DamageType.DAMAGE_PENALTY
      damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
      us.attemptDamage(damageInfo)

      // see if our health is below the allowable threshold
      if (body.getHealth() < fround(body.getMaxHealth() * modData.m_notAllowedWhenHealthBelowPercent)) {
        // turn off the overcharge
        this.enable(false)

        // do some UI info for the local user if this is theirs
        if (G.ThePlayerList!.getLocalPlayer() === us.getControllingPlayer()) {
          // print msg
          G.TheInGameUI!.message_AsciiString('GUI:OverchargeExhausted')

          // do radar event
          G.TheRadar!.createEvent(us.getPosition(), RadarEventType.RADAR_EVENT_INFORMATION)
        }

        // This takes back the sleep that enable() has just set, as in the C++.
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDamage(damageInfo: DamageInfo | null): void {}
  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  /** Flip the state of our 'overcharge-ness' */
  toggle(): void {
    // just toggle using enable()
    this.enable(!this.m_overchargeActive)
  }

  /** Enable or disable an overcharge */
  enable(enable: boolean): void {
    const us = this.getObject()!

    if (enable === false) {
      // if we're turned on, turn off
      if (this.m_overchargeActive === true) {
        // make sure to NOT extend rods for purpose of maintaining proper model condition
        for (const umi of this.getObject()!.getBehaviorModules()) {
          const ppui = umi.getPowerPlantUpdateInterface()
          if (ppui) ppui.extendRods(false)
        }

        const player = us.getControllingPlayer()
        if (player) player.removePowerBonus(us)

        // we are no longer active
        this.m_overchargeActive = false

        // sleep forever
        this.setWakeFrame(us, UpdateSleepTime.UPDATE_SLEEP_FOREVER)
      }
    } else {
      // if we're turned off, turn on
      if (this.m_overchargeActive === false) {
        // make sure to extend rods for purpose of maintaining proper model condition
        for (const umi of this.getObject()!.getBehaviorModules()) {
          const ppui = umi.getPowerPlantUpdateInterface()
          if (ppui) ppui.extendRods(true)
        }

        // add the power bonus
        const player = us.getControllingPlayer()
        if (player) player.addPowerBonus(us)

        // we are now active
        this.m_overchargeActive = true

        // need to update every frame now
        this.setWakeFrame(us, UpdateSleepTime.UPDATE_SLEEP_NONE)
      }
    }
  }

  isOverchargeActive(): boolean { return this.m_overchargeActive }

  /** we have some work to do when this module goes away */
  override onDelete(): void {
    // if we haven't been upgraded there is nothing to clean up
    if (this.m_overchargeActive === false) return

    // remove the power bonus from the player
    const player = this.getObject()!.getControllingPlayer()
    if (player) player.removePowerBonus(this.getObject())

    this.m_overchargeActive = false
  }

  /** object containing upgrade has changed teams */
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // do nothing if we haven't upgraded yet
    if (this.m_overchargeActive === false) return

    if (this.getObject()!.isDisabled()) return

    // remove power bonus from old owner
    if (oldOwner) oldOwner.removePowerBonus(this.getObject())

    // add power bonus to the new owner
    if (newOwner) newOwner.addPowerBonus(this.getObject())
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // overcharge active
    xfer!.xferBool(refTo(this, 'm_overchargeActive'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    // Our effect is a fire and forget effect, not an upgrade state that is itself saved, so need to re-fire.
    if (this.m_overchargeActive && this.getObject()!.getControllingPlayer()) this.getObject()!.getControllingPlayer()!.addPowerBonus(this.getObject())
  }
}
