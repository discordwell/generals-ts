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

// Translated to TypeScript and changed: NeutonBlastBehavior.cpp and NeutronBlastBehavior.h.

import {
  CommandSourceType, type DamageInfo, type DieModuleInterface, DisabledType, DistanceCalculationType, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, type Object, PLAYERMASK_ALL, PartitionFilterAlive, PartitionFilterSameMapStatus, Relationship, StaticNameKey, TerrainDecalType, type Thing, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const nk = new StaticNameKey('NeutronBlastBehavior')

const dataFieldParse: readonly FieldParse<NeutronBlastBehaviorModuleData>[] = [
  ['BlastRadius', INI.parseReal, null, 'm_blastRadius'],
  ['AffectAirborne', INI.parseBool, null, 'm_isAffectAirborne'],
  ['AffectAllies', INI.parseBool, null, 'm_affectAllies'],
  [null, null, null, 0],
]

export class NeutronBlastBehaviorModuleData extends UpdateModuleData {
  m_blastRadius: number = 10
  m_isAffectAirborne: boolean = true
  m_affectAllies: boolean = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class NeutronBlastBehavior extends UpdateModule implements DieModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new NeutronBlastBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getNeutronBlastBehaviorModuleData(): NeutronBlastBehaviorModuleData { return this.getModuleData() as NeutronBlastBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new NeutronBlastBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, NeutronBlastBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }
  override getDie(): DieModuleInterface | null { return this }

  onDie(damageInfo: DamageInfo | null): void {
    // On death, perform the Neutron Blast!!
    const self = this.getObject()
    if (!self) return

    const data = this.getNeutronBlastBehaviorModuleData()
    const blastRadius = data.m_blastRadius
    const hitAir = data.m_isAffectAirborne

    // setup scan filters
    const filterMapStatus = new PartitionFilterSameMapStatus(self)
    const filterAlive = new PartitionFilterAlive()
    const filters = [filterAlive, filterMapStatus]

    // scan objects in our region
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      self.getPosition(), blastRadius, DistanceCalculationType.FROM_CENTER_2D, filters,
    )!

    // Apply neutron blast to object
    for (let obj = iter.first(); obj; obj = iter.next()) {
      if (hitAir || (!obj.isKindOf(KindOfType.KINDOF_AIRCRAFT) && !obj.isAirborneTarget())) this.neutronBlastToObject(obj)
    }

    iter.destroy()
  }

  override update(): UpdateSleepTime { return UpdateSleepTime.UPDATE_SLEEP_FOREVER }

  neutronBlastToObject(obj: Object | null): void {
    // early exit check
    if (!obj || obj === this.getObject()) return

    // Check for allies and quick exit if we are not suppose to hurt our own.
    const data = this.getNeutronBlastBehaviorModuleData()
    if (!data.m_affectAllies && this.getObject()!.getRelationship(obj) === Relationship.ALLIES) return

    // Kill if object is infantry
    if (obj.isKindOf(KindOfType.KINDOF_INFANTRY)) obj.kill()

    // Kill all contained if it is a container
    const contain = obj.getContain()
    if (contain) contain.killAllContained()

    // Kill pilots of vehicles
    if (obj.isKindOf(KindOfType.KINDOF_VEHICLE) && !obj.isKindOf(KindOfType.KINDOF_DRONE)) {
      // If the vehicle is a combat bike, kill the whole thing
      if (obj.isKindOf(KindOfType.KINDOF_CLIFF_JUMPER)) {
        obj.kill()
      } else {
        // Just kill the pilot of the vehicle
        // Make it unmanned, so units can easily check the ability to "take control of it"
        obj.setDisabled(DisabledType.DISABLED_UNMANNED)

        if (obj.getAI()) obj.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)

        G.TheGameLogic!.deselectObject(obj, PLAYERMASK_ALL, true)

        // Clear any terrain decals here
        const draw = obj.getDrawable()
        if (draw) draw.setTerrainDecal(TerrainDecalType.TERRAIN_DECAL_NONE)

        // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
        obj.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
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
