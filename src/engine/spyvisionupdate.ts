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

// Translated to TypeScript and changed: SpyVisionUpdate.cpp and SpyVisionUpdate.h.

import {
  type FieldParse, G, INI, KINDOFMASK_NONE, KindOfMaskType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Player, Relationship, StaticNameKey, type Thing,
  UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, type Xfer, mixin, ref, refTo, RTS, Pro,
} from './all.ts'

const UINT_MAX = 0xffffffff

const nk = new StaticNameKey('SpyVisionUpdate')

const dataFieldParse: readonly FieldParse<SpyVisionUpdateModuleData>[] = [
  ['NeedsUpgrade', INI.parseBool, null, 'm_needsUpgrade'],
  ['SelfPowered', INI.parseBool, null, 'm_selfPowered'],
  ['SelfPoweredDuration', INI.parseDurationUnsignedInt, null, 'm_selfPoweredDuration'],
  ['SelfPoweredInterval', INI.parseDurationUnsignedInt, null, 'm_selfPoweredInterval'],
  ['SpyOnKindof', KindOfMaskType.parseFromINI, null, 'm_spyOnKindof'],
  [null, null, null, 0],
]

export class SpyVisionUpdateModuleData extends UpdateModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_needsUpgrade = false
  m_selfPowered = false
  m_selfPoweredDuration = 0
  m_selfPoweredInterval = 0
  m_spyOnKindof = KINDOFMASK_NONE.clone()

  constructor() {
    super()
    this.m_spyOnKindof.flip()
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

export interface SpyVisionUpdate extends UpgradeMux {}
/** Special Power will spy on the vision of all enemy players. */
export class SpyVisionUpdate extends UpdateModule implements UpgradeMux {
  m_upgradeExecuted = false
  m_deactivateFrame = 0
  /** sabotaged, emp'd, etc. */
  m_disabledUntilFrame = 0
  m_currentlyActive = false
  m_resetTimersNextUpdate = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpyVisionUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpyVisionUpdateModuleData(): SpyVisionUpdateModuleData { return this.getModuleData() as SpyVisionUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpyVisionUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpyVisionUpdateModuleData.buildFieldParse)
    return data
  }

  override getSpyVisionUpdate(): SpyVisionUpdate | null { return this }
  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE }
  override getUpgrade(): UpgradeModuleInterface | null { return this }

  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void { this.getSpyVisionUpdateModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting) }
  performUpgradeFX(): void { this.getSpyVisionUpdateModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getSpyVisionUpdateModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getSpyVisionUpdateModuleData().m_upgradeMuxData.m_requiresAllTriggers }
  isSubObjectsUpgrade(): boolean { return false }

  activateSpyVision(duration: number): void {
    const now = G.TheGameLogic!.getFrame()
    if (duration === 0) this.m_deactivateFrame = UINT_MAX
    else this.m_deactivateFrame = (now + duration) >>> 0

    this.doActivationWork(this.getObject()!.getControllingPlayer(), true)

    if (duration === 0) this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    else this.setWakeFrame(this.getObject(), UPDATE_SLEEP(duration))
  }

  setDisabledUntilFrame(frame: number): void {
    const now = G.TheGameLogic!.getFrame()
    if (frame > now) {
      // Turn off the spy vision now since we are disabled
      if (this.m_currentlyActive) this.doActivationWork(this.getObject()!.getControllingPlayer(), false)

      // When should we wake up?
      this.m_disabledUntilFrame = frame

      // Mark it so we can turn it on again on next update.
      this.m_resetTimersNextUpdate = true

      // Now sleep until the disabled has expired. If it's expired again when we come back due to another
      // sabotage or something else... we'll do the same thing over again.
      this.setWakeFrame(this.getObject(), (this.m_disabledUntilFrame - now) | 0)
    } else {
      // Else it is a wakeup message.  Update does the turning on.
      this.m_disabledUntilFrame = now
      this.m_resetTimersNextUpdate = true
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    }
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    if (this.m_currentlyActive && !RTS.GENERALS) {
      // If on, flick the switch real fast to get everything to update for the new owner
      this.doActivationWork(oldOwner, false)
      this.doActivationWork(newOwner, true)
    }
  }

  override onDisabledEdge(nowDisabled: boolean): void {
    if (nowDisabled) this.setDisabledUntilFrame(UINT_MAX)
    else this.setDisabledUntilFrame(0)
  }

  override update(): UpdateSleepTime {
    const data = this.getSpyVisionUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()

    // Once disable has complete and we are waking up from it, then reset the interval so
    // it has to wait before going on again. If it doesn't have an interval, we turn it on
    // immediately, but only for self powered objects.
    if (this.m_resetTimersNextUpdate) {
      this.m_resetTimersNextUpdate = false

      if (data.m_selfPowered) {
        if (data.m_selfPoweredInterval === 0) {
          // It's an always on self-powered special. So turn it back on now.
          this.doActivationWork(this.getObject()!.getControllingPlayer(), true)
          return UpdateSleepTime.UPDATE_SLEEP_FOREVER
        } else {
          // Reset the interval timer via sleeping (so we have to wait a longer time before going on)
          return UPDATE_SLEEP(data.m_selfPoweredInterval)
        }
      }
    }

    if (this.m_currentlyActive && this.m_deactivateFrame <= G.TheGameLogic!.getFrame()) {
      // Turn off SpyVision.
      this.doActivationWork(this.getObject()!.getControllingPlayer(), false)

      this.m_deactivateFrame = 0
    } else if (!this.m_currentlyActive && data.m_selfPowered) {
      this.doActivationWork(this.getObject()!.getControllingPlayer(), true)
      if (data.m_selfPoweredDuration === 0) this.m_deactivateFrame = UINT_MAX
      else this.m_deactivateFrame = (now + data.m_selfPoweredDuration) >>> 0
    }

    if (data.m_selfPowered) {
      if (this.m_currentlyActive) return UPDATE_SLEEP(data.m_selfPoweredDuration)
      else return UPDATE_SLEEP(data.m_selfPoweredInterval)
    }

    return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  doActivationWork(playerToSetFor: Player | null, setting: boolean): void {
    const data = this.getSpyVisionUpdateModuleData()
    if (playerToSetFor === null || G.ThePlayerList === null) return

    for (let i = 0; i < G.ThePlayerList.getPlayerCount(); ++i) {
      const player = G.ThePlayerList.getNthPlayer(i)!
      // With the repairs each player knows whether he is spied on, also when he is no enemy any more.
      if (playerToSetFor.getRelationship(player.getDefaultTeam()) === Relationship.ENEMIES || (Pro.repairs && !RTS.GENERALS && !setting)) {
        player.setUnitsVisionSpied(setting, data.m_spyOnKindof, playerToSetFor.getPlayerIndex())
      }
    }

    this.m_currentlyActive = setting
  }

  override onDelete(): void {
    // If I was left on at the time of death, then turn me off.
    if (this.m_currentlyActive) this.doActivationWork(this.getObject()!.getControllingPlayer(), false)
  }

  upgradeImplementation(): void {
    const data = this.getSpyVisionUpdateModuleData()
    if (data.m_needsUpgrade && !this.isAlreadyUpgraded()) {
      this.activateSpyVision(data.m_selfPoweredDuration) // If zero, will turn on permanently.  And it does the wake up setting
    }
  }

  /** Who spies on whom is not saved, and is known by who is at it (Player.m_spies). */
  override loadPostProcess(): void {
    super.loadPostProcess()
    const owner = this.getObject()!.getControllingPlayer()
    if (!Pro.repairs || RTS.GENERALS || !this.m_currentlyActive || owner === null) return
    for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); ++i) {
      const player = G.ThePlayerList!.getNthPlayer(i)!
      if (owner.getRelationship(player.getDefaultTeam()) === Relationship.ENEMIES) player.m_spies.push({ whichUnits: this.getSpyVisionUpdateModuleData().m_spyOnKindof, byWhom: owner.getPlayerIndex() })
    }
  }

  /** Whether the upgrade was executed is not saved, as in the original. */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_deactivateFrame'))

    if (RTS.GENERALS) this.m_currentlyActive = this.m_deactivateFrame !== 0
    else xfer!.xferBool(refTo(this, 'm_currentlyActive'))

    if (version.value >= 2) {
      xfer!.xferBool(refTo(this, 'm_resetTimersNextUpdate'))
      xfer!.xferUnsignedInt(refTo(this, 'm_disabledUntilFrame'))
    }
  }
}
mixin(SpyVisionUpdate, UpgradeMux)
