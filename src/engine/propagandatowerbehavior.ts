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

// Translated to TypeScript and changed: PropagandaTowerBehavior.cpp and PropagandaTowerBehavior.h.

import {
  DISABLEDMASK_ALL, type DamageInfo, type DieModuleInterface, type DisabledMaskType, DisabledType, DistanceCalculationType, FXList, type FieldParse, G, INI, KINDOFMASK_NONE, KindOfType,
  LOGICFRAMES_PER_SECOND, MAKE_DISABLED_MASK, MAKE_KINDOF_MASK, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes,
  PartitionFilterAcceptByKindOf, PartitionFilterAlive, PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, type Player, StaticNameKey,
  type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeTemplate, UpgradeType, WeaponBonusConditionType, type Xfer, XferMode, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('PropagandaTowerBehavior')

const allButHeld = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)
allButHeld.flip()

const structureMask = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE)

/** This class is used to track objects as they exit our area of influence */
class ObjectTracker {
  objectID: ObjectID = ObjectID.INVALID_ID
  next: ObjectTracker | null = null
}

const dataFieldParse: readonly FieldParse<PropagandaTowerBehaviorModuleData>[] = [
  ['Radius', INI.parseReal, null, 'm_scanRadius'],
  ['DelayBetweenUpdates', INI.parseDurationUnsignedInt, null, 'm_scanDelayInFrames'],
  ['HealPercentEachSecond', INI.parsePercentToReal, null, 'm_autoHealPercentPerSecond'],
  ['UpgradedHealPercentEachSecond', INI.parsePercentToReal, null, 'm_upgradedAutoHealPercentPerSecond'],
  ['PulseFX', INI.parseFXList, null, 'm_pulseFX'],
  ['UpgradeRequired', INI.parseAsciiString, null, 'm_upgradeRequired'],
  ['UpgradedPulseFX', INI.parseFXList, null, 'm_upgradedPulseFX'],
  ['AffectsSelf', INI.parseBool, null, 'm_affectsSelf'],
  [null, null, null, 0],
]

export class PropagandaTowerBehaviorModuleData extends UpdateModuleData {
  m_scanRadius: number = 1
  /** how frequently we do an update scan */
  m_scanDelayInFrames: number = 100
  /** how much % of max health we heal per second */
  m_autoHealPercentPerSecond: number = fround(0.01)
  m_pulseFX: FXList | null = null
  /** Upgrade required to use the upgraded pulse FX */
  m_upgradeRequired: string = ''
  m_upgradedAutoHealPercentPerSecond: number = fround(0.02)
  m_upgradedPulseFX: FXList | null = null
  m_affectsSelf: boolean = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class PropagandaTowerBehavior extends UpdateModule implements DieModuleInterface {
  /** last frame we did a scan on */
  m_lastScanFrame: number = 0
  /** objects that are inside our area of influence */
  m_insideList: ObjectTracker | null = null
  /** Upgrade required to use the upgraded pulse FX */
  m_upgradeRequired: UpgradeTemplate | null = null

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PropagandaTowerBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getPropagandaTowerBehaviorModuleData(): PropagandaTowerBehaviorModuleData { return this.getModuleData() as PropagandaTowerBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PropagandaTowerBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, PropagandaTowerBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getDie(): DieModuleInterface | null { return this }

  /** Need to process when disabled, because our update needs to actively let go of our effect on people. */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_ALL }

  override onDelete(): void {
    // remove any benefits from anybody in our area of influence
    this.removeAllInfluence()
  }

  override onObjectCreated(): void {
    const modData = this.getPropagandaTowerBehaviorModuleData()

    // convert module upgrade name to a pointer
    this.m_upgradeRequired = G.TheUpgradeCenter!.findUpgrade(modData.m_upgradeRequired)
  }

  override onCapture(oldOwner: Player | null, newOwner: Player | null): void {
    // We don't function for the neutral player.
    if (newOwner === G.ThePlayerList!.getNeutralPlayer()) {
      this.removeAllInfluence()
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    } else this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override update(): UpdateSleepTime {
    const modData = this.getPropagandaTowerBehaviorModuleData()

    // prevent the tower from working while under construction
    const self = this.getObject()!
    if (self.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (self.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) {
      this.removeAllInfluence()
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }

    if (self.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    if (self.isDisabled()) {
      // We need to let go of everyone if we are EMPd or underpowered or yadda, but not if we are only held
      if (self.getDisabledFlags().anyIntersectionWith(allButHeld)) {
        this.removeAllInfluence()
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    }

    if (self.getContainedBy() && self.getContainedBy()!.getContainedBy()) {
      // If our container is contained, we turn off, as isPassengersAllowedToFire does for attacking.
      this.removeAllInfluence()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    // if it's not time to scan, nothing to do
    const currentFrame = G.TheGameLogic!.getFrame()
    if ((currentFrame - this.m_lastScanFrame) >>> 0 >= modData.m_scanDelayInFrames) {
      this.doScan()
      this.m_lastScanFrame = currentFrame
    }

    // go through any objects in our area of influence and do the effect logic on them
    let prev: ObjectTracker | null = null
    let next: ObjectTracker | null = null
    for (let curr = this.m_insideList; curr; curr = next) {
      next = curr.next

      const obj = G.TheGameLogic!.findObjectByID(curr.objectID)
      if (
        obj &&
        (obj.isKindOf(KindOfType.KINDOF_SCORE) || obj.isKindOf(KindOfType.KINDOF_SCORE_CREATE) || obj.isKindOf(KindOfType.KINDOF_SCORE_DESTROY) || obj.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY))
      ) {
        // give any bonus to this object
        this.effectLogic(obj, true, this.getPropagandaTowerBehaviorModuleData())

        // record this element as the previous one found in the list
        prev = curr
      } else {
        // remove this entry from our inside list so we don't have to search through it again
        if (prev) prev.next = curr.next
        else this.m_insideList = curr.next
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  onDie(damageInfo: DamageInfo | null): void {
    // remove any benefits from anybody in our area of influence
    this.removeAllInfluence()
  }

  /** Grant or remove effect to this object */
  effectLogic(obj: Object, giving: boolean, modData: PropagandaTowerBehaviorModuleData): void {
    const effectUpgraded = this.getObject()!.getControllingPlayer()!.hasUpgradeComplete(this.m_upgradeRequired)

    if (giving) {
      if (obj.hasAnyDamageWeapon()) {
        if (!obj.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ENTHUSIASTIC)) obj.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ENTHUSIASTIC)

        if (effectUpgraded) {
          if (!obj.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_SUBLIMINAL)) obj.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_SUBLIMINAL)
        }
      }

      // grant health to this object as well
      const body = obj.getBodyModule()
      if (body) {
        let healthPercent: number
        if (effectUpgraded) healthPercent = modData.m_upgradedAutoHealPercentPerSecond
        else healthPercent = modData.m_autoHealPercentPerSecond

        const amount = fround(fround(healthPercent / LOGICFRAMES_PER_SECOND) * body.getMaxHealth())

        // the healing does not stack: an object is healed by one tower only, until that one's scan delay is over
        obj.attemptHealingFromSoleBenefactor(amount, this.getObject(), modData.m_scanDelayInFrames)
      }
    } else {
      // taking effect away
      obj.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_ENTHUSIASTIC)
      obj.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_SUBLIMINAL)
    }
  }

  /** Remove all influence from objects we've given bonuses to */
  removeAllInfluence(): void {
    // go through all objects we've given bonuses to and remove them
    for (let o = this.m_insideList; o; o = o.next) {
      const obj = G.TheGameLogic!.findObjectByID(o.objectID)
      if (obj) this.effectLogic(obj, false, this.getPropagandaTowerBehaviorModuleData())
    }

    // delete the list of objects under our influence
    this.m_insideList = null
  }

  doScan(): void {
    const modData = this.getPropagandaTowerBehaviorModuleData()
    const us = this.getObject()!
    let newInsideList: ObjectTracker | null = null

    // The act of scanning is when we play our effect
    let upgradePresent = false
    if (this.m_upgradeRequired) {
      // see if we have the upgrade
      switch (this.m_upgradeRequired.getUpgradeType()) {
        case UpgradeType.UPGRADE_TYPE_PLAYER: {
          const player = us.getControllingPlayer()!

          upgradePresent = player.hasUpgradeComplete(this.m_upgradeRequired)
          break
        }

        case UpgradeType.UPGRADE_TYPE_OBJECT: {
          upgradePresent = us.hasUpgrade(this.m_upgradeRequired)
          break
        }
      }
    }

    let doFX = true
    // if it is us, or if it is he and we do see him
    const overlord = us.getContainedBy()
    if (overlord) {
      // dealing with someone else's tower
      if (us.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer()) {
        // so they don't give up their position
        if (overlord.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !overlord.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) doFX = false
      }

      // towers that are riding IN things cannot do their scan: this is an Emperor tank in a helicopter
      if (us.isKindOf(KindOfType.KINDOF_VEHICLE) && !us.isKindOf(KindOfType.KINDOF_PORTABLE_STRUCTURE)) return

      // towers that are riding ON things that are in turn riding IN things cannot do their scan
      const helix = overlord.getContainedBy()
      if (helix) return
    }

    // dealing with someone else's tower
    if (us.getControllingPlayer() !== G.ThePlayerList!.getLocalPlayer()) {
      // Certainly don't play if we ourselves are stealthed.
      if (us.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !us.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) doFX = false
    }

    if (doFX) {
      // play the right pulse
      if (upgradePresent) FXList.doFXObj(modData.m_upgradedPulseFX, us)
      else FXList.doFXObj(modData.m_pulseFX, us)
    }

    // setup scan filters
    const relationship = new PartitionFilterRelationship(us, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES)
    const filterAlive = new PartitionFilterAlive()
    const filterMapStatus = new PartitionFilterSameMapStatus(us)
    const filterOutBuildings = new PartitionFilterAcceptByKindOf(KINDOFMASK_NONE, structureMask)
    const filters = [relationship, filterAlive, filterMapStatus, filterOutBuildings]

    // scan objects in our region
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      us.getPosition(), modData.m_scanRadius, DistanceCalculationType.FROM_CENTER_2D, filters,
    )!
    for (let obj = iter.first(); obj; obj = iter.next()) {
      // ignore ourselves, unless Design wants us to affect ourselves
      if (obj === us && !modData.m_affectsSelf) continue

      // record this object as being in the new "in list"
      const newEntry = new ObjectTracker()
      newEntry.objectID = obj.getID()
      newEntry.next = newInsideList
      newInsideList = newEntry
    }

    //
    // now that we have a list of objects that are in our area of influence, look through
    // the objects that were last recorded as in our area of influence and remove any
    // bonus we've given them (if they are within the area of effect of another tower it's
    // OK, they'll get the bonus back again when that tower does a scan which won't be too long
    //
    for (let curr = this.m_insideList; curr; curr = curr.next) {
      // find this entry in the new list
      let o: ObjectTracker | null
      for (o = newInsideList; o; o = o.next) if (o.objectID === curr.objectID) break

      // if entry wasn't there, remove the bonus from this object
      if (o === null) {
        const obj = G.TheGameLogic!.findObjectByID(curr.objectID)
        if (obj) this.effectLogic(obj, false, modData)
      }
    }

    // set the new inside list to the one we're recording
    this.m_insideList = newInsideList

    iter.destroy()
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    // last scan frame
    xfer!.xferUnsignedInt(refTo(this, 'm_lastScanFrame'))

    // inside list tracking
    const insideCount = ref(0)
    for (let trackerEntry = this.m_insideList; trackerEntry; trackerEntry = trackerEntry.next) insideCount.value = (insideCount.value + 1) & 0xffff
    xfer!.xferUnsignedShort(insideCount)
    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      // write all entries
      for (let trackerEntry = this.m_insideList; trackerEntry; trackerEntry = trackerEntry.next) xfer!.xferObjectID(refTo(trackerEntry, 'objectID'))
    } else {
      // sanity
      if (this.m_insideList !== null) throw new Error('SC_INVALID_DATA')

      // read all entries
      for (let i = 0; i < insideCount.value; ++i) {
        // allocate new tracker entry and tie to list
        const trackerEntry = new ObjectTracker()
        trackerEntry.next = this.m_insideList
        this.m_insideList = trackerEntry

        // read object id
        xfer!.xferObjectID(refTo(trackerEntry, 'objectID'))
      }
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
