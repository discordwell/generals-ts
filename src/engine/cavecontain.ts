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

// Translated to TypeScript and changed: CaveContain.cpp and CaveContain.h.

import {
  type CaveInterface, type CreateModuleInterface, type DamageInfo, DisabledType, type FieldParse, G, INI, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, type Object, ObjectStatusTypes, OpenContain, OpenContainModuleData, StaticNameKey, TEAM_ID_INVALID, type Team, type Thing, TimeOfDay, type Xfer, XferMode,
  XferType, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('CaveContain')

export class CaveContainModuleData extends OpenContainModuleData {
  m_caveIndexData = 0 // By default, all Caves will be grouped together as number 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CaveContainModuleData>[] = [
  ['CaveIndex', INI.parseInt, null, 'm_caveIndexData'],
  [null, null, null, 0],
]

/**
 * A version of OpenContain that overrides where the passengers are stored: one of CaveSystem's
 * entries. Changing entry is a script or ini command.  All queries about capacity and
 * contents are also redirected.  They change sides like Garrison too.
 */
export class CaveContain extends OpenContain implements CreateModuleInterface, CaveInterface {
  m_needToRunOnBuildComplete = true
  m_caveIndex = 0
  m_originalTeam: Team | null = null // our original team before we were garrisoned

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CaveContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getCaveContainModuleData(): CaveContainModuleData { return this.getModuleData() as CaveContainModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CaveContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, CaveContainModuleData.buildFieldParse)
    return data
  }

  override getCreate(): CreateModuleInterface | null { return this }
  override getCaveInterface(): CaveInterface | null { return this }
  static override getInterfaceMask(): number { return OpenContain.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_CREATE }

  override asOpenContain(): OpenContain | null { return this } // treat as open container
  override isGarrisonable(): boolean { return false } // can this unit be Garrisoned? (ick)
  override isBustable(): boolean { return true } // can this container get busted by a bunkerbuster
  override isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  override isKickOutOnCapture(): boolean { return false } // Caves and Tunnels don't kick out on capture.
  shouldDoOnBuildComplete(): boolean { return this.m_needToRunOnBuildComplete }

  override addToContainList(obj: Object | null): void {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    myTracker.addToContainList(obj)
  }

  /**
   * Remove 'obj' from the m_containList of objects in this module.
   * This will trigger an onRemoving event for the object that this module
   * is a part of and an onRemovedFrom event for the object being removed
   */
  override removeFromContain(obj: Object | null, exposeStealthUnits = false): void {
    // sanity
    if (obj === null) return

    //
    // we can only remove this object from the contains list of this module if
    // it is actually contained by this module
    //
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!

    if (!myTracker.isInContainer(obj)) return

    // This must come before the onRemov*, because CaveContain's version has a edge-0 triggered event.
    // If that were to go first, the number would still be 1 at that time.  Noone else cares about
    // order.
    myTracker.removeFromContain(obj, exposeStealthUnits)

    // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object'
    if (this.getObject()!.getContain()) this.getObject()!.getContain()!.onRemoving(obj)

    // trigger an onRemovedFrom event for 'remove'
    obj.onRemovedFrom(this.getObject())
  }

  /** Remove all contained objects from the contained list */
  override removeAllContained(exposeStealthUnits = false): void {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    const fullList = myTracker.getContainedItemsList()!

    // The place in the C++'s list is that of the next one, whoever goes before him.
    let it = 0
    while (it !== -1 && it < fullList.length) {
      const obj = fullList[it]!
      const next = fullList[it + 1]
      this.removeFromContain(obj, exposeStealthUnits)
      it = next ? fullList.indexOf(next) : -1
    }
  }

  /** Iterate the contained list and call the callback on each of the objects */
  override iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    myTracker.iterateContained(func, userData, reverse)
  }

  override onContaining(obj: Object | null, wasSelected: boolean): void {
    super.onContaining(obj, wasSelected)
    // objects inside a building are held
    obj!.setDisabled(DisabledType.DISABLED_HELD)

    //
    // the team of the building is now the same as those that have garrisoned it, be sure
    // to save our original team tho so that we can revert back to it when all the
    // occupants are gone
    //
    this.recalcApparentControllingPlayer()
  }

  override onRemoving(obj: Object | null): void {
    super.onRemoving(obj)
    // object is no longer held inside a garrisoned building
    obj!.clearDisabled(DisabledType.DISABLED_HELD)

    /// place the object in the world at position of the container m_object
    G.ThePartitionManager!.registerObject(obj)
    obj!.setPosition(this.getObject()!.getPosition())
    if (obj!.getDrawable()) obj!.getDrawable()!.setDrawableHidden(false)

    this.doUnloadSound()

    if (this.getContainCount() === 0) {
      // put us back on our original team
      // (hokey exception: if our team is null, don't bother -- this
      // usually means we are being called during game-teardown and
      // the teams are no longer valid...)
      if (this.getObject()!.getTeam() !== null) {
        this.changeTeamOnAllConnectedCaves(this.m_originalTeam, false)
        this.m_originalTeam = null
      }

      // change the state back from garrisoned
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_GARRISONED)
    }
  }

  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    return myTracker.isValidContainerFor(obj, checkCapacity)
  }

  override getContainCount(): number {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    return myTracker.getContainCount()
  }

  override getContainMax(): number {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    return myTracker.getContainMax()
  }

  override getContainedItemsList(): (Object | null)[] | null {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    return myTracker.getContainedItemsList()
  }

  /** The die callback. */
  override onDie(damageInfo: DamageInfo | null): void {
    // override the onDie we inherit from OpenContain. no super call.
    if (!this.getCaveContainModuleData().m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    if (this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return //it never registered itself as a tunnel

    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!

    G.TheCaveSystem!.unregisterCave(this.m_caveIndex)

    myTracker.onTunnelDestroyed(this.getObject())
  }

  onCreate(): void {
    this.m_caveIndex = this.getCaveContainModuleData().m_caveIndexData
  }

  /** This is called when you are a finished game object */
  onBuildComplete(): void {
    if (!this.shouldDoOnBuildComplete()) return

    this.m_needToRunOnBuildComplete = false

    G.TheCaveSystem!.registerNewCave(this.m_caveIndex)

    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!

    myTracker.onTunnelCreated(this.getObject())
  }

  /** Called by script as an alternative to instancing separate objects.  'Try', because can fail. */
  tryToSetCaveIndex(newIndex: number): void {
    if (G.TheCaveSystem!.canSwitchIndexToIndex(this.m_caveIndex, newIndex)) {
      const myOldTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
      G.TheCaveSystem!.unregisterCave(this.m_caveIndex)
      myOldTracker.onTunnelDestroyed(this.getObject())

      this.m_caveIndex = newIndex

      G.TheCaveSystem!.registerNewCave(this.m_caveIndex)
      const myNewTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
      myNewTracker.onTunnelCreated(this.getObject())
    }
  }

  override recalcApparentControllingPlayer(): void {
    //Record original team first time through.
    if (this.m_originalTeam === null) this.m_originalTeam = this.getObject()!.getTeam()

    // (hokey trick: if our team is null, nuke originalTeam -- this
    // usually means we are being called during game-teardown and
    // the teams are no longer valid...)
    if (this.getObject()!.getTeam() === null) this.m_originalTeam = null

    // This is called from onContaining, so a one is the edge trigger to do capture stuff
    if (this.getContainCount() === 1) {
      const rider = this.getContainedItemsList()![0]!

      // This also gets called during reset from the PlayerList, so we might not actually have players.
      // Check like the hokey trick mentioned above
      if (rider.getControllingPlayer()) this.changeTeamOnAllConnectedCaves(rider.getControllingPlayer()!.getDefaultTeam(), true)
    } else if (this.getContainCount() === 0) {
      // And a 0 is the edge trigger to do uncapture stuff
      this.changeTeamOnAllConnectedCaves(this.m_originalTeam, false)
    }

    // Handle the team color that is rendered
    const controller = this.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer())
    if (controller) {
      if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) this.getObject()!.getDrawable()!.setIndicatorColor(controller.getPlayerNightColor())
      else this.getObject()!.getDrawable()!.setIndicatorColor(controller.getPlayerColor())
    }
  }

  /** When one gets captured, all connected ones get captured.  DistributedGarrison. */
  changeTeamOnAllConnectedCaves(newTeam: Team | null, setOriginalTeams: boolean): void {
    const myTracker = G.TheCaveSystem!.getTunnelTrackerForCaveIndex(this.m_caveIndex)!
    const allCaves = myTracker.getContainerList()!
    for (const iter of allCaves) {
      // For each ID, look it up and change its team.  We all get captured together.
      const currentCave = G.TheGameLogic!.findObjectByID(iter)
      if (currentCave) {
        // This is a distributed Garrison in terms of capturing, so when one node
        // triggers the change, he needs to tell everyone, so anyone can do the un-change.
        const caveModule = findCave(currentCave)
        if (caveModule === null) continue
        if (setOriginalTeams) caveModule.setOriginalTeam(currentCave.getTeam())
        else caveModule.setOriginalTeam(null)

        // Now do the actual switch for this one.

        currentCave.defect(newTeam, 0)
      }
    }
  }

  setOriginalTeam(oldTeam: Team | null): void {
    this.m_originalTeam = oldTeam
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version Info: 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // need to run on build complete
    xfer!.xferBool(refTo(this, 'm_needToRunOnBuildComplete'))

    // cave index
    xfer!.xferInt(refTo(this, 'm_caveIndex'))

    // original team
    const teamID = ref<number>(this.m_originalTeam ? this.m_originalTeam.getID() : TEAM_ID_INVALID)
    xfer!.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (teamID.value !== TEAM_ID_INVALID) {
        this.m_originalTeam = G.TheTeamFactory!.findTeamByID(teamID.value)
        if (this.m_originalTeam === null) throw new Error('SC_INVALID_DATA')
      } else {
        this.m_originalTeam = null
      }
    }
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}

function findCave(obj: Object): CaveInterface | null {
  for (const i of obj.getBehaviorModules()) {
    const c = i.getCaveInterface()
    if (c !== null) return c
  }
  return null
}
