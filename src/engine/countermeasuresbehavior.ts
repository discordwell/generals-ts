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

// Translated to TypeScript and changed: CountermeasuresBehavior.cpp and CountermeasuresBehavior.h.

import {
  Coord3D, type DisabledMaskType, DisabledType, DistanceCalculationType, type FieldParse, G, GameLogicRandomValueReal, INI, MAKE_DISABLED_MASK, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, Vector2, type Xfer,
  mixin, ref, refTo, untranslated,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CountermeasuresBehavior')

const heldMask = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)

const dataFieldParse: readonly FieldParse<CountermeasuresBehaviorModuleData>[] = [
  ['FlareTemplateName', INI.parseAsciiString, null, 'm_flareTemplateName'],
  ['FlareBoneBaseName', INI.parseAsciiString, null, 'm_flareBoneBaseName'],
  ['VolleySize', INI.parseUnsignedInt, null, 'm_volleySize'],
  ['VolleyArcAngle', INI.parseAngleReal, null, 'm_volleyArcAngle'],
  ['VolleyVelocityFactor', INI.parseReal, null, 'm_volleyVelocityFactor'],
  ['DelayBetweenVolleys', INI.parseDurationUnsignedInt, null, 'm_framesBetweenVolleys'],
  ['NumberOfVolleys', INI.parseUnsignedInt, null, 'm_numberOfVolleys'],
  ['ReloadTime', INI.parseDurationUnsignedInt, null, 'm_reloadFrames'],
  ['EvasionRate', INI.parsePercentToReal, null, 'm_evasionRate'],
  ['MustReloadAtAirfield', INI.parseBool, null, 'm_mustReloadAtAirfield'],
  ['MissileDecoyDelay', INI.parseDurationUnsignedInt, null, 'm_missileDecoyFrames'],
  ['ReactionLaunchLatency', INI.parseDurationUnsignedInt, null, 'm_countermeasureReactionFrames'],
  [null, null, null, 0],
]

export class CountermeasuresBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_flareTemplateName = ''
  m_flareBoneBaseName = ''
  m_evasionRate = 0
  m_volleySize = 0
  m_volleyArcAngle = 0
  m_volleyVelocityFactor = 1
  m_framesBetweenVolleys = 0
  m_numberOfVolleys = 0
  m_reloadFrames = 0
  m_missileDecoyFrames = 0
  m_countermeasureReactionFrames = 0
  m_mustReloadAtAirfield = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

export class CountermeasuresBehaviorInterface {
  reportMissileForCountermeasures(missile: Object | null): void { return untranslated('CountermeasuresBehaviorInterface::reportMissileForCountermeasures = 0') }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID { return untranslated('CountermeasuresBehaviorInterface::calculateCountermeasureToDivertTo = 0') }
  reloadCountermeasures(): void { return untranslated('CountermeasuresBehaviorInterface::reloadCountermeasures = 0') }
  isActive(): boolean { return untranslated('CountermeasuresBehaviorInterface::isActive = 0') }
}

export interface CountermeasuresBehavior extends UpgradeMux {}
/** Fires countermeasures when under missile threat, and diverts missiles to the flares. */
export class CountermeasuresBehavior extends UpdateModule implements UpgradeMux, CountermeasuresBehaviorInterface {
  m_upgradeExecuted = false
  /** countermeasures in the world */
  m_counterMeasures: ObjectID[] = []
  /** number of countermeasures that can be launched to divert missiles */
  m_availableCountermeasures: number
  /** number of countermeasures currently able to divert missiles */
  m_activeCountermeasures = 0
  /** number of missiles that have been diverted to countermeasures */
  m_divertedMissiles = 0
  /** grand total of all missiles that were ever fired at me */
  m_incomingMissiles = 0
  /** the frame countermeasures will be launched after initial hostile act */
  m_reactionFrame = 0
  /** frame the next volley is fired */
  m_nextVolleyFrame = 0
  /** the frame countermeasures will be ready to use again */
  m_reloadFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const data = this.getCountermeasuresBehaviorModuleData()
    this.m_availableCountermeasures = Math.imul(data.m_numberOfVolleys, data.m_volleySize) >>> 0

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new CountermeasuresBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getCountermeasuresBehaviorModuleData(): CountermeasuresBehaviorModuleData { return this.getModuleData() as CountermeasuresBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CountermeasuresBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, CountermeasuresBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }
  override getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return this }

  override getDisabledTypesToProcess(): DisabledMaskType { return heldMask }

  upgradeImplementation(): void { this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE) }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getCountermeasuresBehaviorModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getCountermeasuresBehaviorModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getCountermeasuresBehaviorModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getCountermeasuresBehaviorModuleData().m_upgradeMuxData.m_requiresAllTriggers }
  isUpgradeActive(): boolean { return this.isAlreadyUpgraded() }
  isSubObjectsUpgrade(): boolean { return false }

  reportMissileForCountermeasures(missile: Object | null): void {
    if (!missile) return

    // Record the number of missiles that have been fired at us
    this.m_incomingMissiles = (this.m_incomingMissiles + 1) >>> 0

    if ((this.m_availableCountermeasures + this.m_activeCountermeasures) >>> 0 > 0) {
      // We have countermeasures we can use. Determine now whether or not the incoming missile will be diverted.
      const data = this.getCountermeasuresBehaviorModuleData()

      if (GameLogicRandomValueReal(0, 1) < data.m_evasionRate) {
        // This missile will be diverted!
        for (const u of missile.getBehaviorModules()) {
          const pui = u.getProjectileUpdateInterface()
          if (pui !== null) {
            // Make sure the missile diverts after a delay. The delay needs to be larger than
            // the countermeasure reaction time or else the missile won't have a countermeasure to divert to!
            pui.setFramesTillCountermeasureDiversionOccurs(data.m_missileDecoyFrames)
            this.m_divertedMissiles = (this.m_divertedMissiles + 1) >>> 0

            if (this.m_activeCountermeasures === 0 && this.m_reactionFrame === 0) {
              // We need to launch our first volley of countermeasures, but we can't do it now. If we
              // do, it'll look too artificial. Instead, we need to set up a timer to fake a reaction delay.
              this.m_reactionFrame = (G.TheGameLogic!.getFrame() + data.m_countermeasureReactionFrames) >>> 0
            }
            break
          }
        }
      }
    }
  }

  calculateCountermeasureToDivertTo(_victim: Object): ObjectID {
    const data = this.getCountermeasuresBehaviorModuleData()

    // Flares are pushed to the back of the list, and only the "newest", as many as one volley has, are looked at.
    let iteratorMax = Math.max(data.m_volleySize, 1)

    const closestDist = fround(1e15)
    let closestFlare: Object | null = null

    // The original means the closest flare, but looks at the first that it finds again and again. In front of the list the reference stops.
    for (let it = this.m_counterMeasures.length - 1; it >= 0 && iteratorMax--; --it) {
      const obj = G.TheGameLogic!.findObjectByID(this.m_counterMeasures[it]!)
      if (obj) {
        const dist = G.ThePartitionManager!.getDistanceSquared(obj, this.getObject(), DistanceCalculationType.FROM_CENTER_2D)
        if (dist < closestDist) closestFlare = obj
        break
      }
    }

    if (closestFlare) return closestFlare.getID()
    return ObjectID.INVALID_ID
  }

  isActive(): boolean { return this.isUpgradeActive() }

  override update(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()
    const data = this.getCountermeasuresBehaviorModuleData()
    const obj = this.getObject()!

    if (obj.isEffectivelyDead()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    if (!this.isUpgradeActive()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    // Validate all existing flares, and clean them up as needed.
    for (let it = 0; it < this.m_counterMeasures.length; ) {
      if (!G.TheGameLogic!.findObjectByID(this.m_counterMeasures[it]!)) {
        this.m_counterMeasures.splice(it, 1)
        this.m_activeCountermeasures = (this.m_activeCountermeasures - 1) >>> 0
      } else ++it
    }

    if (obj.isAirborneTarget()) {
      // Handle flare volley launching (initial reaction, and continuation firing).
      if (this.m_availableCountermeasures) {
        // Deal with the initial volley, but wait until we are permitted to react.
        if (this.m_reactionFrame) {
          if (this.m_reactionFrame === now) {
            // We have been shot at and now that the reaction timer has expired, fire a full volley of countermeasures.
            this.launchVolley()
            this.m_nextVolleyFrame = (now + data.m_framesBetweenVolleys) >>> 0
            this.m_reactionFrame = 0
          }
        }

        // Handle subsequent volley launching.
        if (this.m_nextVolleyFrame === now) {
          this.launchVolley()
          this.m_nextVolleyFrame = (now + data.m_framesBetweenVolleys) >>> 0
        }
      }
    }

    // Handle auto-reloading (data.m_reloadFrames of zero means it's not possible to auto-reload).
    // Aircraft that don't auto-reload require landing at an airfield for resupply.
    if (!this.m_availableCountermeasures && data.m_reloadFrames) {
      if (this.m_reloadFrame !== 0) {
        // We've successfully reloaded automatically.
        if (this.m_reloadFrame <= now) this.reloadCountermeasures()
      } else {
        // We just started reloading, so set the frame it'll be ready.
        this.m_reloadFrame = (now + data.m_reloadFrames) >>> 0
      }
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  reloadCountermeasures(): void {
    const data = this.getCountermeasuresBehaviorModuleData()
    this.m_availableCountermeasures = Math.imul(data.m_numberOfVolleys, data.m_volleySize) >>> 0
    this.m_reloadFrame = 0
  }

  launchVolley(): void {
    const data = this.getCountermeasuresBehaviorModuleData()
    const obj = this.getObject()!

    const volleySize = fround(data.m_volleySize)
    for (let i = 0; i < data.m_volleySize; i++) {
      // Each flare in a volley will calculate a different vector to fly out. We have a +/- angle to
      // spread out equally. With only one flare, it'll come straight out the back. Two flares will
      // launch at the extreme positive and negative angle. Three flares will launch at extreme angles
      // plus straight back. Four or more will divvy it up equally.
      const currentVolley = fround(i)
      let ratio = 0
      if (volleySize !== 1) {
        // ratio between -1.0 and +1.0
        ratio = fround(fround(fround(currentVolley / fround(volleySize - 1)) * 2) - 1)
      }
      const angle = fround(ratio * data.m_volleyArcAngle)

      const vel = new Coord3D()
      const physics = obj.getPhysics()!

      // Calculate the angle to fire the flare by taking the facing angle and rotating it
      // and then scaling it by it's velocity (if it's moving).
      obj.getUnitDirectionVector3D(vel)
      const flareVector = new Vector2(vel.x, vel.y)
      flareVector.Normalize()
      flareVector.Rotate(angle)
      vel.x = flareVector.X
      vel.y = flareVector.Y
      vel.z = 0

      let velocity = physics.getVelocityMagnitude()
      if (velocity < 1) velocity = -10
      vel.scale(fround(velocity * data.m_volleyVelocityFactor))

      const thing = G.TheThingFactory!.findTemplate(data.m_flareTemplateName)
      if (thing) {
        const flare = G.TheThingFactory!.newObject(thing, obj.getControllingPlayer()!.getDefaultTeam())!
        flare.setPosition(obj.getPosition())
        flare.setOrientation(obj.getOrientation())
        physics.transferVelocityTo(flare.getPhysics())
        flare.getPhysics()!.applyMotiveForce(vel)
        this.m_activeCountermeasures = (this.m_activeCountermeasures + 1) >>> 0
        this.m_availableCountermeasures = (this.m_availableCountermeasures - 1) >>> 0
        this.m_counterMeasures.push(flare.getID())
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
    this.upgradeMuxCRC(xfer)
  }

  /** m_reloadFrame is not saved: after loading, the reloading begins anew. */
  override xfer(xfer: Xfer | null): void {
    const currentVersion = 2
    const version = ref(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
    this.upgradeMuxXfer(xfer)

    if (version.value >= 2) {
      xfer!.xferSTLObjectIDVector(this.m_counterMeasures)
      xfer!.xferUnsignedInt(refTo(this, 'm_availableCountermeasures'))
      xfer!.xferUnsignedInt(refTo(this, 'm_activeCountermeasures'))
      xfer!.xferUnsignedInt(refTo(this, 'm_divertedMissiles'))
      xfer!.xferUnsignedInt(refTo(this, 'm_incomingMissiles'))
      xfer!.xferUnsignedInt(refTo(this, 'm_reactionFrame'))
      xfer!.xferUnsignedInt(refTo(this, 'm_nextVolleyFrame'))
    }
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
    this.upgradeMuxLoadPostProcess()
  }
}
mixin(CountermeasuresBehavior, UpgradeMux)
