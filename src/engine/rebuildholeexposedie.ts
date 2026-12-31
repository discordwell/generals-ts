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

// Translated to TypeScript and changed: RebuildHoleExposeDie.cpp and RebuildHoleExposeDie.h.

import {
  type DamageInfo, DieModule, DieModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, RebuildHoleBehavior, StaticNameKey, type Thing, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('RebuildHoleExposeDie')

const dataFieldParse: readonly FieldParse<RebuildHoleExposeDieModuleData>[] = [
  ['HoleName', INI.parseAsciiString, null, 'm_holeName'],
  ['HoleMaxHealth', INI.parseReal, null, 'm_holeMaxHealth'],
  ['TransferAttackers', INI.parseBool, null, 'm_transferAttackers'],
  [null, null, null, 0],
]

export class RebuildHoleExposeDieModuleData extends DieModuleData {
  /** name of hole object to create */
  m_holeName = ''
  /** max health of hole to create */
  m_holeMaxHealth = 0
  /** if true, people attacking us should switch attacks to the hole when we die */
  m_transferAttackers = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** When a structure dies with this module, a rebuild hole will be created in place of the structure that will automatically rebuild the structure */
export class RebuildHoleExposeDie extends DieModule {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new RebuildHoleExposeDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getRebuildHoleExposeDieModuleData(): RebuildHoleExposeDieModuleData { return this.getModuleData() as RebuildHoleExposeDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RebuildHoleExposeDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, RebuildHoleExposeDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return

    const modData = this.getRebuildHoleExposeDieModuleData()
    const us = this.getObject()!

    // if we are being constructed from either the first time or from a hole reconstruction
    // we do not "spawn" a hole object
    if (
      us.getControllingPlayer() !== G.ThePlayerList!.getNeutralPlayer() &&
      us.getControllingPlayer()!.isPlayerActive() &&
      !us.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)
    ) {
      // create the hole
      const hole = G.TheThingFactory!.newObject(G.TheThingFactory!.findTemplate(modData.m_holeName), this.getObject()!.getTeam())!

      // put the hole at our position and angle
      hole.setPosition(us.getPosition())
      hole.setOrientation(us.getOrientation())

      // modify the hole extents to be the same as ours because we need to preserve the
      // same amount of space for the rebuilding process
      hole.setGeometryInfo(us.getGeometryInfo())

      // Transfer the building's name to the hole
      G.TheScriptEngine!.transferObjectName(us.getName(), hole)

      // add to pathfind map
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(hole)

      // set the health of the hole to that defined by our data
      const body = hole.getBodyModule()!
      body.setMaxHealth(modData.m_holeMaxHealth)

      // set the information in the hole about what to build
      const rhbi = RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(hole)

      // start the rebuild process
      if (rhbi) rhbi.startRebuildProcess(us.getTemplate(), us.getID())

      if (modData.m_transferAttackers) {
        for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
          const ai = obj.getAI()
          if (!ai) continue

          ai.transferAttack(us.getID(), hole.getID())
        }
      }
    }
  }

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
