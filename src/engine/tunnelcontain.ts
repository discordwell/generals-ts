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

// Translated to TypeScript and changed: TunnelContain.cpp and TunnelContain.h.

import {
  CommandSourceType, Coord3D, Cos, type CreateModuleInterface, type DamageInfo, DisabledType, type FieldParse, G, GameLogicRandomValueReal, INI, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK,
  type Module, ModuleInterfaceType, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, OpenContain, OpenContainModuleData, PI, type Player, Relationship, Sin, StaticNameKey,
  type Thing, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('TunnelContain')

export class TunnelContainModuleData extends OpenContainModuleData {
  m_framesForFullHeal = 1 // time (in frames) something becomes fully healed. By default, takes no time to heal ppl

  constructor() {
    super()
    //
    // by default we say that transports can have infantry inside them, this will be totally
    // overwritten by any data provided from the INI entry tho
    //
    this.m_allowInsideKindOf = MAKE_KINDOF_MASK(KindOfType.KINDOF_INFANTRY)
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    OpenContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse[] = [
  ['TimeForFullHeal', INI.parseDurationReal, null, 'm_framesForFullHeal'],
  [null, null, null, 0],
]

/**
 * A version of OpenContain that overrides where the passengers are stored: the Owning Player's
 * TunnelTracker.  All queries about capacity and contents are also redirected.
 * A player without a TunnelTracker crashes the original; the checks for that are the reference's.
 */
export class TunnelContain extends OpenContain implements CreateModuleInterface {
  m_needToRunOnBuildComplete = true
  m_isCurrentlyRegistered = false // Keeps track if this is registered with the player, so we don't double remove and mess up

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new TunnelContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getTunnelContainModuleData(): TunnelContainModuleData | null { return this.getModuleData() as TunnelContainModuleData | null }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new TunnelContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, TunnelContainModuleData.buildFieldParse)
    return data
  }

  override getCreate(): CreateModuleInterface | null { return this }
  static override getInterfaceMask(): number { return OpenContain.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_CREATE }

  override asOpenContain(): OpenContain | null { return this } // treat as open container
  override isGarrisonable(): boolean { return false } // can this unit be Garrisoned? (ick)
  override isBustable(): boolean { return true } // can this container get busted by a bunkerbuster
  override isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  override isTunnelContain(): boolean { return true }
  override isImmuneToClearBuildingAttacks(): boolean { return true }
  override isSpecialOverlordStyleContainer(): boolean { return false }
  override isDisplayedOnControlBar(): boolean { return true } // Does this container display its contents on the ControlBar?
  override isKickOutOnCapture(): boolean { return false } // Caves and Tunnels don't kick out on capture.
  shouldDoOnBuildComplete(): boolean { return this.m_needToRunOnBuildComplete }

  override addToContainList(obj: Object | null): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()!
    if (!owningPlayer.getTunnelSystem()) return

    owningPlayer.getTunnelSystem()!.addToContainList(obj)
  }

  /**
   * Remove 'obj' from the m_containList of objects in this module.
   * This will trigger an onRemoving event for the object that this module
   * is a part of and an onRemovedFrom event for the object being removed
   */
  override removeFromContain(obj: Object | null, exposeStealthUnits = false): void {
    // sanity
    if (obj === null) return

    // trigger an onRemoving event for 'm_object' no longer containing 'itemToRemove->m_object'
    if (this.getObject()!.getContain()) this.getObject()!.getContain()!.onRemoving(obj)

    // trigger an onRemovedFrom event for 'remove'
    obj.onRemovedFrom(this.getObject())

    //
    // we can only remove this object from the contains list of this module if
    // it is actually contained by this module
    //
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer === null) return //game tear down.  We do the onRemove* stuff first because this is allowed to fail but that still needs to be done

    if (!owningPlayer.getTunnelSystem()) return

    if (!owningPlayer.getTunnelSystem()!.isInContainer(obj)) return

    owningPlayer.getTunnelSystem()!.removeFromContain(obj, exposeStealthUnits)
  }

  /** Force all contained objects in the contained list to exit, and kick them in the pants on the way out */
  override harmAndForceExitAllContained(info: DamageInfo | null): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()!
    if (!owningPlayer.getTunnelSystem()) return

    const fullList = owningPlayer.getTunnelSystem()!.getContainedItemsList()!

    //Kris: Patch 1.01 -- November 6, 2003
    //No longer advances the iterator and saves it. The iterator is fetched from the beginning after
    //each loop. This is to prevent a crash where dropping a bunker buster on a tunnel network containing
    //multiple units (if they have the suicide bomb upgrade - demo general).
    while (fullList.length > 0) {
      const obj = fullList[0]!
      this.removeFromContain(obj, true)
      obj.attemptDamage(info)
    }
  }

  /**
   * Kill all contained objects in the contained list.
   * The list is emptied before the first one dies, as in the reference: an occupant whose death destroys this very tunnel would change the list that is walked here.
   */
  override killAllContained(): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()!
    if (!owningPlayer.getTunnelSystem()) return

    const list: (Object | null)[] = []
    owningPlayer.getTunnelSystem()!.swapContainedItemsList(list)

    for (const obj of list) {
      this.removeFromContain(obj, true)
      obj!.kill()
    }
  }

  /** Remove all contained objects from the contained list */
  override removeAllContained(exposeStealthUnits = false): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()!
    if (!owningPlayer.getTunnelSystem()) return

    const list: (Object | null)[] = []
    owningPlayer.getTunnelSystem()!.swapContainedItemsList(list)

    for (const obj of list) this.removeFromContain(obj, exposeStealthUnits)
  }

  /** Iterate the contained list and call the callback on each of the objects */
  override iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()!
    if (!owningPlayer.getTunnelSystem()) return

    owningPlayer.getTunnelSystem()!.iterateContained(func, userData, reverse)
  }

  override onContaining(obj: Object | null, wasSelected: boolean): void {
    super.onContaining(obj, wasSelected)

    // objects inside a building are held
    obj!.setDisabled(DisabledType.DISABLED_HELD)

    obj!.getControllingPlayer()!.getAcademyStats()!.recordUnitEnteredTunnelNetwork()

    obj!.handlePartitionCellMaintenance()
  }

  override onRemoving(obj: Object | null): void {
    super.onRemoving(obj)

    // object is no longer held inside a garrisoned building
    obj!.clearDisabled(DisabledType.DISABLED_HELD)

    /// place the object in the world at position of the container m_object
    G.ThePartitionManager!.registerObject(obj)
    obj!.setPosition(this.getObject()!.getPosition())
    if (obj!.getDrawable()) {
      obj!.setSafeOcclusionFrame((G.TheGameLogic!.getFrame() + obj!.getTemplate()!.getOcclusionDelay()) >>> 0)
      obj!.getDrawable()!.setDrawableHidden(false)
    }

    this.doUnloadSound()
  }

  override onSelling(): void {
    // A TunnelContain tells everyone to leave if this is the last tunnel
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer === null) return
    const tunnelTracker = owningPlayer.getTunnelSystem()
    if (tunnelTracker === null) return

    // We are the last tunnel, so kick everyone out.  This makes tunnels act like Palace and Bunker
    // rather than killing the occupants as if the last tunnel died.
    if (tunnelTracker.friend_getTunnelCount() === 1) this.removeAllContained(false) // Can't be order to exit, as I have no time to organize their exits.
    // If they don't go right now, I will delete them in a moment

    // Unregister after the kick out, or else the unregistering will activate a cavein-kill.
    // We need to do this in case someone sells their last two tunnels at the same time.
    if (this.m_isCurrentlyRegistered) {
      tunnelTracker.onTunnelDestroyed(this.getObject())
      this.m_isCurrentlyRegistered = false
    }
  }

  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer && owningPlayer.getTunnelSystem()) return owningPlayer.getTunnelSystem()!.isValidContainerFor(obj, checkCapacity)
    return false
  }

  override getContainCount(): number {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer && owningPlayer.getTunnelSystem()) return owningPlayer.getTunnelSystem()!.getContainCount()
    return 0
  }

  override getContainMax(): number {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer && owningPlayer.getTunnelSystem()) return owningPlayer.getTunnelSystem()!.getContainMax()
    return 0
  }

  override getContainedItemsList(): (Object | null)[] | null {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer && owningPlayer.getTunnelSystem()) return owningPlayer.getTunnelSystem()!.getContainedItemsList()
    return null
  }

  override scatterToNearbyPosition(obj: Object | null): void {
    const theContainer = this.getObject()!

    //
    // for now we will just set the position of the object that is being removed from us
    // at a random angle away from our center out some distance
    //
    const angle = GameLogicRandomValueReal(0, fround(2 * PI))

    const minRadius = theContainer.getGeometryInfo().getBoundingCircleRadius()
    const maxRadius = fround(minRadius + fround(minRadius / 2))
    const containerPos = theContainer.getPosition()!
    const dist = GameLogicRandomValueReal(minRadius, maxRadius)

    const pos = new Coord3D()
    pos.x = fround(fround(dist * Cos(angle)) + containerPos.x)
    pos.y = fround(fround(dist * Sin(angle)) + containerPos.y)
    pos.z = G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y)

    // set orientation
    obj!.setOrientation(angle)

    const ai = obj!.getAIUpdateInterface()
    if (ai) {
      // set position of the object at center of building and move them toward pos
      obj!.setPosition(theContainer.getPosition())
      ai.ignoreObstacle(theContainer)
      ai.aiMoveToPosition(pos, CommandSourceType.CMD_FROM_AI)
    } else {
      // no ai, just set position at the target pos
      obj!.setPosition(pos)
    }
  }

  /** The die callback. */
  override onDie(damageInfo: DamageInfo | null): void {
    // override the onDie we inherit from OpenContain. no super call.
    if (!this.getTunnelContainModuleData()!.m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    if (!this.m_isCurrentlyRegistered) return //it isn't registered as a tunnel

    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer === null) return
    const tunnelTracker = owningPlayer.getTunnelSystem()
    if (tunnelTracker === null) return

    tunnelTracker.onTunnelDestroyed(this.getObject())
    this.m_isCurrentlyRegistered = false
  }

  override onDelete(): void {
    // Being sold is a straight up delete.  no death

    if (!this.m_isCurrentlyRegistered) return //it isn't registered as a tunnel

    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer === null) return
    const tunnelTracker = owningPlayer.getTunnelSystem()
    if (tunnelTracker === null) return

    tunnelTracker.onTunnelDestroyed(this.getObject())
    this.m_isCurrentlyRegistered = false
  }

  onCreate(): void {}

  override onObjectCreated(): void {
    //Kris: July 29, 2003
    //Added this function to support the sneak attack (which doesn't call onBuildComplete).
    if (!this.shouldDoOnBuildComplete()) return

    this.m_needToRunOnBuildComplete = false

    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (owningPlayer === null) return
    const tunnelTracker = owningPlayer.getTunnelSystem()
    if (tunnelTracker === null) return

    tunnelTracker.onTunnelCreated(this.getObject())
    this.m_isCurrentlyRegistered = true
  }

  onBuildComplete(): void {} // Obsolete -- onObjectCreated handles it before this function gets called.

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    if (this.m_isCurrentlyRegistered) {
      const oldTunnelTracker = oldOwner!.getTunnelSystem()
      if (oldTunnelTracker) oldTunnelTracker.onTunnelDestroyed(this.getObject())

      const newTunnelTracker = newOwner!.getTunnelSystem()
      if (newTunnelTracker) newTunnelTracker.onTunnelCreated(this.getObject())
    }

    // extend base class
    super.onCapture(oldOwner, newOwner)
  }

  /** The reference's own: without a TunnelTracker there is no list to walk. */
  override orderAllPassengersToExit(commandSource: CommandSourceType, instantly: boolean): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (!owningPlayer || !owningPlayer.getTunnelSystem()) return

    super.orderAllPassengersToExit(commandSource, instantly)
  }

  /** The reference's own, as above. */
  override orderAllPassengersToIdle(commandSource: CommandSourceType): void {
    const owningPlayer = this.getObject()!.getControllingPlayer()
    if (!owningPlayer || !owningPlayer.getTunnelSystem()) return

    super.orderAllPassengersToIdle(commandSource)
  }

  /** Per frame update */
  override update(): UpdateSleepTime {
    // extending functionality to heal the units within the tunnel system
    super.update()
    const modData = this.getTunnelContainModuleData()!

    const obj = this.getObject()
    let controllingPlayer: Player | null = null
    if (obj) controllingPlayer = obj.getControllingPlayer()
    if (controllingPlayer) {
      const tunnelSystem = controllingPlayer.getTunnelSystem()
      if (tunnelSystem) tunnelSystem.healObjects(modData.m_framesForFullHeal)

      // check for attacked.
      const body = obj!.getBodyModule()
      if (body) {
        const info = body.getLastDamageInfo()
        if (info) {
          if ((body.getLastDamageTimestamp() + LOGICFRAMES_PER_SECOND) >>> 0 > G.TheGameLogic!.getFrame()) {
            // winner.
            const attackerID = info.in.m_sourceID
            const attacker = G.TheGameLogic!.findObjectByID(attackerID)
            if (attacker) {
              if (obj!.getRelationship(attacker) === Relationship.ENEMIES) tunnelSystem!.updateNemesis(attacker)
            }
          }
        }
      }
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // need to run on build complete
    xfer.xferBool(refTo(this, 'm_needToRunOnBuildComplete'))

    // Currently registered with owning player
    xfer.xferBool(refTo(this, 'm_isCurrentlyRegistered'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
