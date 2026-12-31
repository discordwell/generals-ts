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

// Translated to TypeScript and changed: CommandSetUpgrade.cpp and CommandSetUpgrade.h.

import { type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing, UpgradeModule, UpgradeModuleData, type Xfer, ref } from './all.ts'

const nk = new StaticNameKey('CommandSetUpgrade')

export class CommandSetUpgradeModuleData extends UpgradeModuleData {
  m_newCommandSet = ''
  m_newCommandSetAlt = ''
  m_triggerAlt = 'none'

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpgradeModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CommandSetUpgradeModuleData>[] = [
  ['CommandSet', INI.parseAsciiString, null, 'm_newCommandSet'],
  ['CommandSetAlt', INI.parseAsciiString, null, 'm_newCommandSetAlt'],
  ['TriggerAlt', INI.parseAsciiString, null, 'm_triggerAlt'],
  [null, null, null, 0],
]

/** UpgradeModule that sets a new override string for Command Set look ups */
export class CommandSetUpgrade extends UpgradeModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CommandSetUpgrade(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCommandSetUpgradeModuleData(): CommandSetUpgradeModuleData { return this.getModuleData() as CommandSetUpgradeModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CommandSetUpgradeModuleData()
    if (ini) ini.initFromINIMultiProc(data, CommandSetUpgradeModuleData.buildFieldParse)
    return data
  }

  override upgradeImplementation(): void {
    const obj = this.getObject()!
    const data = this.getCommandSetUpgradeModuleData()

    const upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(data.m_triggerAlt)

    if (upgradeTemplate) {
      const upgradeMask = upgradeTemplate.getUpgradeMask()

      // See if upgrade is found in the player completed upgrades
      const player = obj.getControllingPlayer()
      if (player) {
        if (player.getCompletedUpgradeMask().testForAny(upgradeMask)) {
          obj.setCommandSetStringOverride(data.m_newCommandSetAlt)
          G.TheControlBar!.markUIDirty() // Refresh the UI in case we are selected
          return
        }
      }

      // See if upgrade is found in the object completed upgrades
      if (obj.getObjectCompletedUpgradeMask().testForAny(upgradeMask)) {
        obj.setCommandSetStringOverride(data.m_newCommandSetAlt)
        G.TheControlBar!.markUIDirty() // Refresh the UI in case we are selected
        return
      }
    }

    obj.setCommandSetStringOverride(data.m_newCommandSet)
    G.TheControlBar!.markUIDirty() // Refresh the UI in case we are selected
  }

  override isSubObjectsUpgrade(): boolean { return false }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
