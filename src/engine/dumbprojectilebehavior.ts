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

// Translated to TypeScript and changed: DumbProjectileBehavior.cpp and DumbProjectileBehavior.h.

import {
  BezierSegment, Coord3D, DamageInfo, DamageType, DeathType, DistanceCalculationType, FXList, type FieldParse, G, GameLogicRandomValueReal, INI, KindOfMaskType, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, Matrix3D,
  type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PI, type ParticleSystemTemplate, PathfindLayerEnum, type ProjectileUpdateInterface, StaticNameKey, type Thing,
  UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, Weapon, type WeaponSlotType, type WeaponTemplate, type Xfer, XferMode, ref, refTo, sqr, toInt, RTS, realRef, isTruce } from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('DumbProjectileBehavior')

const noCollisions = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)

/** Of calcFlightPath, which can run each frame. */
const flightCurve = new BezierSegment()
const targetVector = new Vector3()
const terrain = realRef()
/** Of update. */
const newVictimPos = new Coord3D()
const delta = new Coord3D()
const curDir = new Vector3()
const place = new Vector3()
const orientMtx = new Matrix3D()
const tmp = new Coord3D()

const DEFAULT_MAX_LIFESPAN = 10 * LOGICFRAMES_PER_SECOND

const dataFieldParse: readonly FieldParse<DumbProjectileBehaviorModuleData>[] = [
  ['MaxLifespan', INI.parseDurationUnsignedInt, null, 'm_maxLifespan'],
  ['TumbleRandomly', INI.parseBool, null, 'm_tumbleRandomly'],
  ['DetonateCallsKill', INI.parseBool, null, 'm_detonateCallsKill'],
  ['OrientToFlightPath', INI.parseBool, null, 'm_orientToFlightPath'],
  ['FirstHeight', INI.parseReal, null, 'm_firstHeight'],
  ['SecondHeight', INI.parseReal, null, 'm_secondHeight'],
  ['FirstPercentIndent', INI.parsePercentToReal, null, 'm_firstPercentIndent'],
  ['SecondPercentIndent', INI.parsePercentToReal, null, 'm_secondPercentIndent'],
  ['GarrisonHitKillRequiredKindOf', KindOfMaskType.parseFromINI, null, 'm_garrisonHitKillKindof'],
  ['GarrisonHitKillForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_garrisonHitKillKindofNot'],
  ['GarrisonHitKillCount', INI.parseInt, null, 'm_garrisonHitKillCount'],
  ['GarrisonHitKillFX', INI.parseFXList, null, 'm_garrisonHitKillFX'],
  ['FlightPathAdjustDistPerSecond', INI.parseVelocityReal, null, 'm_flightPathAdjustDistPerFrame'],
  [null, null, null, 0],
]

export class DumbProjectileBehaviorModuleData extends UpdateModuleData {
  // These four data define a Bezier curve. The first and last control points are the firer and victim.
  /** The first airborne control point will be this high above the highest intervening terrain */
  m_firstHeight = 0
  /** And the second, this. */
  m_secondHeight = 0
  /** The first point will be this percent along the target line */
  m_firstPercentIndent = 0
  /** And the second, this. */
  m_secondPercentIndent = 0
  m_maxLifespan = DEFAULT_MAX_LIFESPAN
  m_tumbleRandomly = false
  m_orientToFlightPath = true
  m_detonateCallsKill = false
  m_garrisonHitKillCount = 0
  /** the kind(s) of units that can be collided with */
  m_garrisonHitKillKindof = new KindOfMaskType()
  /** the kind(s) of units that CANNOT be collided with */
  m_garrisonHitKillKindofNot = new KindOfMaskType()
  m_garrisonHitKillFX: FXList | null = null
  m_flightPathAdjustDistPerFrame = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class DumbProjectileBehavior extends UpdateModule implements ProjectileUpdateInterface {
  /** ID of object that launched us (zero if not yet launched) */
  m_launcherID: ObjectID = ObjectID.INVALID_ID
  /** ID of object we are targeting (zero if not yet launched) */
  m_victimID: ObjectID = ObjectID.INVALID_ID
  /** weapon to fire at end (or null) */
  m_detonationWeaponTmpl: WeaponTemplate | null = null
  /** if we haven't collided by this frame, blow up anyway */
  m_lifespanFrame = 0
  /** The frame by frame flight path in a Bezier curve */
  m_flightPath: Coord3D[] = []
  // where the flight path started and ends, its speed and number of segments (in case we must regen it)
  m_flightPathStart = new Coord3D()
  m_flightPathEnd = new Coord3D()
  m_flightPathSpeed = 0
  m_flightPathSegments = 0
  /** Our current index in the flight path vector. Quicker than popping off. */
  m_currentFlightPathStep = 0
  m_extraBonusFlags = 0
  m_hasDetonated = false

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DumbProjectileBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDumbProjectileBehaviorModuleData(): DumbProjectileBehaviorModuleData { return this.getModuleData() as DumbProjectileBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DumbProjectileBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, DumbProjectileBehaviorModuleData.buildFieldParse)
    return data
  }

  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return this }

  projectileIsArmed(): boolean { return true }
  projectileGetLauncherID(): ObjectID { return this.m_launcherID }
  setFramesTillCountermeasureDiversionOccurs(_frames: number): void {}
  projectileNowJammed(): void {}

  /** Prepares the missile for launch via proper weapon-system channels. */
  projectileLaunchAtObjectOrPosition(
    victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null,
  ): void {
    const d = this.getDumbProjectileBehaviorModuleData()

    this.m_launcherID = launcher ? launcher.getID() : ObjectID.INVALID_ID
    this.m_extraBonusFlags = launcher ? launcher.getWeaponBonusCondition() : 0
    this.m_victimID = victim ? victim.getID() : ObjectID.INVALID_ID
    this.m_detonationWeaponTmpl = detWeap
    this.m_lifespanFrame = (G.TheGameLogic!.getFrame() + d.m_maxLifespan) >>> 0

    const projectile = this.getObject()

    Weapon.positionProjectileForLaunch(projectile, launcher, wslot, specificBarrelToUse)

    this.projectileFireAtObjectOrPosition(victim, victimPos, detWeap, exhaustSysOverride)
  }

  /** The actual firing of the missile once setup. Uses a Bezier curve with points parameterized in ini */
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, _exhaustSysOverride: ParticleSystemTemplate | null): void {
    const d = this.getDumbProjectileBehaviorModuleData()
    const projectile = this.getObject()!
    const weaponSpeed = detWeap ? detWeap.getWeaponSpeed() : 0
    const minWeaponSpeed = detWeap ? detWeap.getMinWeaponSpeed() : 0

    // if an object, aim at the center, not the ground part
    const victimPosToUse = new Coord3D()
    if (victim) victim.getGeometryInfo().getCenterPosition(victim.getPosition()!, victimPosToUse)
    else victimPosToUse.set(victimPos!)

    if (detWeap && detWeap.isScaleWeaponSpeed()) {
      // Some weapons want to scale their start speed to the range
      const minRange = detWeap.getMinimumAttackRange()
      const maxRange = detWeap.getUnmodifiedAttackRange()
      const range = fround(Math.sqrt(G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(projectile, victimPosToUse, DistanceCalculationType.FROM_CENTER_2D)))
      const rangeRatio = fround(fround(range - minRange) / fround(maxRange - minRange))
      this.m_flightPathSpeed = fround(fround(rangeRatio * fround(weaponSpeed - minWeaponSpeed)) + minWeaponSpeed)
    } else this.m_flightPathSpeed = weaponSpeed

    const physics = projectile.getPhysics()
    if (d.m_tumbleRandomly && physics) {
      physics.setPitchRate(GameLogicRandomValueReal(fround(-1 / PI), fround(1 / PI)))
      physics.setYawRate(GameLogicRandomValueReal(fround(-1 / PI), fround(1 / PI)))
      physics.setRollRate(GameLogicRandomValueReal(fround(-1 / PI), fround(1 / PI)))
    }

    this.m_flightPathStart.set(this.getObject()!.getPosition()!)
    this.m_flightPathEnd.set(victimPosToUse)
    if (!this.calcFlightPath(true)) {
      // Can only fail if wildly incorrect points
      G.TheGameLogic!.destroyObject(projectile)
      return
    }
    this.m_currentFlightPathStep = 0 // We are at the first point, because the launching put us there
  }

  calcFlightPath(recalcNumSegments: boolean): boolean {
    const d = this.getDumbProjectileBehaviorModuleData()

    // The C++ fills an array of its own and makes the curve from it.
    const controlPoints = flightCurve.m_controlPoints
    const [start, first, second, end] = controlPoints as [Coord3D, Coord3D, Coord3D, Coord3D]
    // First point is us, last point is them
    start.set(this.m_flightPathStart)
    end.set(this.m_flightPathEnd)

    const onMap = G.ThePartitionManager!.estimateTerrainExtremesAlongLine(start, end, null, terrain, null, null)
    if (!onMap) return false
    let highestInterveningTerrain = terrain.value

    // X and Y for inner points are along the line between us, so normalize and scale a vector between us, but only use the x and y of the result
    targetVector.X = fround(end.x - start.x)
    targetVector.Y = fround(end.y - start.y)
    targetVector.Z = fround(end.z - start.z)

    const targetDistance = targetVector.Length()
    targetVector.Normalize()
    const firstDistance = fround(targetDistance * d.m_firstPercentIndent)
    const secondDistance = fround(targetDistance * d.m_secondPercentIndent)

    first.x = fround(fround(targetVector.X * firstDistance) + start.x) // add world start to offset along the origin based vector
    first.y = fround(fround(targetVector.Y * firstDistance) + start.y)
    second.x = fround(fround(targetVector.X * secondDistance) + start.x)
    second.y = fround(fround(targetVector.Y * secondDistance) + start.y)

    // Z's are determined using the highest intervening height so they won't hit hills, low end bounded by current Zs
    highestInterveningTerrain = Math.max(highestInterveningTerrain, start.z)
    highestInterveningTerrain = Math.max(highestInterveningTerrain, end.z)
    first.z = fround(highestInterveningTerrain + d.m_firstHeight)
    second.z = fround(highestInterveningTerrain + d.m_secondHeight)

    // With four control points, we have a curve. We will decide how many frames we want to take to get to the target,
    // and fill our vector with those curve points.
    if (recalcNumSegments) {
      const flightDistance = flightCurve.getApproximateLength()
      // Without a speed the original has no number of segments that it could use. There the reference takes 1.
      this.m_flightPathSegments = toInt(Math.ceil(fround(flightDistance / (this.m_flightPathSpeed > 0 ? this.m_flightPathSpeed : 1))))
    }
    flightCurve.getSegmentPoints(this.m_flightPathSegments, this.m_flightPath)

    return true
  }

  projectileHandleCollision(other: Object | null): boolean {
    const d = this.getDumbProjectileBehaviorModuleData()

    if (other !== null) {
      const projectileLauncher = G.TheGameLogic!.findObjectByID(this.projectileGetLauncherID())

      // if it's not the specific thing we were targeting, see if we should incidentally collide...
      // What a payload drops has no weapon here. The original crashes then, the reference goes on.
      if (this.m_detonationWeaponTmpl !== null && !this.m_detonationWeaponTmpl.shouldProjectileCollideWith(projectileLauncher, this.getObject(), other, this.m_victimID)) return true

      if (d.m_garrisonHitKillCount > 0 && !isTruce(this.getObject()!.getControllingPlayer(), other.getControllingPlayer())) {
        const contain = other.getContain()
        if (contain && contain.getContainCount() > 0 && contain.isGarrisonable() && !contain.isImmuneToClearBuildingAttacks()) {
          let numKilled = 0

          // garrisonable buildings subvert the normal process here.
          const items = contain.getContainedItemsList()
          if (items) {
            for (let it = items[0]; it && numKilled < d.m_garrisonHitKillCount; ) {
              const thingToKill = it
              // the next one is known before, since the dead leave the list
              it = items[items.indexOf(thingToKill) + 1]
              if (!thingToKill.isEffectivelyDead() && thingToKill.isKindOfMulti(d.m_garrisonHitKillKindof, d.m_garrisonHitKillKindofNot)) {
                if (projectileLauncher) projectileLauncher.scoreTheKill(thingToKill)
                thingToKill.kill()
                ++numKilled
              }
            }
          }

          if (numKilled > 0) {
            // note, fx is played at center of building, not at grenade's location
            FXList.doFXObj(d.m_garrisonHitKillFX, other, null)

            this.getObject()!.getControllingPlayer()!.getAcademyStats()!.recordClearedGarrisonedBuilding()

            // don't do the normal explosion; just destroy ourselves & return
            G.TheGameLogic!.destroyObject(this.getObject())

            return true
          }
        }
      }
    }

    // collided with something... blow'd up!
    this.detonate()

    // mark ourself as "no collisions" (since we might still exist in slow death mode)
    this.getObject()!.setStatus(noCollisions)
    return true
  }

  detonate(): void {
    if (this.m_hasDetonated && !RTS.GENERALS) return

    const obj = this.getObject()!
    if (this.m_detonationWeaponTmpl) G.TheWeaponStore!.handleProjectileDetonation(this.m_detonationWeaponTmpl, obj, obj.getPosition(), this.m_extraBonusFlags)

    if (this.m_detonationWeaponTmpl && !this.getDumbProjectileBehaviorModuleData().m_detonateCallsKill) G.TheGameLogic!.destroyObject(obj)
    else {
      // don't call kill(); do it manually, so we can specify DEATH_DETONATED
      const damageInfo = new DamageInfo()
      damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
      damageInfo.in.m_deathType = DeathType.DEATH_DETONATED
      damageInfo.in.m_sourceID = ObjectID.INVALID_ID
      damageInfo.in.m_amount = obj.getBodyModule()!.getMaxHealth()
      obj.attemptDamage(damageInfo)
    }

    if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(true)

    this.m_hasDetonated = true
  }

  /** Simulate one frame of a missile's behavior */
  override update(): UpdateSleepTime {
    const d = this.getDumbProjectileBehaviorModuleData()

    if (this.m_lifespanFrame !== 0 && G.TheGameLogic!.getFrame() >= this.m_lifespanFrame) {
      // lifetime demands detonation
      this.detonate()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (this.m_currentFlightPathStep >= this.m_flightPath.length) {
      // No more steps to use. Would go out of bounds on vector, so have to do something.
      // We could allow physics to take over and make us fall, but the point of this whole task
      // is to guarantee where the shell explodes. This way, it _will_ explode at the target point.
      this.detonate()
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    if (this.m_victimID !== ObjectID.INVALID_ID && d.m_flightPathAdjustDistPerFrame > 0) {
      const victim = G.TheGameLogic!.findObjectByID(this.m_victimID)
      if (victim) {
        victim.getGeometryInfo().getCenterPosition(victim.getPosition()!, newVictimPos)
        delta.x = fround(newVictimPos.x - this.m_flightPathEnd.x)
        delta.y = fround(newVictimPos.y - this.m_flightPathEnd.y)
        delta.z = fround(newVictimPos.z - this.m_flightPathEnd.z)
        const distVictimMovedSqr = fround(fround(sqr(delta.x) + sqr(delta.y)) + sqr(delta.z))
        if (distVictimMovedSqr > fround(0.1)) {
          let distVictimMoved = fround(Math.sqrt(distVictimMovedSqr))
          if (distVictimMoved > d.m_flightPathAdjustDistPerFrame) distVictimMoved = d.m_flightPathAdjustDistPerFrame
          delta.normalize()
          this.m_flightPathEnd.x = fround(this.m_flightPathEnd.x + fround(distVictimMoved * delta.x))
          this.m_flightPathEnd.y = fround(this.m_flightPathEnd.y + fround(distVictimMoved * delta.y))
          this.m_flightPathEnd.z = fround(this.m_flightPathEnd.z + fround(distVictimMoved * delta.z))
          if (!this.calcFlightPath(false)) {
            this.detonate()
            return UpdateSleepTime.UPDATE_SLEEP_NONE
          }
        }
      }
    }

    // Otherwise, continue to force the flight path
    let flightStep = this.m_flightPath[this.m_currentFlightPathStep]!

    if (d.m_orientToFlightPath && !d.m_tumbleRandomly && (this.m_currentFlightPathStep > 0 || !RTS.GENERALS)) {
      let prevPos: Coord3D
      let curPos = flightStep
      if (this.m_currentFlightPathStep > 0) {
        // get it from the flight path and not from the object, on which Physics is applying gravity, which we duly ignore
        prevPos = this.m_flightPath[this.m_currentFlightPathStep - 1]!
      } else if (this.m_flightPath.length >= 2) {
        // on the zeroeth frame orient it the same as if it were on frame 1!
        prevPos = this.m_flightPath[0]!
        curPos = this.m_flightPath[1]!
      } else {
        // The original reads behind the end of a path with one point. This is the reference's repair.
        prevPos = this.m_flightPathStart
        curPos = this.m_flightPathEnd
        flightStep = this.m_flightPathEnd
      }

      curDir.Set(fround(curPos.x - prevPos.x), fround(curPos.y - prevPos.y), fround(curPos.z - prevPos.z))
      curDir.Normalize() // buildTransformMatrix wants it this way
      place.Set(flightStep.x, flightStep.y, flightStep.z)
      orientMtx.buildTransformMatrix(place, curDir)
      this.getObject()!.setTransformMatrix(orientMtx)
    } else this.getObject()!.setPosition(flightStep)

    // note that we want to use getHighestLayerForDestination() here, so that anything even slightly
    // below the bridge translates into GROUND. (getLayerForDestination just does a "closest" check)
    const oldLayer = this.getObject()!.getLayer()
    const newLayer = G.TheTerrainLogic!.getHighestLayerForDestination(this.getObject()!.getPosition())
    this.getObject()!.setLayer(newLayer)

    if (oldLayer !== PathfindLayerEnum.LAYER_GROUND && newLayer === PathfindLayerEnum.LAYER_GROUND) {
      // see if we' still in the bridge's xy area
      tmp.set(this.getObject()!.getPosition()!)
      tmp.z = 9999
      const testLayer = G.TheTerrainLogic!.getHighestLayerForDestination(tmp)
      if (testLayer === oldLayer) {
        // ensure we are slightly above the bridge, to account for fudge & sloppy art
        const FUDGE = 2
        tmp.z = fround(G.TheTerrainLogic!.getLayerHeight(tmp.x, tmp.y, testLayer) + FUDGE)
        this.getObject()!.setPosition(tmp)
        // blow'd up!
        this.detonate()
        return UpdateSleepTime.UPDATE_SLEEP_NONE
      }
    }

    ++this.m_currentFlightPathStep

    return UpdateSleepTime.UPDATE_SLEEP_NONE // This no longer flys with physics, so it needs to not sleep
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferObjectID(refTo(this, 'm_launcherID'))
    xfer!.xferObjectID(refTo(this, 'm_victimID'))

    xfer!.xferInt(refTo(this, 'm_flightPathSegments'))
    xfer!.xferReal(refTo(this, 'm_flightPathSpeed'))
    xfer!.xferCoord3D(this.m_flightPathStart)
    xfer!.xferCoord3D(this.m_flightPathEnd)

    // weapon template
    const weaponTemplateName = ref('')
    if (this.m_detonationWeaponTmpl) weaponTemplateName.value = this.m_detonationWeaponTmpl.getName()
    xfer!.xferAsciiString(weaponTemplateName)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (weaponTemplateName.value === '') this.m_detonationWeaponTmpl = null
      else {
        this.m_detonationWeaponTmpl = G.TheWeaponStore!.findWeaponTemplate(weaponTemplateName.value)
        if (this.m_detonationWeaponTmpl === null) throw new Error('SC_INVALID_DATA')
      }
    }

    xfer!.xferUnsignedInt(refTo(this, 'm_lifespanFrame'))
  }

  /**
   * The file has neither the flight path nor the step. In the original a projectile in flight detonates after loading, and the reference sends it off from its muzzle once more.
   * It moves on by one step in each frame since its launch, so here it goes on from where it is.
   */
  override loadPostProcess(): void {
    super.loadPostProcess()

    if (this.m_flightPathSegments > 0) this.calcFlightPath(false)
    if (this.m_lifespanFrame !== 0) this.m_currentFlightPathStep = G.TheGameLogic!.getFrame() + this.getDumbProjectileBehaviorModuleData().m_maxLifespan - this.m_lifespanFrame
  }
}
