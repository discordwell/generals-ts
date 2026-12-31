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

// Translated to TypeScript and changed: OverlordContain.cpp and OverlordContain.h.

import {
  BodyDamageType, type ContainModuleInterface, type DamageInfo, type FieldParse, G, INI, KindOfType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID,
  ObjectStatusTypes, OpenContain, type Player, type Ref, StaticNameKey, type Thing, TransportContain, TransportContainModuleData, type Xfer, ref, refTo, RTS,
} from './all.ts'

const nk = new StaticNameKey('OverlordContain')

export class OverlordContainModuleData extends TransportContainModuleData {
  m_payloadTemplateNameData: string[] = []
  m_experienceSinkForRider = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    TransportContainModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<OverlordContainModuleData>[] = [
  ['PayloadTemplateName', INI.parseAsciiStringVectorAppend, null, 'm_payloadTemplateNameData'],
  ['ExperienceSinkForRider', INI.parseBool, null, 'm_experienceSinkForRider'],
  [null, null, null, 0],
]

/**
 * Contain module that acts as transport normally, but when full it redirects queries to the first passenger.
 * All of this redirection stuff makes it so that while I am normally a transport
 * for Overlord subObjects, once I have a passenger, _I_ become a transport of their type.
 * So, the answer to this question depends on if it is my passenger asking, or theirs.
 * As always, I can't use convience functions that get redirected on a ? like this.
 */
export class OverlordContain extends TransportContain {
  m_redirectionActivated = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_payloadCreated = false
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new OverlordContain(thing, moduleData) }

  override getModuleNameKey(): NameKeyType { return nk.key() }

  getOverlordContainModuleData(): OverlordContainModuleData { return this.getModuleData() as OverlordContainModuleData }

  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new OverlordContainModuleData()
    if (ini) ini.initFromINIMultiProc(data, OverlordContainModuleData.buildFieldParse)
    return data
  }

  override asOpenContain(): OpenContain | null { return this } // treat as open container
  override isBustable(): boolean { return false } // can this container get busted by bunkerbuster? (ick)
  override isHealContain(): boolean { return false } // true when container only contains units while healing (not a transport!)
  override isTunnelContain(): boolean { return false }
  override isImmuneToClearBuildingAttacks(): boolean { return true }
  override isSpecialOverlordStyleContainer(): boolean { return true }

  override onObjectCreated(): void {
    if (RTS.GENERALS) return super.onObjectCreated() // A transport gets its passengers with its first update.
    OverlordContain.prototype.createPayload.call(this)
  }

  override createPayload(): void {
    if (RTS.GENERALS) return super.createPayload()
    const self = this.getOverlordContainModuleData()

    // Any number of different passengers can be loaded here at init time
    const object = this.getObject()!
    const contain = object.getContain()
    if (contain) {
      contain.enableLoadSounds(false)

      for (const iter of self.m_payloadTemplateNameData) {
        const temp = G.TheThingFactory!.findTemplate(iter)
        if (temp) {
          const payload = G.TheThingFactory!.newObject(temp, object.getTeam())

          if (contain.isValidContainerFor(payload, true)) contain.addToContain(payload)
        }
      }

      contain.enableLoadSounds(true)
    }

    this.m_payloadCreated = true
  }

  /** state change callback */
  override onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    // I can't use any convienience functions, as they will all get routed to the bunker I may carry.
    // I want just me.
    // Oh, and I don't want this function trying to do death.  That is more complicated and will be handled
    // on my death.
    if (newState !== BodyDamageType.BODY_RUBBLE && this.m_containListSize === 1) {
      const myGuy = this.m_containList[0]!
      myGuy.getBodyModule()!.setDamageState(newState)
    }
  }

  /**
   * An empty overlord is a conatiner, but a full one redirects calls to its passengers. If this returns null,
   * we are either empty or carrying a non container.
   */
  getRedirectedContain(): ContainModuleInterface | null {
    // Naturally, I can not use a redirectible convienience function
    // to answer if I am redirecting yet.

    // If I am empty, say no.
    if (this.m_containListSize < 1) return null

    // Shut off early to allow death to happen without my bunker having
    // trouble finding me to say goodbye as messages get sucked up the pipe to him.
    if (!this.m_redirectionActivated) return null

    const myGuy = this.m_containList[0]
    if (myGuy) return myGuy.getContain()

    return null // Or say no if they have no contain.
  }

  override onDie(damageInfo: DamageInfo | null): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.onDie(damageInfo)
      return
    }
    //Everything is fine if I am empty or carrying a regular guy.  If I have a redirected contain
    // set up, then I need to handle the order of death explicitly, or things will become confused
    // when I stop redirecting in the middle of the process.  Or I will get confused as my commands
    // get sucked up the pipe.

    // So this is an extend that lets me control the order of death.

    this.deactivateRedirectedContain()
    const myGuy = this.m_containList[0]!
    myGuy.kill()

    super.onDie(damageInfo)
  }

  /** Last possible moment cleanup */
  override onDelete(): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.onDelete()
      return
    }

    // Without my throwing the redirect switch, teardown deletion will get confused and fire off a bunch of asserts
    this.getRedirectedContain()!.removeAllContained()

    this.deactivateRedirectedContain()
    this.removeAllContained()

    super.onDelete()
  }

  /** Our main guy goes with us, but our redirected contain needs to do his thing too */
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    if (this.m_containListSize < 1) return

    // Need to capture our specific rider.  He will then kick passengers out if he is a Transport
    const myGuy = this.m_containList[0]!
    myGuy.setTeam(newOwner!.getDefaultTeam())
  }

  /** can this unit be Garrisoned? (ick) */
  override isGarrisonable(): boolean {
    if (this.getRedirectedContain() === null) return false

    return this.getRedirectedContain()!.isGarrisonable()
  }

  /** The bunker may want to, but we certainly don't */
  override isKickOutOnCapture(): boolean {
    if (this.getRedirectedContain() === null) return false // Me the Overlord doesn't want to

    return this.getRedirectedContain()!.isKickOutOnCapture()
  }

  override addToContainList(obj: Object | null): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.addToContainList(obj)
      return
    }

    this.getRedirectedContain()!.addToContainList(obj)
  }

  override addToContain(obj: Object | null): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.addToContain(obj)
      return
    }

    this.getRedirectedContain()!.addToContain(obj)
  }

  /**
   * Remove 'obj' from the m_containList of objects in this module. This will trigger an onRemoving event for the object that this module
   * is a part of and an onRemovedFrom event for the object being removed
   */
  override removeFromContain(obj: Object | null, exposeStealthUnits = false): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.removeFromContain(obj, exposeStealthUnits)
      return
    }

    this.getRedirectedContain()!.removeFromContain(obj, exposeStealthUnits)
  }

  /** Remove all contained objects from the contained list */
  override removeAllContained(exposeStealthUnits = false): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.removeAllContained(exposeStealthUnits)
      return
    }

    const fullList = this.getRedirectedContain()!.getContainedItemsList()!

    // The next one is chosen before this one goes, as `it++` does it in the C++.
    for (let obj = fullList[0]; obj; ) {
      const it = fullList[fullList.indexOf(obj) + 1]
      this.removeFromContain(obj, exposeStealthUnits)
      obj = it
    }
  }

  /** Iterate the contained list and call the callback on each of the objects */
  override iterateContained(func: ((...args: any[]) => any) | null, userData: unknown, reverse: boolean): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.iterateContained(func, userData, reverse)
      return
    }

    this.getRedirectedContain()!.iterateContained(func, userData, reverse)
  }

  /** object now contains 'obj' */
  override onContaining(obj: Object | null, wasSelected: boolean): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.onContaining(obj, wasSelected)

      if (RTS.GENERALS) this.activateRedirectedContain()
      else if (obj!.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
        this.activateRedirectedContain() //Am now carrying something

        // And this contain style explicitly sucks XP from our little friend.
        if (this.getOverlordContainModuleData().m_experienceSinkForRider && obj!.getExperienceTracker()) {
          obj!.getExperienceTracker()!.setExperienceSink(this.getObject()!.getID())
        }

        if (obj!.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) && this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)) {
          const myStealth = obj!.getStealth()
          if (myStealth) {
            myStealth.receiveGrant(true)
            // note to anyone... once stealth is granted to this gattlingcannon ( or such )
            // let its own stealthupdate govern the allowedtostealth cases
            // a portable structure never gets removed, so...
          }
        }
      }

      return
    }

    OpenContain.prototype.onContaining.call(this, obj, wasSelected)

    this.getRedirectedContain()!.onContaining(obj, wasSelected)
  }

  /** kill all objects inside. For us, this does not mean our rider */
  override killAllContained(): void {
    // This is a game call meant to clear actual passengers.  We don't want it to kill our turret.  That'd be wierd.
    if (this.getRedirectedContain()) this.getRedirectedContain()!.killAllContained()
  }

  /** object no longer contains 'obj' */
  override onRemoving(obj: Object | null): void {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      super.onRemoving(obj)
      return
    }

    OpenContain.prototype.onRemoving.call(this, obj)

    this.getRedirectedContain()!.onRemoving(obj)
  }

  override isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) return super.isValidContainerFor(obj, checkCapacity)

    return this.getRedirectedContain()!.isValidContainerFor(obj, checkCapacity)
  }

  override getContainCount(): number {
    const redir = this.getRedirectedContain()

    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (redir === null) return super.getContainCount()

    return redir.getContainCount()
  }

  override getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) {
      numTotal.value = 0
      numFull.value = 0
      return false
    } else {
      return this.getRedirectedContain()!.getContainerPipsToShow(numTotal, numFull)
    }
  }

  override getContainMax(): number {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) return super.getContainMax()

    return this.getRedirectedContain()!.getContainMax()
  }

  override getContainedItemsList(): (Object | null)[] | null {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) return super.getContainedItemsList()

    return this.getRedirectedContain()!.getContainedItemsList()
  }

  /** Does this type of Contain Visibly enclose its contents? */
  override isEnclosingContainerFor(obj: Object | null): boolean {
    // All of this redirection stuff makes it so that while I am normally a transport
    // for Overlord subObjects, once I have a passenger, _I_ become a transport of their type.
    // So, the answer to this question depends on if it is my passenger asking, or theirs.
    // As always, I can't use convience functions that get redirected on a ? like this.
    if (this.m_containListSize > 0 && obj === this.m_containList[0]) return false

    return true
  }

  /** Does this container display its contents on the ControlBar? */
  override isDisplayedOnControlBar(): boolean {
    // Do you mean me the Overlord, or my behavior of passing stuff on to my passengers?
    if (this.getRedirectedContain() === null) return false //No need to call up inheritance, this is a module based question, and I say no.

    return this.getRedirectedContain()!.isDisplayedOnControlBar()
  }

  override friend_getRider(): Object | null {
    // The draw order dependency bug for riders means that our draw module needs to cheat to get
    //around it.  So this is another function that knows it is getting around redirection to ask
    // an Overlord specific function.

    if (this.m_containListSize > 0) return this.m_containList[0]!

    return null
  }

  /** I need to shut this off since I can talk directly to my bunker, but he can never directly see me */
  activateRedirectedContain(): void {
    this.m_redirectionActivated = true
  }

  deactivateRedirectedContain(): void {
    this.m_redirectionActivated = false
  }

  /** if my object gets selected, then my visible passengers should, too */
  override clientVisibleContainedFlashAsSelected(): void {
    // THIS OVERRIDES GRAHAMS NASTY OVERRIDE THING
    // SO WE CAN FLASH THE PORTABLE BUNKER INSTEAD OF ITS OCCUPANTS
    const items = super.getContainedItemsList()

    if (items) {
      for (const object of items) {
        if (object && object.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) {
          const draw = object.getDrawable()
          if (draw) draw.flashAsSelected() //WOW!
        }
      }
    }
  }

  /** Hey, can I shoot out of this container? */
  override isPassengerAllowedToFire(id: ObjectID = ObjectID.INVALID_ID): boolean {
    if (RTS.GENERALS) return super.isPassengerAllowedToFire()
    const passenger = G.TheGameLogic!.findObjectByID(id)

    if (passenger !== null) {
      //only allow infantry, and turrets and such.  no vehicles.
      if (passenger.isKindOf(KindOfType.KINDOF_INFANTRY) === false && passenger.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE) === false) return false
    }

    if (this.getObject() && this.getObject()!.getContainedBy()) return false // nested containment voids firing, always

    return super.isPassengerAllowedToFire()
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
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // redirection activated
    xfer.xferBool(refTo(this, 'm_redirectionActivated'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
