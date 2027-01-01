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

// Translated to TypeScript and changed: AutoHealBehavior.cpp and AutoHealBehavior.h.

import {
  type BodyDamageType, Coord3D, type DamageInfo, type DamageModuleInterface, DisabledType, type DisabledMaskType, DistanceCalculationType, FOREVER, type FieldParse, G, GameLogicRandomValue, INI, KindOfMaskType,
  MAKE_DISABLED_MASK, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Object, ParticleSystemID, type ParticleSystemTemplate, PartitionFilterAlive,
  PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, SET_ALL_KINDOFMASK_BITS, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData,
  UpdateSleepTime, type UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, WorldAnimationOptions, type Xfer, XferType, mixin, ref, refTo, Pro,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('AutoHealBehavior')

const HELD = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)

const dataFieldParse: readonly FieldParse<AutoHealBehaviorModuleData>[] = [
  ['StartsActive', INI.parseBool, null, 'm_initiallyActive'],
  ['SingleBurst', INI.parseBool, null, 'm_singleBurst'],
  ['HealingAmount', INI.parseInt, null, 'm_healingAmount'],
  ['HealingDelay', INI.parseDurationUnsignedInt, null, 'm_healingDelay'],
  ['Radius', INI.parseReal, null, 'm_radius'],
  ['KindOf', KindOfMaskType.parseFromINI, null, 'm_kindOf'],
  ['ForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_forbiddenKindOf'],
  ['RadiusParticleSystemName', INI.parseParticleSystemTemplate, null, 'm_radiusParticleSystemTmpl'],
  ['UnitHealPulseParticleSystemName', INI.parseParticleSystemTemplate, null, 'm_unitHealPulseParticleSystemTmpl'],
  ['StartHealingDelay', INI.parseDurationUnsignedInt, null, 'm_startHealingDelay'],
  ['AffectsWholePlayer', INI.parseBool, null, 'm_affectsWholePlayer'],
  ['SkipSelfForHealing', INI.parseBool, null, 'm_skipSelfForHealing'],
  [null, null, null, 0],
]

export class AutoHealBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_initiallyActive = false
  m_singleBurst = false
  m_healingAmount = 0
  m_healingDelay = 0xffffffff
  /** how long since our last damage till autoheal starts. */
  m_startHealingDelay = 0
  /** If non-zero, then it becomes a area effect. */
  m_radius = 0
  /** I have more than a range, I try to affect everything the player owns */
  m_affectsWholePlayer = false
  m_skipSelfForHealing = false
  /** Only these types can heal -- defaults to everything. */
  m_kindOf = new KindOfMaskType()
  m_forbiddenKindOf = new KindOfMaskType()
  /** Optional particle system meant to apply to entire effect for entire duration. */
  m_radiusParticleSystemTmpl: ParticleSystemTemplate | null = null
  /** Optional particle system applying to each object getting healed each heal pulse. */
  m_unitHealPulseParticleSystemTmpl: ParticleSystemTemplate | null = null

  constructor() {
    super()
    SET_ALL_KINDOFMASK_BITS(this.m_kindOf)
  }

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

interface AutoHealPlayerScanHelper {
  m_kindOfToTest: KindOfMaskType
  m_forbiddenKindOf: KindOfMaskType
  m_theHealer: Object
  m_objectList: Object[]
  m_skipSelfForHealing: boolean
}

function checkForAutoHeal(testObj: Object, helper: AutoHealPlayerScanHelper): void {
  const listToAddTo = helper.m_objectList

  if (testObj.isEffectivelyDead()) return

  if (testObj.getControllingPlayer() !== helper.m_theHealer.getControllingPlayer()) return

  if (testObj.isOffMap()) return

  if (helper.m_skipSelfForHealing && testObj === helper.m_theHealer) return

  if (!testObj.isAnyKindOf(helper.m_kindOfToTest)) return

  if (testObj.isAnyKindOf(helper.m_forbiddenKindOf)) return

  if (testObj.getBodyModule()!.getHealth() >= testObj.getBodyModule()!.getMaxHealth()) return

  listToAddTo.push(testObj)
}

export interface AutoHealBehavior extends UpgradeMux {}
export class AutoHealBehavior extends UpdateModule implements UpgradeMux, DamageModuleInterface {
  m_upgradeExecuted = false

  m_radiusParticleSystemID: ParticleSystemID = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  /** With several things that wake this module its sleep alone does not say when it may heal. This guards the waking in onDamage. */
  m_soonestHealFrame = 0
  m_stopped = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const d = this.getAutoHealBehaviorModuleData()

    const obj = this.getObject()!

    // The object has no place yet, so the particles stay at the map's origin. The reference makes them in the first update, where the object is.
    if (d.m_radiusParticleSystemTmpl) {
      const particleSystem = G.TheParticleSystemManager!.createParticleSystem(d.m_radiusParticleSystemTmpl)
      if (particleSystem) {
        particleSystem.setPosition(obj.getPosition())
        this.m_radiusParticleSystemID = particleSystem.getSystemID()
      }
    }

    if (d.m_initiallyActive) {
      this.giveSelfUpgrade()
      // start these guys with random phasings so that we don't
      // have all of 'em check on the same frame.
      const delay = this.getAutoHealBehaviorModuleData().m_healingDelay
      this.setWakeFrame(this.getObject(), UPDATE_SLEEP(GameLogicRandomValue(1, delay | 0)))
    } else {
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    }
  }

  override destroy(): void {
    if (this.m_radiusParticleSystemID !== ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID) G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_radiusParticleSystemID)
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new AutoHealBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getAutoHealBehaviorModuleData(): AutoHealBehaviorModuleData { return this.getModuleData() as AutoHealBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new AutoHealBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, AutoHealBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }

  /** Damage has been dealt, this is an opportunity to reach to that damage */
  onDamage(damageInfo: DamageInfo | null): void {
    if (this.m_stopped) return

    const d = this.getAutoHealBehaviorModuleData()
    if (this.isUpgradeActive() && d.m_radius === 0) {
      // if this is nonzero, getting damaged resets our healing process. so go to
      // sleep for this long.
      if (d.m_startHealingDelay > 0) {
        this.setWakeFrame(this.getObject(), UPDATE_SLEEP(d.m_startHealingDelay | 0))
      } else if (G.TheGameLogic!.getFrame() > this.m_soonestHealFrame) {
        // We can only force an immediate wake if we are ready to heal.  Otherwise we will
        // heal on a timer AND at every damage input.
        this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
      }
    }
  }
  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  override update(): UpdateSleepTime {
    if (this.m_stopped) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const self = this.getObject()!
    const d = this.getAutoHealBehaviorModuleData()

    // do not heal if our status bit is not on.
    // do not heal if our status is effectively dead.  There ain't no coming back, man!
    if (!this.isUpgradeActive() || self.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    if (d.m_affectsWholePlayer) {
      // Even newer system, I can ignore radius and iterate objects on the owning player.  Faster than scanning range 10,000,000
      const owningPlayer = self.getControllingPlayer()
      if (owningPlayer) {
        const objectsToHeal: Object[] = []
        const helper: AutoHealPlayerScanHelper = {
          m_kindOfToTest: d.m_kindOf,
          m_forbiddenKindOf: d.m_forbiddenKindOf,
          m_objectList: objectsToHeal,
          m_theHealer: self,
          m_skipSelfForHealing: d.m_skipSelfForHealing,
        }

        // Smack all objects with this function, and we will end up with a list of Objects deserving of pulseHealObject
        owningPlayer.iterateObjects(checkForAutoHeal, helper)

        for (const obj of objectsToHeal) this.pulseHealObject(obj)
      }
      return UPDATE_SLEEP(d.m_healingDelay | 0)
    } else if (d.m_radius === 0) {
      // ORIGINAL SYSTEM -- JUST HEAL SELF!

      // do not heal if we are at max health already
      const body = self.getBodyModule()!
      if (body.getHealth() < body.getMaxHealth()) {
        this.pulseHealObject(self)
        return UPDATE_SLEEP(d.m_healingDelay | 0)
      } else {
        // go to sleep forever -- we'll wake back up when we are damaged again
        return UpdateSleepTime.UPDATE_SLEEP_FOREVER
      }
    } else {
      // EXPANDED SYSTEM -- HEAL FRIENDLIES IN RADIUS
      // setup scan filters
      const relationship = new PartitionFilterRelationship(self, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES)
      const filterMapStatus = new PartitionFilterSameMapStatus(self)
      const filterAlive = new PartitionFilterAlive()
      const filters = [relationship, filterAlive, filterMapStatus]

      // scan objects in our region
      const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
        self.getPosition(), d.m_radius, DistanceCalculationType.FROM_CENTER_2D, filters,
      )!
      for (let obj = iter.first(); obj; obj = iter.next()) {
        // do not heal if we are at max health already
        const body = obj.getBodyModule()!
        if (body.getHealth() < body.getMaxHealth()) {
          if (obj.isAnyKindOf(d.m_kindOf) && !obj.isAnyKindOf(d.m_forbiddenKindOf)) {
            if (!d.m_skipSelfForHealing || obj !== self) {
              this.pulseHealObject(obj)

              if (d.m_singleBurst && G.TheGameLogic!.getDrawIconUI()) {
                if (G.TheAnim2DCollection && G.TheWritableGlobalData!.m_getHealedAnimationName !== '') {
                  const animTemplate = G.TheAnim2DCollection.findTemplate(G.TheWritableGlobalData!.m_getHealedAnimationName)

                  if (animTemplate) {
                    const pos = obj.getPosition()!
                    const iconPosition = new Coord3D(pos.x, pos.y, fround(pos.z + obj.getGeometryInfo().getMaxHeightAbovePosition()))
                    G.TheInGameUI!.addWorldAnimation(
                      animTemplate, iconPosition, WorldAnimationOptions.WORLD_ANIM_FADE_ON_EXPIRE,
                      G.TheWritableGlobalData!.m_getHealedAnimationDisplayTimeInSeconds, G.TheWritableGlobalData!.m_getHealedAnimationZRisePerSecond,
                    )
                  }
                }
              }
            }
          }
        }
      }
      iter.destroy()

      return UPDATE_SLEEP(d.m_singleBurst ? UpdateSleepTime.UPDATE_SLEEP_FOREVER : d.m_healingDelay | 0)
    }
  }
  /** Nobody may change the mask that this gives. */
  override getDisabledTypesToProcess(): DisabledMaskType { return HELD }

  stopHealing(): void {
    this.m_stopped = true
    this.m_soonestHealFrame = FOREVER
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  /** pretend like we have not been activated yet, so we can be reactivated later */
  undoUpgrade(): void {
    this.m_soonestHealFrame = 0
    this.setUpgradeExecuted(false)
  }

  upgradeImplementation(): void { this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE) }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getAutoHealBehaviorModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getAutoHealBehaviorModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getAutoHealBehaviorModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getAutoHealBehaviorModuleData().m_upgradeMuxData.m_requiresAllTriggers }
  isUpgradeActive(): boolean { return this.isAlreadyUpgraded() }
  isSubObjectsUpgrade(): boolean { return false }

  pulseHealObject(obj: Object): void {
    if (this.m_stopped) return

    const data = this.getAutoHealBehaviorModuleData()

    // A closed fault: who stands in the healing of an ambulance or a tower gets nothing of a single burst for many, as an emergency repair is.
    if (data.m_radius === 0 || (Pro.repairs && data.m_singleBurst)) obj.attemptHealing(fround(data.m_healingAmount), this.getObject())
    else obj.attemptHealingFromSoleBenefactor(fround(data.m_healingAmount), this.getObject(), data.m_healingDelay)

    if (data.m_unitHealPulseParticleSystemTmpl) {
      const system = G.TheParticleSystemManager!.createParticleSystem(data.m_unitHealPulseParticleSystemTmpl)
      if (system) system.setPosition(obj.getPosition())
    }

    this.m_soonestHealFrame = (G.TheGameLogic!.getFrame() + data.m_healingDelay) >>> 0 // In case onDamage tries to wake us up early
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)

    this.upgradeMuxCRC(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    this.upgradeMuxXfer(xfer)

    // particle system id
    xfer!.xferUser_Ref(refTo(this, 'm_radiusParticleSystemID'), XferType.Enum)

    // Timer safety
    xfer!.xferUnsignedInt(refTo(this, 'm_soonestHealFrame'))

    // stopped
    xfer!.xferBool(refTo(this, 'm_stopped'))
  }

}
mixin(AutoHealBehavior, UpgradeMux)
