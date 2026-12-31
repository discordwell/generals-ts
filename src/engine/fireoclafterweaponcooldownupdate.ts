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

// Translated to TypeScript and changed: FireOCLAfterWeaponCooldownUpdate.cpp and FireOCLAfterWeaponCooldownUpdate.h.

import {
  type FieldParse, G, INI, LOGICFRAMES_PER_SECOND, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectCreationList, SECONDS_PER_LOGICFRAME_REAL, StaticNameKey, type Thing,
  TheWeaponSlotTypeNamesLookupList, UpdateModule, UpdateModuleData, UpdateSleepTime, UpgradeMaskType, UpgradeMux, UpgradeMuxData, WeaponSlotType, type Xfer, mixin, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('FireOCLAfterWeaponCooldownUpdate')

/** Of update, which runs each frame. */
const activation = new UpgradeMaskType()
const conflicting = new UpgradeMaskType()
const maskToCheck = new UpgradeMaskType()

const dataFieldParse: readonly FieldParse<FireOCLAfterWeaponCooldownUpdateModuleData>[] = [
  ['WeaponSlot', INI.parseLookupList, TheWeaponSlotTypeNamesLookupList, 'm_weaponSlot'],
  ['OCL', INI.parseObjectCreationList, null, 'm_ocl'],
  ['MinShotsToCreateOCL', INI.parseUnsignedInt, null, 'm_minShotsRequired'],
  ['OCLLifetimePerSecond', INI.parseUnsignedInt, null, 'm_oclLifetimePerSecond'],
  ['OCLLifetimeMaxCap', INI.parseDurationUnsignedInt, null, 'm_oclMaxFrames'],
  [null, null, null, 0],
]

export class FireOCLAfterWeaponCooldownUpdateModuleData extends UpdateModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_ocl: ObjectCreationList | null = null
  m_weaponSlot: WeaponSlotType = WeaponSlotType.PRIMARY_WEAPON
  m_minShotsRequired = 1
  m_oclLifetimePerSecond = 1000
  m_oclMaxFrames = 1000

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

export interface FireOCLAfterWeaponCooldownUpdate extends UpgradeMux {}
/** Follows the firing of the object. When it stops and all the conditions are met, it creates the specified OCL. */
export class FireOCLAfterWeaponCooldownUpdate extends UpdateModule implements UpgradeMux {
  m_upgradeExecuted = false
  m_valid = false
  m_consecutiveShots = 0
  m_startFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.resetStats()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireOCLAfterWeaponCooldownUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireOCLAfterWeaponCooldownUpdateModuleData(): FireOCLAfterWeaponCooldownUpdateModuleData { return this.getModuleData() as FireOCLAfterWeaponCooldownUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireOCLAfterWeaponCooldownUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireOCLAfterWeaponCooldownUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    const data = this.getFireOCLAfterWeaponCooldownUpdateModuleData()
    this.getUpgradeActivationMasks(activation, conflicting)
    let validThisFrame = true
    let validToFireOCL = true
    const obj = this.getObject()!

    const weapon = obj.getCurrentWeapon()
    if (weapon) {
      // Not the right weapon slot -- it's possible we switched weapons in which case it's possible to fire the OCL.
      if (weapon.getWeaponSlot() !== data.m_weaponSlot) validThisFrame = false
    } else {
      // No weapon selected -- possible to switch off weapons, possible to have just finished firing our weapon.
      validThisFrame = false
    }

    const objectMask = obj.getObjectCompletedUpgradeMask()
    const playerMask = obj.getControllingPlayer()!.getCompletedUpgradeMask()
    maskToCheck.assign(playerMask)
    maskToCheck.set_BitFlags(objectMask)
    if (validThisFrame && !this.testUpgradeConditions(maskToCheck)) {
      // Can't use this period if this object doesn't have any of the upgrades
      validThisFrame = false
      validToFireOCL = false
    }

    const now = G.TheGameLogic!.getFrame()
    if (validThisFrame) {
      if (weapon!.getLastShotFrame() === (now - 1) >>> 0) {
        this.m_consecutiveShots = (this.m_consecutiveShots + 1) >>> 0
        // Our first shot -- so record the frame number so we can easily calculate the time we've been firing!
        if (this.m_consecutiveShots === 1) this.m_startFrame = now
      } else if (weapon!.getPossibleNextShotFrame() < now) {
        // Means we could have shot but didn't!
        if (data.m_minShotsRequired <= this.m_consecutiveShots) this.fireOCL()
      }
    } else if (validToFireOCL) {
      // We've stopped being valid -- which means we may have stopped firing our weapon.
      const weapon = obj.getWeaponInWeaponSlot(data.m_weaponSlot)
      // We switched weapons! Fire OCL!
      if (weapon && data.m_minShotsRequired <= this.m_consecutiveShots) this.fireOCL()
    }

    if (validThisFrame !== this.m_valid) {
      // There has been a validity change, so reset all values!
      this.m_valid = validThisFrame
      this.resetStats()
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  upgradeImplementation(): void {}
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getFireOCLAfterWeaponCooldownUpdateModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getFireOCLAfterWeaponCooldownUpdateModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getFireOCLAfterWeaponCooldownUpdateModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getFireOCLAfterWeaponCooldownUpdateModuleData().m_upgradeMuxData.m_requiresAllTriggers }
  isSubObjectsUpgrade(): boolean { return false }

  resetStats(): void {
    this.m_consecutiveShots = 0
    this.m_startFrame = 0
  }

  fireOCL(): void {
    const data = this.getFireOCLAfterWeaponCooldownUpdateModuleData()
    const obj = this.getObject()

    // Calculate the lifetime of the OCL.
    const now = G.TheGameLogic!.getFrame()
    let seconds = fround(fround((now - this.m_startFrame) >>> 0) * SECONDS_PER_LOGICFRAME_REAL)
    seconds = fround(seconds * fround(fround(data.m_oclLifetimePerSecond) * fround(0.001)))
    let oclFrames = fround(seconds * LOGICFRAMES_PER_SECOND) >>> 0
    oclFrames = Math.min(oclFrames, data.m_oclMaxFrames)

    ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(data.m_ocl, obj, obj, oclFrames)

    this.resetStats()
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
    this.upgradeMuxCRC(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)
    this.upgradeMuxXfer(xfer)

    xfer!.xferBool(refTo(this, 'm_valid'))
    xfer!.xferUnsignedInt(refTo(this, 'm_consecutiveShots'))
    xfer!.xferUnsignedInt(refTo(this, 'm_startFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
    this.upgradeMuxLoadPostProcess()
  }
}
mixin(FireOCLAfterWeaponCooldownUpdate, UpgradeMux)
