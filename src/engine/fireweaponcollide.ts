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

// Translated to TypeScript and changed: FireWeaponCollide.cpp and FireWeaponCollide.h.

import {
  CollideModule, CollideModuleData, type Coord3D, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusMaskType, StaticNameKey,
  type Thing, type Weapon, WeaponSlotType, type WeaponTemplate, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('FireWeaponCollide')

const dataFieldParse: readonly FieldParse<FireWeaponCollideModuleData>[] = [
  ['CollideWeapon', INI.parseWeaponTemplate, null, 'm_collideWeaponTemplate'],
  ['FireOnce', INI.parseBool, null, 'm_fireOnce'],
  ['RequiredStatus', ObjectStatusMaskType.parseFromINI, null, 'm_requiredStatus'],
  ['ForbiddenStatus', ObjectStatusMaskType.parseFromINI, null, 'm_forbiddenStatus'],
  [null, null, null, 0],
]

export class FireWeaponCollideModuleData extends CollideModuleData {
  m_collideWeaponTemplate: WeaponTemplate | null = null
  m_requiredStatus = new ObjectStatusMaskType()
  m_forbiddenStatus = new ObjectStatusMaskType()
  m_fireOnce = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    CollideModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Shoot something that collides with me every frame with my weapon */
export class FireWeaponCollide extends CollideModule {
  m_collideWeapon: Weapon | null = null
  declare m_everFired: boolean

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_collideWeapon = G.TheWeaponStore!.allocateNewWeapon(this.getFireWeaponCollideModuleData().m_collideWeaponTemplate, WeaponSlotType.PRIMARY_WEAPON)
    this.m_everFired = false
  }

  override destroy(): void {
    if (this.m_collideWeapon) this.m_collideWeapon.destroy()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireWeaponCollide(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireWeaponCollideModuleData(): FireWeaponCollideModuleData { return this.getModuleData() as FireWeaponCollideModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireWeaponCollideModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireWeaponCollideModuleData.buildFieldParse)
    return data
  }

  override onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void {
    if (other === null) return // Don't shoot the ground

    const me = this.getObject()

    // This will fire at you every frame, because multiple people could be colliding and we want to hurt them all.
    if (this.shouldFireWeapon()) {
      this.m_collideWeapon!.loadAmmoNow(me)
      this.m_collideWeapon!.fireWeapon(me, other)
    }
  }

  shouldFireWeapon(): boolean {
    const d = this.getFireWeaponCollideModuleData()

    const status = this.getObject()!.getStatusBits()

    // We need all required status or else we fail
    if (!status.testForAll(d.m_requiredStatus)) return false

    // If we have any forbidden statii, then fail
    if (status.testForAny(d.m_forbiddenStatus)) return false

    // can only fire once ever. The original never sets m_everFired, so FireOnce does nothing
    if (this.m_everFired && d.m_fireOnce) return false

    return true
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // weapon
    const collideWeaponPresent = ref(this.m_collideWeapon ? true : false)
    xfer!.xferBool(collideWeaponPresent)
    if (collideWeaponPresent.value) {
      xfer!.xferSnapshot(this.m_collideWeapon)
    }

    // ever fired
    xfer!.xferBool(refTo(this, 'm_everFired'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
