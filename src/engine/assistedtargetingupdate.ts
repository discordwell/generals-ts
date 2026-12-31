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

// Translated to TypeScript and changed: AssistedTargetingUpdate.cpp and AssistedTargetingUpdate.h.

import {
  CommandSourceType, type FieldParse, G, INI, type LaserUpdate, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, StaticNameKey, TheWeaponSlotTypeNamesLookupList, type Thing, type ThingTemplate,
  UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponLockType, WeaponSlotType, WeaponStatus, type Xfer, ref, RTS,
} from './all.ts'

const nk = new StaticNameKey('AssistedTargetingUpdate')
const key_LaserUpdate = new StaticNameKey('LaserUpdate')

const dataFieldParse: readonly FieldParse<AssistedTargetingUpdateModuleData>[] = [
  ['AssistingClipSize', INI.parseInt, null, 'm_clipSize'],
  ['AssistingWeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_weaponSlot'],
  ['LaserFromAssisted', INI.parseAsciiString, null, 'm_laserFromAssistedName'],
  ['LaserToTarget', INI.parseAsciiString, null, 'm_laserToTargetName'],
  [null, null, null, 0],
]

export class AssistedTargetingUpdateModuleData extends UpdateModuleData {
  m_clipSize: number = 1
  m_weaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON

  m_laserFromAssistedName: string = ''
  m_laserToTargetName: string = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Outside influences can tell me to attack something out of my normal targeting range */
export class AssistedTargetingUpdate extends UpdateModule {
  m_laserFromAssisted: ThingTemplate | null = null
  m_laserToTarget: ThingTemplate | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    if (RTS.GENERALS) {
      this.findLasers()
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    }
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AssistedTargetingUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAssistedTargetingUpdateModuleData(): AssistedTargetingUpdateModuleData { return this.getModuleData() as AssistedTargetingUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AssistedTargetingUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, AssistedTargetingUpdateModuleData.buildFieldParse)
    return data
  }

  isFreeToAssist(): boolean {
    // The reload times of my two weapons are tied together, so Ready is indicitive of either.
    const me = this.getObject()!
    if (!me.isAbleToAttack()) return false // This will cover under construction among other things

    const weapon = me.getCurrentWeapon()
    return weapon !== null && weapon.getStatus() === WeaponStatus.READY_TO_FIRE
  }

  assistAttack(requestingObject: Object | null, victimObject: Object | null): void {
    const md = this.getAssistedTargetingUpdateModuleData()
    const me = this.getObject()!
    if (!me.getAI()) return

    // lock it just till the weapon is empty or the attack is "done"
    me.setWeaponLock(md.m_weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
    me.getAI()!.aiAttackObject(victimObject, md.m_clipSize, CommandSourceType.CMD_FROM_AI)

    if (this.m_laserFromAssisted) this.makeFeedbackLaser(this.m_laserFromAssisted, requestingObject, me)
    if (this.m_laserToTarget) this.makeFeedbackLaser(this.m_laserToTarget, me, victimObject)
  }

  makeFeedbackLaser(laserTemplate: ThingTemplate | null, from: Object | null, to: Object | null): void {
    if (!this.getObject()!.getControllingPlayer()) return

    const laserTeam = this.getObject()!.getControllingPlayer()!.getDefaultTeam()
    const laser = G.TheThingFactory!.newObject(laserTemplate, laserTeam)
    if (!laser) return

    // Give it a good basis in reality to ensure it can draw when on screen.
    if (!RTS.GENERALS) laser.setPosition(from!.getPosition())

    const draw = laser.getDrawable()!
    const update = draw.findClientUpdateModule(key_LaserUpdate.key()) as LaserUpdate | null
    if (!update) {
      G.TheGameLogic!.destroyObject(laser)
      return
    }

    update.initLaser(this.getObject(), to, from!.getPosition(), to!.getPosition(), '')
  }

  override update(): UpdateSleepTime {
    this.findLasers()
    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  /** A fault of Zero Hour that stays: both lasers get the template of LaserFromAssisted, and nobody reads LaserToTarget. */
  private findLasers(): void {
    const d = this.getAssistedTargetingUpdateModuleData()

    this.m_laserFromAssisted = G.TheThingFactory!.findTemplate(d.m_laserFromAssistedName)
    this.m_laserToTarget = G.TheThingFactory!.findTemplate(RTS.GENERALS ? d.m_laserToTargetName : d.m_laserFromAssistedName)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: the initial version. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    this.findLasers()

    // extend base class
    super.loadPostProcess()
  }
}
