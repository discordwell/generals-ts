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

// Translated to TypeScript and changed: FireWeaponUpdate.cpp and FireWeaponUpdate.h.

import {
  type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type Weapon,
  WeaponSlotType, WeaponStatus, type WeaponTemplate, type Xfer, ref, refTo, RTS,
} from './all.ts'

const nk = new StaticNameKey('FireWeaponUpdate')

const dataFieldParse: readonly FieldParse<FireWeaponUpdateModuleData>[] = [
  ['Weapon', INI.parseWeaponTemplate, null, 'm_weaponTemplate'],
  ['InitialDelay', INI.parseDurationUnsignedInt, null, 'm_initialDelayFrames'],
  ['ExclusiveWeaponDelay', INI.parseDurationUnsignedInt, null, 'm_exclusiveWeaponDelay'],
  [null, null, null, 0],
]

export class FireWeaponUpdateModuleData extends UpdateModuleData {
  m_weaponTemplate: WeaponTemplate | null = null
  m_initialDelayFrames = 0
  /** If non-zero, any other weapon having fired this recently will keep us from doing anything */
  m_exclusiveWeaponDelay = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Fires a weapon at its own feet as quickly as the weapon allows. */
export class FireWeaponUpdate extends UpdateModule {
  m_weapon: Weapon | null = null
  declare m_initialDelayFrame: number

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const tmpl = this.getFireWeaponUpdateModuleData().m_weaponTemplate
    if (tmpl) {
      this.m_weapon = G.TheWeaponStore!.allocateNewWeapon(tmpl, WeaponSlotType.PRIMARY_WEAPON)
      this.m_weapon!.loadAmmoNow(this.getObject())
    }

    this.m_initialDelayFrame = (G.TheGameLogic!.getFrame() + this.getFireWeaponUpdateModuleData().m_initialDelayFrames) >>> 0
  }

  override destroy(): void {
    if (this.m_weapon) this.m_weapon.destroy()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireWeaponUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireWeaponUpdateModuleData(): FireWeaponUpdateModuleData { return this.getModuleData() as FireWeaponUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireWeaponUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireWeaponUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    if (G.TheGameLogic!.getFrame() < this.m_initialDelayFrame) return UpdateSleepTime.UPDATE_SLEEP_NONE

    // If my weapon is ready, shoot it.
    if (this.isOkayToFire()) this.m_weapon!.forceFireWeapon(this.getObject(), this.getObject()!.getPosition())
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  isOkayToFire(): boolean {
    const me = this.getObject()!
    const data = this.getFireWeaponUpdateModuleData()

    if (this.m_weapon === null) return false

    // Weapon is reloading
    if (this.m_weapon.getStatus() !== WeaponStatus.READY_TO_FIRE) return false

    if (!RTS.GENERALS && me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false

    // Firing a real weapon suppresses this module
    if (data.m_exclusiveWeaponDelay > 0 && G.TheGameLogic!.getFrame() < (me.getLastShotFiredFrame() + data.m_exclusiveWeaponDelay) >>> 0) return false

    return true
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferSnapshot(this.m_weapon)

    if (version.value >= 2) xfer!.xferUnsignedInt(refTo(this, 'm_initialDelayFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
