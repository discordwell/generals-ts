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

// Translated to TypeScript and changed: CommandButtonHuntUpdate.cpp and CommandButtonHuntUpdate.h.

import {
  CommandSourceType, DistanceCalculationType, G, GUICommandType, INI, IterOrderType, KINDOFMASK_NONE, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAX_COMMANDS_PER_SET, ModuleData,
  PartitionFilterAcceptByKindOf, PartitionFilterAlive, PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, PartitionFilterSamePlayer,
  PartitionFilterStealthedAndUndetected, Relationship, SpecialPowerType, StaticNameKey, UPDATE_SLEEP, UpdateModule, UpdateSleepTime, WWMath, WeaponLockType, XferMode, ref, refTo, toInt,
  type AIUpdateInterface, type AttackPriorityInfo, type CommandButton, type FieldParse, type Module, type MultiIniFieldParse, type NameKeyType, type Object, type PartitionFilter, type Thing, type Xfer,
  RTS,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CommandButtonHuntUpdate')

const KINDOFMASK_MINE = MAKE_KINDOF_MASK(KindOfType.KINDOF_MINE)

export class CommandButtonHuntUpdateModuleData extends ModuleData {
  m_scanFrames: number = LOGICFRAMES_PER_SECOND
  m_scanRange = 9999

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CommandButtonHuntUpdateModuleData>[] = [
  ['ScanRate', INI.parseDurationUnsignedInt, null, 'm_scanFrames'],
  ['ScanRange', INI.parseReal, null, 'm_scanRange'],
  [null, null, null, 0],
]

/** Hunts with the weapon, the special power or the ability of one command button. Scripts start it. */
export class CommandButtonHuntUpdate extends UpdateModule {
  m_commandButtonName = ''
  m_commandButton: CommandButton | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new CommandButtonHuntUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getCommandButtonHuntUpdateModuleData(): CommandButtonHuntUpdateModuleData {
    return this.getModuleData() as CommandButtonHuntUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CommandButtonHuntUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, CommandButtonHuntUpdateModuleData.buildFieldParse)
    return data
  }

  override onObjectCreated(): void {}

  setCommandButton(buttonName: string): void {
    const obj = this.getObject()!
    this.m_commandButtonName = buttonName
    this.m_commandButton = null
    const commandSet = G.TheControlBar!.findCommandSet(obj.getCommandSetString())
    if (commandSet) {
      for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
        // Get the command button.
        this.m_commandButton = commandSet.getCommandButton(i)

        if (this.m_commandButton) {
          if (this.m_commandButton.getName() !== '') {
            if (this.m_commandButton.getName() === this.m_commandButtonName) break
          }
        }
        this.m_commandButton = null
      }
    }
    if (this.m_commandButton === null) return
    const ai = obj.getAI()
    if (ai === null) return

    // Stop whatever we're doing.
    ai.aiIdle(CommandSourceType.CMD_FROM_AI)
    this.update()
    this.setWakeFrame(obj, UpdateSleepTime.UPDATE_SLEEP_NONE) // wake up.
  }

  override update(): UpdateSleepTime {
    const obj = this.getObject()!

    const ai = obj.getAI()
    if (ai === null || this.m_commandButton === null) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    if (ai.getLastCommandSource() !== CommandSourceType.CMD_FROM_AI) {
      // If a script or the player (in this case should only be script, but either way)
      // we quit hunting.
      this.m_commandButton = null
      this.m_commandButtonName = ''
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    switch (this.m_commandButton.getCommandType()) {
      case GUICommandType.GUI_COMMAND_SPECIAL_POWER:
        return this.huntSpecialPower(ai)
      case GUICommandType.GUI_COMMAND_SWITCH_WEAPON:
      case GUICommandType.GUI_COMMAND_FIRE_WEAPON:
        return this.huntWeapon(ai)
      case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
      case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
      case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
        if (RTS.GENERALS) return UpdateSleepTime.UPDATE_SLEEP_FOREVER
        return this.huntEnter(ai)
      default:
        return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }
  }

  huntWeapon(ai: AIUpdateInterface): UpdateSleepTime {
    const obj = this.getObject()!

    if (ai.isIdle()) ai.aiHunt(CommandSourceType.CMD_FROM_AI)
    const weaponSlot = this.m_commandButton!.getWeaponSlot()
    // lock it just till the weapon is empty or the attack is "done"
    obj.setWeaponLock(weaponSlot, WeaponLockType.LOCKED_TEMPORARILY)
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  huntSpecialPower(ai: AIUpdateInterface): UpdateSleepTime {
    const obj = this.getObject()!
    const data = this.getCommandButtonHuntUpdateModuleData()
    if (!ai.isIdle()) return UPDATE_SLEEP(data.m_scanFrames)
    const spTemplate = this.m_commandButton!.getSpecialPowerTemplate()
    if (spTemplate) {
      const spUpdate = obj.findSpecialAbilityUpdate(spTemplate.getSpecialPowerType())
      if (spUpdate === null) return UpdateSleepTime.UPDATE_SLEEP_FOREVER
      if (spUpdate.isActive()) return UPDATE_SLEEP(data.m_scanFrames)
    }
    // Periodic scanning (expensive)
    const victim = this.scanClosestTarget()
    if (victim) obj.doCommandButtonAtObject(this.m_commandButton, victim, CommandSourceType.CMD_FROM_AI)
    return UPDATE_SLEEP(data.m_scanFrames)
  }

  /** Do an enter hunt (sabotage, convert to carbomb, hijack). */
  huntEnter(ai: AIUpdateInterface): UpdateSleepTime {
    const obj = this.getObject()!
    const data = this.getCommandButtonHuntUpdateModuleData()
    if (!ai.isIdle()) return UPDATE_SLEEP(data.m_scanFrames)

    // Periodic scanning (expensive)
    const victim = this.scanClosestTarget()
    if (victim) obj.doCommandButtonAtObject(this.m_commandButton, victim, CommandSourceType.CMD_FROM_AI)
    return UPDATE_SLEEP(data.m_scanFrames)
  }

  scanClosestTarget(): Object | null {
    const data = this.getCommandButtonHuntUpdateModuleData()
    const me = this.getObject()!

    const aliveFilter = new PartitionFilterAlive()

    // only consider enemies (unless it's convert to carbomb).
    let relationship: number = PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES

    let isEnter = false
    switch (this.m_commandButton!.getCommandType()) {
      case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
        relationship = PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_NEUTRAL // Only neutrals.
        isEnter = true
        break
      case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
      case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
        isEnter = true
        break
    }

    const filterMapStatus = new PartitionFilterSameMapStatus(this.getObject())
    const filterTeam = new PartitionFilterRelationship(me, relationship)
    const filterStealthed = new PartitionFilterStealthedAndUndetected(me, false)

    const filters: (PartitionFilter | null)[] = [aliveFilter, filterMapStatus, RTS.GENERALS ? aliveFilter : filterStealthed, filterTeam, null]

    let isBlackLotusVehicleHack = false
    let isCaptureBuilding = false
    let isPlaceExplosive = false
    const spTemplate = this.m_commandButton!.getSpecialPowerTemplate()
    if (!isEnter) {
      if (!spTemplate) return null // isn't going to happen.
      isBlackLotusVehicleHack = spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK
      isCaptureBuilding = spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_INFANTRY_CAPTURE_BUILDING
      if (isCaptureBuilding) filters[3] = null // It's ok (in fact necessary for oil derricks) to capture special buildings.
      // Never true in Zero Hour, since the original asks this where it captures: so explosives are placed beside others.
      if (isCaptureBuilding || RTS.GENERALS) {
        if (spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_TIMED_CHARGES) isPlaceExplosive = true
        if (spTemplate.getSpecialPowerType() === SpecialPowerType.SPECIAL_TANKHUNTER_TNT_ATTACK) isPlaceExplosive = true
      }
    }

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      me.getPosition(), data.m_scanRange, DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!

    let bestTarget: Object | null = null
    let effectivePriority = 0
    let actualPriority = 0
    let info: AttackPriorityInfo | null = null
    if (me.getAI()) info = me.getAI()!.getAttackInfo()

    const mod = me.getSpecialPowerModule(spTemplate)
    if (mod) {
      for (let other = iter.first(); other; other = iter.next()) {
        // The hack disables the vehicle, so we don't want to do it again.
        if (other.isDisabled() && isBlackLotusVehicleHack) continue
        if (isCaptureBuilding) {
          if (me.getControllingPlayer() === other.getControllingPlayer()) continue // no need to capture our own buildings.
          if (me.getRelationship(other) === Relationship.ALLIES) continue // It's not polite to capture allies buildings.
        }
        if (G.TheActionManager!.canDoSpecialPowerAtObject(me, other, CommandSourceType.CMD_FROM_AI, spTemplate, 0)) {
          if (isPlaceExplosive) {
            const range = spTemplate!.getViewObjectRange()
            // Don't target things near explosives... It's just not a good idea.
            const filterPlayer = new PartitionFilterSamePlayer(me.getControllingPlayer()) // Look for our own mines.
            const filterKind = new PartitionFilterAcceptByKindOf(KINDOFMASK_MINE, KINDOFMASK_NONE)
            const mine = G.ThePartitionManager!.getClosestObject(other, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [filterKind, filterPlayer])
            if (mine) continue
          }
          const distSqr = G.ThePartitionManager!.getDistanceSquared(me, other, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
          const dist = WWMath.Sqrt(distSqr)
          let curPriority = toInt(fround(data.m_scanRange - dist))
          if (info) curPriority = info.getPriority(other.getTemplate())
          if (curPriority === 0) continue // don't attack 0 priority targets.
          const modifier = toInt(fround(dist / G.TheAI!.getAiData()!.m_attackPriorityDistanceModifier))
          let modPriority = (curPriority - modifier) | 0
          if (modPriority < 1) modPriority = 1
          if (modPriority > effectivePriority) {
            effectivePriority = modPriority
            actualPriority = curPriority
            bestTarget = other
          }
          if (modPriority === effectivePriority && curPriority > actualPriority) {
            effectivePriority = modPriority
            actualPriority = curPriority
            bestTarget = other
          }
        }
      }
    } else if (isEnter) {
      let valid = false
      for (let other = iter.first(); other; other = iter.next()) {
        switch (this.m_commandButton!.getCommandType()) {
          case GUICommandType.GUICOMMANDMODE_HIJACK_VEHICLE:
            valid = G.TheActionManager!.canHijackVehicle(me, other, CommandSourceType.CMD_FROM_AI)
            break
          case GUICommandType.GUICOMMANDMODE_SABOTAGE_BUILDING:
            valid = G.TheActionManager!.canSabotageBuilding(me, other, CommandSourceType.CMD_FROM_AI)
            break
          case GUICommandType.GUICOMMANDMODE_CONVERT_TO_CARBOMB:
            valid = G.TheActionManager!.canConvertObjectToCarBomb(me, other, CommandSourceType.CMD_FROM_AI)
            break
        }
        if (valid) {
          iter.destroy()
          return other
        }
      }
    }

    iter.destroy()
    return bestTarget
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferAsciiString(refTo(this, 'm_commandButtonName'))

    // command button pointer (on loading only)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_commandButton = null

      // find command button pointer if name is present
      if (this.m_commandButtonName !== '') {
        const us = this.getObject()!
        const commandSet = G.TheControlBar!.findCommandSet(us.getCommandSetString())

        if (commandSet) {
          for (let i = 0; i < MAX_COMMANDS_PER_SET; i++) {
            const button = commandSet.getCommandButton(i)
            if (button && button.getName() === this.m_commandButtonName) {
              this.m_commandButton = button
              break
            }
          }
        }
      }
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
