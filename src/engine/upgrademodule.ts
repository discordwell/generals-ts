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

// Translated to TypeScript and changed: UpgradeModule.cpp and UpgradeModule.h, and from Module.cpp the four functions of UpgradeMuxData.

import {
  BehaviorModule, BehaviorModuleData, FXList, type FieldParse, G, INI, ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type Object, type Thing, UpgradeMaskType, type Xfer, mixin,
  ref, refTo, stricmp,
} from './all.ts'

export abstract class UpgradeModuleInterface {
  abstract isAlreadyUpgraded(): boolean
  abstract attemptUpgrade(keyMask: UpgradeMaskType): boolean
  abstract wouldUpgrade(keyMask: UpgradeMaskType): boolean
  abstract resetUpgrade(keyMask: UpgradeMaskType): boolean
  abstract isSubObjectsUpgrade(): boolean
  abstract forceRefreshUpgrade(): void
  abstract testUpgradeConditions(keyMask: UpgradeMaskType): boolean
}

/** does NOT inherit from ModuleData. */
export class UpgradeMuxData {
  m_triggerUpgradeNames: string[] = []
  m_activationUpgradeNames: string[] = []
  m_conflictingUpgradeNames: string[] = []
  m_removalUpgradeNames: string[] = []
  m_fxListUpgrade: FXList | null = null
  /** Activation only supports a single name currently */
  m_activationMask: UpgradeMaskType = new UpgradeMaskType()
  /** Conflicts support multiple listings, and they are an OR */
  m_conflictingMask: UpgradeMaskType = new UpgradeMaskType()
  m_requiresAllTriggers = false

  static getFieldParse(): readonly FieldParse<UpgradeMuxData>[] { return dataFieldParse }

  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    // already computed.
    if (this.m_activationUpgradeNames.length !== 0 || this.m_conflictingUpgradeNames.length !== 0) {
      this.m_activationMask.clear()
      this.m_conflictingMask.clear()

      for (const it of this.m_activationUpgradeNames) {
        const theTemplate = G.TheUpgradeCenter!.findUpgrade(it)
        if (!theTemplate) throw new Error(`INI_INVALID_DATA: An upgrade module references '${it}', which is not an Upgrade`)

        this.m_activationMask.set_BitFlags(theTemplate.getUpgradeMask())
      }

      for (const it of this.m_conflictingUpgradeNames) {
        const theTemplate = G.TheUpgradeCenter!.findUpgrade(it)
        if (!theTemplate) throw new Error(`INI_INVALID_DATA: An upgrade module references '${it}', which is not an Upgrade`)
        this.m_conflictingMask.set_BitFlags(theTemplate.getUpgradeMask())
      }

      // We set the trigger upgrade names with the activationUpgradeNames entries to be used later.
      // We have to do this because the activationUpgradeNames are toasted just below.
      this.m_triggerUpgradeNames = this.m_activationUpgradeNames

      // Clear the names now that we've cached the values!
      this.m_activationUpgradeNames = []
      this.m_conflictingUpgradeNames = []
    }
    activation.assign(this.m_activationMask)
    conflicting.assign(this.m_conflictingMask)
  }

  performUpgradeFX(obj: Object | null): void {
    if (this.m_fxListUpgrade) {
      FXList.doFXObj(this.m_fxListUpgrade, obj)
    }
  }

  muxDataProcessUpgradeRemoval(obj: Object | null): void {
    for (const it of this.m_removalUpgradeNames) {
      const theTemplate = G.TheUpgradeCenter!.findUpgrade(it)
      if (!theTemplate) throw new Error(`INI_INVALID_DATA: An upgrade module references '${it}', which is not an Upgrade`)

      obj!.removeUpgrade(theTemplate)
    }
  }

  isTriggeredBy(upgrade: string): boolean {
    for (const trigger of this.m_triggerUpgradeNames) {
      if (stricmp(trigger, upgrade) === 0) {
        return true
      }
    }

    return false
  }
}

const dataFieldParse: readonly FieldParse<UpgradeMuxData>[] = [
  ['TriggeredBy', INI.parseAsciiStringVector, null, 'm_activationUpgradeNames'],
  ['ConflictsWith', INI.parseAsciiStringVector, null, 'm_conflictingUpgradeNames'],
  ['RemovesUpgrades', INI.parseAsciiStringVector, null, 'm_removalUpgradeNames'],
  ['FXListUpgrade', INI.parseFXList, null, 'm_fxListUpgrade'],
  ['RequiresAllTriggers', INI.parseBool, null, 'm_requiresAllTriggers'],
  [null, null, null, 0],
]

// What getUpgradeActivationMasks fills. Nobody needs the two any more when an upgrade begins.
const activation = new UpgradeMaskType()
const conflicting = new UpgradeMaskType()

export abstract class UpgradeMux extends UpgradeModuleInterface {
  /** Upgrade only executes once */
  m_upgradeExecuted = false

  override isAlreadyUpgraded(): boolean {
    return this.m_upgradeExecuted
  }

  /** ***DANGER! DANGER! Don't use this, unless you are forcing an already made upgrade to refresh!! */
  override forceRefreshUpgrade(): void {
    if (this.m_upgradeExecuted) {
      // Only do this if we've already made the upgrade!
      this.upgradeImplementation()
    }
  }

  override attemptUpgrade(keyMask: UpgradeMaskType): boolean {
    if (this.wouldUpgrade(keyMask)) {
      // If I have an activation condition, and I haven't activated, and this key matches my condition.
      this.giveSelfUpgrade()
      return true
    }
    return false
  }

  override wouldUpgrade(keyMask: UpgradeMaskType): boolean {
    this.getUpgradeActivationMasks(activation, conflicting)

    // Make sure we have activation conditions and we haven't performed the upgrade already.
    if (activation.any() && keyMask.any() && !this.m_upgradeExecuted) {
      // Okay, make sure we don't have any conflicting upgrades
      if (!keyMask.testForAny(conflicting)) {
        // Finally check to see if our upgrade conditions match.
        if (this.requiresAllActivationUpgrades()) {
          // Make sure ALL triggers requirements are upgraded
          if (keyMask.testForAll(activation)) {
            return true
          }
        } else {
          // Check if ANY trigger requirements are met.
          if (keyMask.testForAny(activation)) {
            return true
          }
        }
      }
    }
    // We can't upgrade!
    return false
  }

  override resetUpgrade(keyMask: UpgradeMaskType): boolean {
    this.getUpgradeActivationMasks(activation, conflicting)
    if (keyMask.testForAny(activation) && this.m_upgradeExecuted) {
      this.m_upgradeExecuted = false
      return true
    }
    return false
  }

  override testUpgradeConditions(keyMask: UpgradeMaskType): boolean {
    this.getUpgradeActivationMasks(activation, conflicting)

    // Okay, make sure we don't have any conflicting upgrades
    if (!keyMask.any() || !keyMask.testForAny(conflicting)) {
      // Make sure we have activation conditions
      if (activation.any()) {
        // Finally check to see if our upgrade conditions match.
        if (this.requiresAllActivationUpgrades()) {
          // Make sure ALL triggers requirements are upgraded
          if (keyMask.testForAll(activation)) {
            return true
          }
        } else {
          // Check if ANY trigger requirements are met.
          if (keyMask.testForAny(activation)) {
            return true
          }
        }
      } else {
        // This *upgrade* is relying only on not having conflicts.
        return true
      }
    }
    // We can't upgrade!
    return false
  }

  setUpgradeExecuted(e: boolean): void { this.m_upgradeExecuted = e }

  /** Here's the actual work of Upgrading */
  abstract upgradeImplementation(): void
  abstract getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void
  /** perform the associated fx list */
  abstract performUpgradeFX(): void
  abstract requiresAllActivationUpgrades(): boolean
  abstract processUpgradeRemoval(): void

  giveSelfUpgrade(): void {
    // If I have an activation condition, and I haven't activated, and this key matches my condition.
    this.performUpgradeFX()
    this.processUpgradeRemoval() // Need to execute removals first, to prevent both being on for a moment.
    this.upgradeImplementation()
    this.setUpgradeExecuted(true)
  }

  upgradeMuxCRC(xfer: Xfer | null): void {
    // just call the regular xfer, it's simple
    this.upgradeMuxXfer(xfer)
  }

  upgradeMuxXfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // upgrade executed
    xfer!.xferBool(refTo(this as UpgradeMux, 'm_upgradeExecuted'))
  }

  upgradeMuxLoadPostProcess(): void {}
}

export class UpgradeModuleData extends BehaviorModuleData {
  m_upgradeMuxData = new UpgradeMuxData()

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

export interface UpgradeModule extends UpgradeMux {}
export abstract class UpgradeModule extends BehaviorModule implements UpgradeMux {
  m_upgradeExecuted = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  getUpgradeModuleData(): UpgradeModuleData { return this.getModuleData() as UpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new UpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, UpgradeModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return ModuleInterfaceType.MODULEINTERFACE_UPGRADE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }

  isTriggeredBy(upgrade: string): boolean { return this.getUpgradeModuleData().m_upgradeMuxData.isTriggeredBy(upgrade) }

  processUpgradeRemoval(): void {
    // I can't take it any more.  Let the record show that I think the UpgradeMux multiple inheritence is CRAP.
    this.getUpgradeModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject())
  }

  requiresAllActivationUpgrades(): boolean {
    return this.getUpgradeModuleData().m_upgradeMuxData.m_requiresAllTriggers
  }

  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getUpgradeModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }

  performUpgradeFX(): void {
    this.getUpgradeModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject())
  }

  abstract upgradeImplementation(): void
  abstract isSubObjectsUpgrade(): boolean

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)

    this.upgradeMuxCRC(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    this.upgradeMuxXfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    this.upgradeMuxLoadPostProcess()
  }
}
mixin(UpgradeModule, UpgradeMux)
