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

// Translated to TypeScript and changed: Weapon.cpp and Weapon.h.
//
// Firing is entered again while it runs: damage kills something, and that fires a weapon of its own. What lives across a shot is made anew, and the objects at the head of this file are
// only used where nothing can fire in between.

import {
  AssistedTargetingUpdate, AudioEventRTS, Coord2D, Coord3D, DamageInfo, DamageInfoInput, DamageType, DamageTypeFlags, DeathType, DistanceCalculationType, FXList, type FieldParse, G,
  GameLogicRandomValue, GameLogicRandomValueReal, ConvertDurationFromMsecsToFrames, Cos, HUGE_DAMAGE_AMOUNT, INI, INILoadType, KindOfType, LaserUpdate, LocomotorSetType, Matrix3D,
  NO_MAX_SHOTS_LIMIT, NameKeyType, Object, ObjectCreationList, ObjectID, ObjectStatusMaskType, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, PI, ParticleSystemTemplate, PathfindLayerEnum,
  ProjectileStreamUpdate, ProjectileUpdateInterface, REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, REAL_TO_UNSIGNEDINT, type Ref, Region3D, Relationship, SimpleObjectIterator, Sin, Snapshot, Sqrt, StaticNameKey,
  SubsystemInterface, TBridgeAttackInfo, TheDeathNames, TheVeterancyNames, TheWeaponAffectsMaskNames, TheWeaponBonusFieldNames, TheWeaponBonusNames, TheWeaponCollideMaskNames,
  TheWeaponPrefireNames, TheWeaponReloadNames, ThingTemplate, Vector3, VeterancyLevel, WWMATH_EPSILON, WWMath, WeaponAffectsMaskType, WeaponAntiMaskType, WeaponBonusConditionType,
  WeaponBonus_Field, WeaponCollideMaskType, WeaponPrefireType, WeaponReloadType, WeaponSlotType, WeaponStatus, WhichTurretType, Xfer, XferMode, XferType, isNone, ref, refTo, sqr, stricmp, sum3,
} from './all.ts'

const fround = Math.fround
const INT_MAX = 0x7fffffff

const ATTACK_RANGE_CALC_TYPE = DistanceCalculationType.FROM_BOUNDINGSPHERE_2D

// damage is ALWAYS 3d
const DAMAGE_RANGE_CALC_TYPE = DistanceCalculationType.FROM_BOUNDINGSPHERE_3D

// Note - undersize by 1/4 of a pathfind cell, so that the goal is not teetering on the edge
// of firing range.  jba.
const UNDERSIZE = fround(PATHFIND_CELL_SIZE_F * 0.25)

function parsePerVetLevelAsciiString(ini: INI, _instance: unknown, store: Ref<string[]>): void {
  const v = INI.scanIndexList(ini.getNextToken(), TheVeterancyNames)
  store.value[v] = ini.getNextAsciiString()
}

function parseAllVetLevelsAsciiString(ini: INI, _instance: unknown, store: Ref<string[]>): void {
  store.value.fill(ini.getNextAsciiString())
}

function parsePerVetLevelFXList(ini: INI, _instance: unknown, store: Ref<(FXList | null)[]>): void {
  const v = INI.scanIndexList(ini.getNextToken(), TheVeterancyNames)
  const fx = ref<FXList | null>(null)
  INI.parseFXList(ini, null, fx, null)
  store.value[v] = fx.value
}

function parseAllVetLevelsFXList(ini: INI, _instance: unknown, store: Ref<(FXList | null)[]>): void {
  const fx = ref<FXList | null>(null)
  INI.parseFXList(ini, null, fx, null)
  store.value.fill(fx.value)
}

function parsePerVetLevelPSys(ini: INI, _instance: unknown, store: Ref<(ParticleSystemTemplate | null)[]>): void {
  const v = INI.scanIndexList(ini.getNextToken(), TheVeterancyNames)
  const pst = ref<ParticleSystemTemplate | null>(null)
  INI.parseParticleSystemTemplate(ini, null, pst, null)
  store.value[v] = pst.value
}

function parseAllVetLevelsPSys(ini: INI, _instance: unknown, store: Ref<(ParticleSystemTemplate | null)[]>): void {
  const pst = ref<ParticleSystemTemplate | null>(null)
  INI.parseParticleSystemTemplate(ini, null, pst, null)
  store.value.fill(pst.value)
}

export class WeaponBonus {
  m_field: number[] = new Array(WeaponBonus_Field.FIELD_COUNT).fill(1)

  set(that: WeaponBonus): this {
    for (let i = 0; i < WeaponBonus_Field.FIELD_COUNT; ++i) this.m_field[i] = that.m_field[i]!
    return this
  }

  clear(): void {
    for (let i = 0; i < WeaponBonus_Field.FIELD_COUNT; ++i) this.m_field[i] = 1
  }

  getField(f: WeaponBonus_Field): number { return this.m_field[f]! }
  setField(f: WeaponBonus_Field, v: number): void { this.m_field[f] = v }

  appendBonuses(bonus: WeaponBonus): void {
    for (let f = 0; f < WeaponBonus_Field.FIELD_COUNT; ++f) {
      bonus.m_field[f] = fround(bonus.m_field[f]! + fround(this.m_field[f]! - 1))
    }
  }
}

export class WeaponBonusSet {
  m_bonus: WeaponBonus[] = Array.from({ length: WeaponBonusConditionType.WEAPONBONUSCONDITION_COUNT }, () => new WeaponBonus())

  destroy(): void {}

  appendBonuses(flags: number, bonus: WeaponBonus): void {
    if (flags === 0) return // my, that was easy

    for (let i = 0; i < WeaponBonusConditionType.WEAPONBONUSCONDITION_COUNT; ++i) {
      if ((flags & (1 << i)) === 0) continue

      this.m_bonus[i]!.appendBonuses(bonus)
    }
  }

  parseWeaponBonusSet(ini: INI): void {
    const wb = INI.scanIndexList(ini.getNextToken(), TheWeaponBonusNames)
    const wf = INI.scanIndexList(ini.getNextToken(), TheWeaponBonusFieldNames) as WeaponBonus_Field
    this.m_bonus[wb]!.setField(wf, INI.scanPercentToReal(ini.getNextToken()))
  }
  /** For a field that is the set itself. */
  static parseWeaponBonusSet_INI_void_void_void(ini: INI, _instance: unknown, store: Ref<WeaponBonusSet>, _userData?: unknown): void {
    store.value.parseWeaponBonusSet(ini)
  }
  /** For a field that is a pointer to one. */
  static parseWeaponBonusSetPtr(ini: INI, _instance: unknown, store: Ref<WeaponBonusSet>, _userData?: unknown): void {
    store.value.parseWeaponBonusSet(ini)
  }
}

export class HistoricWeaponDamageInfo {
  /** The time and location this weapon was fired */
  frame: number
  location: Coord3D

  constructor(f: number, l: Coord3D) {
    this.frame = f
    this.location = l.clone()
  }
}

const bonusScratch = new WeaponBonus()
const estimateInput = new DamageInfoInput()
const sneakyOffset = new Coord3D()
const fxTargetPos = new Coord3D()
const damageDirection = new Coord3D()
const shockWaveVector = new Coord3D()
const sourceVector = new Vector3()
const damageVector = new Vector3()

function is2DDistSquaredLessThan(a: Coord3D, b: Coord3D, distSqr: number): boolean {
  const da = fround(sqr(fround(a.x - b.x)) + sqr(fround(a.y - b.y)))
  return da <= distSqr
}

export class WeaponTemplate {
  m_nextTemplate: WeaponTemplate | null = null

  m_name = 'NoNameWeapon'
  m_nameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_projectileStreamName = ''
  m_laserName = ''
  m_laserBoneName = ''
  m_primaryDamage = 0
  m_primaryDamageRadius = 0
  m_secondaryDamage = 0
  m_secondaryDamageRadius = 0
  m_shockWaveAmount = 0
  m_shockWaveRadius = 0
  m_shockWaveTaperOff = 0
  m_attackRange = 0
  m_minimumAttackRange = 0
  m_requestAssistRange = 0
  m_aimDelta = 0
  m_scatterRadius = 0
  m_scatterTargetScalar = 0
  m_scatterTargets: Coord2D[] = []
  m_damageType: DamageType = DamageType.DAMAGE_EXPLOSION
  m_deathType: DeathType = DeathType.DEATH_NORMAL
  m_weaponSpeed = 999999 // effectively instant
  m_minWeaponSpeed = 999999 // effectively instant
  m_isScaleWeaponSpeed = false
  m_weaponRecoil = 0 // no recoil
  m_minTargetPitch = -PI
  m_maxTargetPitch = PI
  m_radiusDamageAngle = PI // PI each way, so full circle
  m_projectileName = '' // no projectile
  m_projectileTmpl: ThingTemplate | null = null
  m_fireOCLNames: string[] = new Array(VeterancyLevel.LEVEL_COUNT).fill('')
  m_projectileDetonationOCLNames: string[] = new Array(VeterancyLevel.LEVEL_COUNT).fill('')
  m_projectileExhausts: (ParticleSystemTemplate | null)[] = new Array(VeterancyLevel.LEVEL_COUNT).fill(null)
  m_fireOCLs: (ObjectCreationList | null)[] = new Array(VeterancyLevel.LEVEL_COUNT).fill(null)
  m_projectileDetonationOCLs: (ObjectCreationList | null)[] = new Array(VeterancyLevel.LEVEL_COUNT).fill(null)
  m_fireFXs: (FXList | null)[] = new Array(VeterancyLevel.LEVEL_COUNT).fill(null)
  m_projectileDetonateFXs: (FXList | null)[] = new Array(VeterancyLevel.LEVEL_COUNT).fill(null)
  m_fireSound = new AudioEventRTS()
  m_fireSoundLoopTime = 0
  m_extraBonus: WeaponBonusSet | null = null
  m_clipSize = 0
  m_clipReloadTime = 0
  m_minDelayBetweenShots = 0
  m_maxDelayBetweenShots = 0
  m_continuousFireOneShotsNeeded = INT_MAX
  m_continuousFireTwoShotsNeeded = INT_MAX
  m_continuousFireCoastFrames = 0
  m_autoReloadWhenIdleFrames = 0
  m_shotsPerBarrel = 1
  m_antiMask: number = WeaponAntiMaskType.WEAPON_ANTI_GROUND // but not air or projectile.
  m_affectsMask: number = WeaponAffectsMaskType.WEAPON_AFFECTS_ALLIES | WeaponAffectsMaskType.WEAPON_AFFECTS_ENEMIES | WeaponAffectsMaskType.WEAPON_AFFECTS_NEUTRALS
  // most projectile weapons don't want to collide with nontargeted enemies/allies or trees...
  m_collideMask: number = WeaponCollideMaskType.WEAPON_COLLIDE_STRUCTURES
  m_damageDealtAtSelfPosition = false
  m_reloadType: WeaponReloadType = WeaponReloadType.AUTO_RELOAD
  m_prefireType: WeaponPrefireType = WeaponPrefireType.PREFIRE_PER_SHOT
  m_historicBonusTime = 0
  m_historicBonusRadius = 0
  m_historicBonusCount = 0
  m_historicBonusWeapon: WeaponTemplate | null = null
  m_leechRangeWeapon = false
  m_capableOfFollowingWaypoint = false
  m_isShowsAmmoPips = false
  m_allowAttackGarrisonedBldgs = false
  m_playFXWhenStealthed = false
  m_preAttackDelay = 0
  m_continueAttackRange = 0
  m_infantryInaccuracyDist = 0
  m_damageStatusType: ObjectStatusTypes = ObjectStatusTypes.OBJECT_STATUS_NONE
  m_suspendFXDelay = 0
  m_dieOnDetonate = false

  m_historicDamage: HistoricWeaponDamageInfo[] = []

  destroy(): void {
    this.m_nextTemplate?.destroy()

    // delete any extra-bonus that's present
    this.m_extraBonus?.destroy()
  }

  /** The assignment that the compiler of the C++ writes: member by member, so a pointer such as m_extraBonus is shared afterwards. */
  set(that: WeaponTemplate): this {
    const { m_scatterTargets, m_fireSound, m_historicDamage } = this
    globalThis.Object.assign(this, that)
    m_scatterTargets.splice(0, Infinity, ...that.m_scatterTargets.map(target => target.clone()))
    m_historicDamage.splice(0, Infinity, ...that.m_historicDamage.map(h => new HistoricWeaponDamageInfo(h.frame, h.location)))
    this.m_scatterTargets = m_scatterTargets
    this.m_historicDamage = m_historicDamage
    this.m_fireSound = m_fireSound.set(that.m_fireSound)
    this.m_fireOCLNames = [...that.m_fireOCLNames]
    this.m_projectileDetonationOCLNames = [...that.m_projectileDetonationOCLNames]
    this.m_projectileExhausts = [...that.m_projectileExhausts]
    this.m_fireOCLs = [...that.m_fireOCLs]
    this.m_projectileDetonationOCLs = [...that.m_projectileDetonationOCLs]
    this.m_fireFXs = [...that.m_fireFXs]
    this.m_projectileDetonateFXs = [...that.m_projectileDetonateFXs]
    return this
  }

  reset(): void {
    this.m_historicDamage.length = 0
  }

  friend_setNextTemplate(nextTemplate: WeaponTemplate | null): void { this.m_nextTemplate = nextTemplate }
  friend_clearNextTemplate(): WeaponTemplate | null { const ret = this.m_nextTemplate; this.m_nextTemplate = null; return ret }
  isOverride(): boolean { return this.m_nextTemplate !== null }

  getFieldParse(): readonly FieldParse<WeaponTemplate>[] { return WeaponTemplate.TheWeaponTemplateFieldParseTable }

  /**
   * fire the weapon. return the logic-frame in which the damage will be dealt.
   *
   * If the damage will be determined at an indeterminate later date (eg, via Projectile),
   * or will never be dealt (eg, target was out of range), return zero.
   *
   * You may not pass null for source or target.
   */
  fireWeaponTemplate(
    sourceObj: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, victimObj: Object | null, victimPos: Coord3D | null, bonus: WeaponBonus,
    isProjectileDetonation: boolean, ignoreRanges: boolean, firingWeapon: Weapon, projectileID: Ref<ObjectID> | null, inflictDamage: boolean,
  ): number {
    if (sourceObj === null || (victimObj === null && victimPos === null)) return 0

    const sourceID = sourceObj.getID()
    const sourcePos = sourceObj.getPosition()!

    let distSqr: number
    let victimID: ObjectID
    if (victimObj) {
      victimPos = victimObj.getPosition()!
      victimID = victimObj.getID()

      const ai = victimObj.getAI()
      if (ai !== null && ai.getSneakyTargetingOffset(sneakyOffset)) {
        victimPos = victimPos.clone()
        victimPos.x = fround(victimPos.x + sneakyOffset.x)
        victimPos.y = fround(victimPos.y + sneakyOffset.y)
        victimPos.z = fround(victimPos.z + sneakyOffset.z)

        // for a sneaky offset, we always target a position rather than an object
        victimObj = null
        victimID = ObjectID.INVALID_ID
        distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(sourceObj, victimPos, ATTACK_RANGE_CALC_TYPE)
      } else {
        if (victimObj.isKindOf(KindOfType.KINDOF_BRIDGE)) {
          // Bridges are kind of oddball - they have 2 target points at either end.
          const info = new TBridgeAttackInfo()
          G.TheTerrainLogic!.getBridgeAttackPoints(victimObj, info)
          distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(sourceObj, info.attackPoint1, ATTACK_RANGE_CALC_TYPE)
          victimPos = info.attackPoint1
          const distSqr2 = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(sourceObj, info.attackPoint2, ATTACK_RANGE_CALC_TYPE)
          if (distSqr > distSqr2) {
            // Try the other one.
            distSqr = distSqr2
            victimPos = info.attackPoint2
          }
        } else {
          distSqr = G.ThePartitionManager!.getDistanceSquared(sourceObj, victimObj, ATTACK_RANGE_CALC_TYPE)
        }
      }
    } else {
      victimPos = victimPos!
      victimID = ObjectID.INVALID_ID
      distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(sourceObj, victimPos, ATTACK_RANGE_CALC_TYPE)
    }

    //Only perform this check if the weapon isn't a leech range weapon (which can have unlimited range!)
    if (!ignoreRanges && !this.isLeechRangeWeapon()) {
      const attackRangeSqr = sqr(this.getAttackRange(bonus))
      if (distSqr > attackRangeSqr) return 0
    }

    if (!ignoreRanges) {
      const minAttackRangeSqr = sqr(this.getMinimumAttackRange())
      if (distSqr < minAttackRangeSqr && !isProjectileDetonation) return 0
    }

    // call this even if FXList is null, because this also handles stuff like Gun Barrel Recoil
    if (sourceObj.getDrawable()) {
      if (victimObj) {
        victimObj.getGeometryInfo().getCenterPosition(victimObj.getPosition()!, fxTargetPos)
      } else {
        fxTargetPos.set(victimPos)
      }
      const reAngle = this.getWeaponRecoilAmount()
      const reDir = reAngle !== 0 ? WWMath.Atan2(fround(victimPos.y - sourcePos.y), fround(victimPos.x - sourcePos.x)) : 0
      const v = sourceObj.getVeterancyLevel()
      let fx = isProjectileDetonation ? this.getProjectileDetonateFX(v) : this.getFireFX(v)

      if (G.TheGameLogic!.getFrame() < firingWeapon.getSuspendFXFrame()) fx = null

      let handled: boolean

      if (
        !sourceObj.isLocallyControlled() && // if user watching is not controller and
        sourceObj.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && // if unit is stealthed (like a Pathfinder)
        !sourceObj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && // but not detected...
        !sourceObj.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED) && // and not disguised...
        !sourceObj.isKindOf(KindOfType.KINDOF_MINE) && // and not a mine (which always do the FX, even if hidden)...
        !this.isPlayFXWhenStealthed() // and not a weapon marked to playwhenstealthed
      ) {
        handled = true // then let's just pretend like we did the fx by returning true
      } else {
        handled = sourceObj.getDrawable()!.handleWeaponFireFX(wslot, specificBarrelToUse, fx, this.getWeaponSpeed(), reAngle, reDir, fxTargetPos, this.getPrimaryDamageRadius(bonus))
      }

      if (handled === false && fx !== null) {
        // bah. just play it at the drawable's pos.
        const where = this.isContactWeapon() ? fxTargetPos : sourceObj.getDrawable()!.getPosition()
        FXList.doFXPos(fx, where, sourceObj.getDrawable()!.getTransformMatrix(), this.getWeaponSpeed(), fxTargetPos, this.getPrimaryDamageRadius(bonus))
      }
    }

    // Now do the FireOCL if there is one
    {
      const v = sourceObj.getVeterancyLevel()
      const oclToUse = isProjectileDetonation ? this.getProjectileDetonationOCL(v) : this.getFireOCL(v)
      if (oclToUse) ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(oclToUse, sourceObj, null)
    }

    const projectileDestination = victimPos.clone() //Need to copy this, as we have a pointer to their actual position
    let scatterRadius = 0
    if (this.m_scatterRadius > 0 || (this.m_infantryInaccuracyDist > 0 && victimObj && victimObj.isKindOf(KindOfType.KINDOF_INFANTRY))) {
      // This weapon scatters, so clear the victimObj, as we are no longer shooting it directly,
      // and find a random point within the radius to shoot at as victimPos
      scatterRadius = this.m_scatterRadius

      // if it's an object, aim at the center, not the ground part (srj)
      let targetLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
      if (victimObj) {
        if (victimObj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
          victimObj.getGeometryInfo().getCenterPosition(victimObj.getPosition()!, projectileDestination)
        }
        if (this.m_infantryInaccuracyDist > 0 && victimObj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
          //If we are firing a weapon that is considered inaccurate against infantry, then add it to
          //the scatter radius!
          scatterRadius = fround(scatterRadius + this.m_infantryInaccuracyDist)
        }
        targetLayer = victimObj.getLayer()
      }

      //Randomize the scatter radius (sometimes it can be more accurate than others)
      scatterRadius = GameLogicRandomValueReal(0, scatterRadius)
      const scatterAngleRadian = GameLogicRandomValueReal(0, 2 * PI)

      const firingOffsetX = fround(scatterRadius * Cos(scatterAngleRadian))
      const firingOffsetY = fround(scatterRadius * Sin(scatterAngleRadian))

      projectileDestination.x = fround(projectileDestination.x + firingOffsetX)
      projectileDestination.y = fround(projectileDestination.y + firingOffsetY)

      //What's suddenly become crucially important is to FIRE at the ground at this location!!!
      //If we aim for the center point of our target and miss, the shot will go much farther than
      //we expect!
      // srj sez: we should actually fire at the layer the victim is on, if possible, in case it is on a bridge...
      projectileDestination.z = G.TheTerrainLogic!.getLayerHeight(projectileDestination.x, projectileDestination.y, targetLayer)
    }

    if (this.getProjectileTemplate() === null || isProjectileDetonation) {
      // see if we need to be called back at a later point to deal the damage.
      const vx = fround(victimPos.x - sourcePos.x)
      const vy = fround(victimPos.y - sourcePos.y)
      const vz = fround(victimPos.z - sourcePos.z)
      // don't round the result; we WANT a fractional-frame-delay in this case.
      const delayInFrames = WWMath.Div_Safe(Sqrt(sum3(vx, vx, vy, vy, vz, vz)), this.getWeaponSpeed())

      let damageID = this.getDamageDealtAtSelfPosition() ? ObjectID.INVALID_ID : victimID

      if (firingWeapon.isLaser()) {
        if (scatterRadius <= this.getPrimaryDamageRadius(bonus) || scatterRadius <= this.getSecondaryDamageRadius(bonus)) {
          //The laser is close enough to damage the object, so just hit it directly. Some victim objects
          //adjust the laser's position to prevent it from hitting the ground.
          if (victimObj) {
            projectileDestination.set(victimObj.getPosition()!)
          }
          firingWeapon.createLaser(sourceObj, victimObj, projectileDestination)
        } else {
          //We are missing our intended target, so now we want to aim at the ground at the projectile offset.
          damageID = ObjectID.INVALID_ID
          firingWeapon.createLaser(sourceObj, null, projectileDestination)
        }
        if (inflictDamage) {
          this.dealDamageInternal(sourceID, damageID, projectileDestination, bonus, isProjectileDetonation)
        }
        return G.TheGameLogic!.getFrame()
      }

      const damagePos = this.getDamageDealtAtSelfPosition() ? sourcePos : victimPos
      if (delayInFrames < 1) {
        // go ahead and do it now
        if (inflictDamage) {
          this.dealDamageInternal(sourceID, damageID, damagePos, bonus, isProjectileDetonation)
        }

        return G.TheGameLogic!.getFrame()
      } else {
        let when = 0
        if (G.TheWeaponStore && inflictDamage) {
          const delayInWholeFrames = REAL_TO_INT_CEIL(delayInFrames)
          when = (G.TheGameLogic!.getFrame() + delayInWholeFrames) >>> 0
          G.TheWeaponStore.setDelayedDamage(this, damagePos, when, sourceID, damageID, bonus)
        }

        return when
      }
    } else {
      // must be a projectile
      const owningPlayer = sourceObj.getControllingPlayer()! //Need to know so missiles don't collide with firer
      const projectile = G.TheThingFactory!.newObject(this.getProjectileTemplate(), owningPlayer.getDefaultTeam())!
      projectile.setProducer(sourceObj)

      //If the player has battle plans (America Strategy Center), then apply those bonuses
      //to this object if applicable. Internally it validates certain kinds of objects.
      //When projectiles are created, weapon bonuses such as damage may get applied.
      if (owningPlayer.getNumBattlePlansActive() > 0) {
        owningPlayer.applyBattlePlanBonusesForObject(projectile)
      }

      //Store the project ID in the object as the last projectile fired!
      if (projectileID) projectileID.value = projectile.getID()

      // Notify special power tracking
      let die = sourceObj.findSpecialPowerCompletionDie()
      if (die) {
        die.notifyScriptEngine()
        die = projectile.findSpecialPowerCompletionDie()
        if (die) {
          die.setCreator(ObjectID.INVALID_ID)
        }
      } else {
        die = projectile.findSpecialPowerCompletionDie()
        if (die) {
          die.setCreator(sourceObj.getID())
        }
      }

      firingWeapon.newProjectileFired(sourceObj, projectile, victimObj, victimPos) //The actual logic weapon needs to know this was created.

      let pui: ProjectileUpdateInterface | null = null
      for (const u of projectile.getBehaviorModules()) {
        if ((pui = u.getProjectileUpdateInterface()) !== null) break
      }
      if (pui) {
        const v = sourceObj.getVeterancyLevel()
        if (scatterRadius > 0) {
          //With a scatter radius, don't follow the victim (overriding the intent).
          pui.projectileLaunchAtObjectOrPosition(null, projectileDestination, sourceObj, wslot, specificBarrelToUse, this, this.m_projectileExhausts[v]!)
        } else {
          pui.projectileLaunchAtObjectOrPosition(victimObj, projectileDestination, sourceObj, wslot, specificBarrelToUse, this, this.m_projectileExhausts[v]!)
        }
      } else {
        // actually, this is ok, for things like Firestorm.... (srj)
        projectile.setPosition(projectileDestination)
      }

      //If we're launching a missile at a unit with valid countermeasures, then communicate it
      if (projectile.isKindOf(KindOfType.KINDOF_SMALL_MISSILE) && victimObj && victimObj.hasCountermeasures()) {
        const ai = victimObj.getAI()
        //Only allow jets not currently supersonic to launch countermeasures
        if (ai && ai.getCurLocomotorSetType() !== LocomotorSetType.LOCOMOTORSET_SUPERSONIC) {
          //This function will determine now whether or not the fired projectile will be diverted to
          //an available decoy flare.
          victimObj.reportMissileForCountermeasures(projectile)
        }
      }

      return 0
    }
  }

  /**
   * return the estimate damage that would be done to the given target, taking bonuses, armor, etc
   * into account. (this isn't guaranteed to be 100% accurate; it is intended to be used to
   * decide which weapon should be used when a unit has multiple weapons.) Note that it DOES NOT
   * take weapon range into account -- it ASSUMES that the victim is within range!
   */
  estimateWeaponTemplateDamage(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null, bonus: WeaponBonus): number {
    if (sourceObj === null || (victimObj === null && victimPos === null)) return 0

    const damageType = this.getDamageType()
    const deathType = this.getDeathType()

    // The original asks a victim that is not there for its kind first. The reference returns here.
    const damageAmount = this.getPrimaryDamage(bonus)
    if (victimObj === null) return damageAmount

    if (victimObj.isKindOf(KindOfType.KINDOF_SHRUBBERY)) {
      if (deathType === DeathType.DEATH_BURNED) {
        // this is just a nonzero value, to ensure we can target shrubbery with flame weapons, regardless...
        return 1
      } else {
        return 0
      }
    }

    // hmm.. must be shooting a firebase or such, if there is noone home to take the bullet, return 0!
    if (victimObj.isKindOf(KindOfType.KINDOF_STRUCTURE) && damageType === DamageType.DAMAGE_SNIPER) {
      if (victimObj.getContain()) {
        if (victimObj.getContain()!.getContainCount() === 0) return 0
      }
    }

    if (damageType === DamageType.DAMAGE_SURRENDER || this.m_allowAttackGarrisonedBldgs) {
      const contain = victimObj.getContain()
      if (contain && contain.getContainCount() > 0 && contain.isGarrisonable() && !contain.isImmuneToClearBuildingAttacks()) {
        // this is just a nonzero value, to ensure we can target garrisoned things with surrender weapons, regardless...
        return 1
      }
    }

    if (damageType === DamageType.DAMAGE_DISARM) {
      if (victimObj.isKindOf(KindOfType.KINDOF_MINE) || victimObj.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) || victimObj.isKindOf(KindOfType.KINDOF_DEMOTRAP)) {
        // this is just a nonzero value, to ensure we can target mines with disarm weapons, regardless...
        return 1
      }
      return 0
    }
    if (damageType === DamageType.DAMAGE_DEPLOY && !victimObj.isAirborneTarget()) {
      return 1
    }

    //@todo Kris need to examine the DAMAGE_HACK type for damage estimation purposes.
    //Likely this damage type will have threat implications that won't properly be dealt with until resolved.

    // The one object for all estimates: the bodies only read it.
    estimateInput.m_damageType = damageType
    estimateInput.m_deathType = deathType
    estimateInput.m_sourceID = sourceObj.getID()
    estimateInput.m_amount = damageAmount
    return victimObj.estimateDamage(estimateInput)
  }

  getAttackRange(bonus: WeaponBonus): number {
    let r = fround(fround(this.m_attackRange * bonus.getField(WeaponBonus_Field.RANGE)) - UNDERSIZE)
    if (r < 0) r = 0
    return r
  }
  getUnmodifiedAttackRange(): number { return this.m_attackRange }
  getMinimumAttackRange(): number {
    let r = fround(this.m_minimumAttackRange - UNDERSIZE)
    if (r < 0) r = 0
    return r
  }
  getDelayBetweenShots(bonus: WeaponBonus): number {
    // yes, divide, not multiply; the larger the rate-of-fire bonus, the shorter
    // we want the delay time to be.
    let delayToUse: number
    if (this.m_minDelayBetweenShots === this.m_maxDelayBetweenShots) delayToUse = this.m_minDelayBetweenShots // Random number thing doesn't like this case
    else delayToUse = GameLogicRandomValue(this.m_minDelayBetweenShots, this.m_maxDelayBetweenShots)

    const bonusROF = bonus.getField(WeaponBonus_Field.RATE_OF_FIRE)

    return REAL_TO_INT_FLOOR(fround(fround(delayToUse) / bonusROF))
  }
  getClipReloadTime(bonus: WeaponBonus): number {
    // yes, divide, not multiply; the larger the rate-of-fire bonus, the shorter
    // we want the reload time to be.
    return REAL_TO_INT_FLOOR(fround(fround(this.m_clipReloadTime) / bonus.getField(WeaponBonus_Field.RATE_OF_FIRE)))
  }
  getPrimaryDamage(bonus: WeaponBonus): number { return fround(this.m_primaryDamage * bonus.getField(WeaponBonus_Field.DAMAGE)) }
  getPrimaryDamageRadius(bonus: WeaponBonus): number { return fround(this.m_primaryDamageRadius * bonus.getField(WeaponBonus_Field.RADIUS)) }
  getSecondaryDamage(bonus: WeaponBonus): number { return fround(this.m_secondaryDamage * bonus.getField(WeaponBonus_Field.DAMAGE)) }
  getSecondaryDamageRadius(bonus: WeaponBonus): number { return fround(this.m_secondaryDamageRadius * bonus.getField(WeaponBonus_Field.RADIUS)) }
  getPreAttackDelay(bonus: WeaponBonus): number { return REAL_TO_INT(fround(fround(this.m_preAttackDelay) * bonus.getField(WeaponBonus_Field.PRE_ATTACK))) }
  isContactWeapon(): boolean { return fround(this.m_attackRange - UNDERSIZE) < PATHFIND_CELL_SIZE_F }

  getShockWaveAmount(): number { return this.m_shockWaveAmount }
  getShockWaveRadius(): number { return this.m_shockWaveRadius }
  getShockWaveTaperOff(): number { return this.m_shockWaveTaperOff }

  getRequestAssistRange(): number { return this.m_requestAssistRange }
  getName(): string { return this.m_name }
  getProjectileStreamName(): string { return this.m_projectileStreamName }
  getLaserName(): string { return this.m_laserName }
  getLaserBoneName(): string { return this.m_laserBoneName }
  getNameKey(): NameKeyType { return this.m_nameKey }
  getWeaponSpeed(): number { return this.m_weaponSpeed }
  getMinWeaponSpeed(): number { return this.m_minWeaponSpeed }
  isScaleWeaponSpeed(): boolean { return this.m_isScaleWeaponSpeed }
  getWeaponRecoilAmount(): number { return this.m_weaponRecoil }
  getMinTargetPitch(): number { return this.m_minTargetPitch }
  getMaxTargetPitch(): number { return this.m_maxTargetPitch }
  getRadiusDamageAngle(): number { return this.m_radiusDamageAngle }
  getDamageType(): DamageType { return this.m_damageType }
  getDamageStatusType(): ObjectStatusTypes { return this.m_damageStatusType }
  getDeathType(): DeathType { return this.m_deathType }
  getContinueAttackRange(): number { return this.m_continueAttackRange }
  getInfantryInaccuracyDist(): number { return this.m_infantryInaccuracyDist }
  getAimDelta(): number { return this.m_aimDelta }
  getScatterRadius(): number { return this.m_scatterRadius }
  getScatterTargetScalar(): number { return this.m_scatterTargetScalar }
  getProjectileTemplate(): ThingTemplate | null { return this.m_projectileTmpl }
  getDamageDealtAtSelfPosition(): boolean { return this.m_damageDealtAtSelfPosition }
  getAffectsMask(): number { return this.m_affectsMask }
  getProjectileCollideMask(): number { return this.m_collideMask }
  getReloadType(): WeaponReloadType { return this.m_reloadType }
  getPrefireType(): WeaponPrefireType { return this.m_prefireType }
  getAutoReloadsClip(): boolean { return this.m_reloadType === WeaponReloadType.AUTO_RELOAD }
  getClipSize(): number { return this.m_clipSize }
  getContinuousFireOneShotsNeeded(): number { return this.m_continuousFireOneShotsNeeded }
  getContinuousFireTwoShotsNeeded(): number { return this.m_continuousFireTwoShotsNeeded }
  getContinuousFireCoastFrames(): number { return this.m_continuousFireCoastFrames }
  getAutoReloadWhenIdleFrames(): number { return this.m_autoReloadWhenIdleFrames }
  getSuspendFXDelay(): number { return this.m_suspendFXDelay }

  getFireFX(v: VeterancyLevel): FXList | null { return this.m_fireFXs[v]! }
  getProjectileDetonateFX(v: VeterancyLevel): FXList | null { return this.m_projectileDetonateFXs[v]! }
  getFireOCL(v: VeterancyLevel): ObjectCreationList | null { return this.m_fireOCLs[v]! }
  getProjectileDetonationOCL(v: VeterancyLevel): ObjectCreationList | null { return this.m_projectileDetonationOCLs[v]! }
  getProjectileExhaust(v: VeterancyLevel): ParticleSystemTemplate | null { return this.m_projectileExhausts[v]! }

  getFireSound(): AudioEventRTS { return this.m_fireSound }
  getFireSoundLoopTime(): number { return this.m_fireSoundLoopTime }
  getScatterTargetsVector(): Coord2D[] { return this.m_scatterTargets }
  getExtraBonus(): WeaponBonusSet | null { return this.m_extraBonus }
  getShotsPerBarrel(): number { return this.m_shotsPerBarrel }
  getAntiMask(): number { return this.m_antiMask }
  isLeechRangeWeapon(): boolean { return this.m_leechRangeWeapon }
  isCapableOfFollowingWaypoint(): boolean { return this.m_capableOfFollowingWaypoint }
  isShowsAmmoPips(): boolean { return this.m_isShowsAmmoPips }
  isPlayFXWhenStealthed(): boolean { return this.m_playFXWhenStealthed }
  getDieOnDetonate(): boolean { return this.m_dieOnDetonate }

  shouldProjectileCollideWith(projectileLauncher: Object | null, projectile: Object | null, thingWeCollidedWith: Object | null, intendedVictimID: ObjectID): boolean {
    if (!projectile || !thingWeCollidedWith) return false

    // if it's our intended victim, we want to collide with it, regardless of any other considerations.
    if (intendedVictimID === thingWeCollidedWith.getID()) return true

    if (projectileLauncher !== null) {
      // Don't hit your own launcher, ever.
      if (projectileLauncher === thingWeCollidedWith) return false

      // If our launcher is inside something, and that something is 'thingWeCollidedWith' we won't collide
      const launcherContainedBy = projectileLauncher.getContainedBy()
      if (launcherContainedBy === thingWeCollidedWith) return false
    }

    // never bother burning already-burned things. (srj)
    if (this.getDamageType() === DamageType.DAMAGE_FLAME || this.getDamageType() === DamageType.DAMAGE_PARTICLE_BEAM) {
      if (thingWeCollidedWith.testStatus(ObjectStatusTypes.OBJECT_STATUS_BURNED)) {
        return false
      }
    }

    // horrible special case for airplanes sitting on airfields: the projectile might
    // "collide" with the airfield's (invisible) collision geometry when a resting plane
    // is targeted. we don't want this. special case it:
    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) {
      //
      // ok, so if we are an airfield, and our intended victim has a reserved space
      // with us, it "belongs" to us and collisions intended for it should not detonate
      // as a result of colliding with us.
      //
      // notes:
      //	-- we have already established that "thingWeCollidedWith" is not the intended victim (above)
      //	-- this does NOT verify that the plane is actually parked at the airfield; it might be elsewhere
      //			(but if it is, it's highly unlikely that this sort of collision could occur)
      //
      for (const i of thingWeCollidedWith.getBehaviorModules()) {
        const pp = i.getParkingPlaceBehaviorInterface()
        if (pp !== null && pp.hasReservedSpace(intendedVictimID)) return false
      }
    }

    // if something has a Sneaky Target offset, it is momentarily immune to being hit...
    // normally this shouldn't happen, but occasionally can by accident. so avoid it. (srj)
    const ai = thingWeCollidedWith.getAI()
    if (ai !== null && ai.getSneakyTargetingOffset(null)) {
      return false
    }

    let requiredMask = 0

    const r = projectile.getRelationship(thingWeCollidedWith)
    if (r === Relationship.ALLIES) requiredMask = WeaponCollideMaskType.WEAPON_COLLIDE_ALLIES
    else if (r === Relationship.ENEMIES) requiredMask = WeaponCollideMaskType.WEAPON_COLLIDE_ENEMIES

    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      if (thingWeCollidedWith.getControllingPlayer() === projectile.getControllingPlayer()) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_CONTROLLED_STRUCTURES
      else requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_STRUCTURES
    }
    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_SHRUBBERY)) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_SHRUBBERY
    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_PROJECTILE)) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_PROJECTILE
    if (thingWeCollidedWith.getTemplate()!.getFenceWidth() > 0) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_WALLS
    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_SMALL_MISSILE)) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_SMALL_MISSILES //All missiles are also projectiles!
    if (thingWeCollidedWith.isKindOf(KindOfType.KINDOF_BALLISTIC_MISSILE)) requiredMask |= WeaponCollideMaskType.WEAPON_COLLIDE_BALLISTIC_MISSILES //All missiles are also projectiles!

    // if any in requiredMask are present in collidemask, do the collision. (srj)
    if ((this.getProjectileCollideMask() & requiredMask) !== 0) return true

    return false
  }

  postProcessLoad(): void {
    if (!G.TheThingFactory) return

    if (this.m_projectileName === '') {
      this.m_projectileTmpl = null
    } else {
      this.m_projectileTmpl = G.TheThingFactory.findTemplate(this.m_projectileName)
    }

    for (let i = VeterancyLevel.LEVEL_FIRST; i <= VeterancyLevel.LEVEL_LAST; ++i) {
      // And the OCL if there is one
      if (this.m_fireOCLNames[i] === '') {
        this.m_fireOCLs[i] = null
      } else {
        this.m_fireOCLs[i] = G.TheObjectCreationListStore!.findObjectCreationList(this.m_fireOCLNames[i]!)
      }
      this.m_fireOCLNames[i] = ''

      // And the other OCL if there is one
      if (this.m_projectileDetonationOCLNames[i] === '') {
        this.m_projectileDetonationOCLs[i] = null
      } else {
        this.m_projectileDetonationOCLs[i] = G.TheObjectCreationListStore!.findObjectCreationList(this.m_projectileDetonationOCLNames[i]!)
      }
      this.m_projectileDetonationOCLNames[i] = ''
    }
  }

  /** actually deal out the damage. */
  dealDamageInternal(sourceID: ObjectID, victimID: ObjectID, pos: Coord3D | null, bonus: WeaponBonus, isProjectileDetonation: boolean): void {
    // must have a source
    if (sourceID === 0) return

    // must have some sort of destination
    if (victimID === 0 && pos === null) return

    const source = G.TheGameLogic!.findObjectByID(sourceID) // might be null...

    //
    /** @todo We need to rewrite the historic stuff ... if you fire 5 missiles, and the 5th,
    // one creates a firestorm ... and then half a second later another volley of 5 missiles
    // come in, the second wave of 5 missiles would all do a historic weapon, making 5 more
    // firestorms (CBD) */
    //

    this.trimOldHistoricDamage()

    if (this.m_historicBonusCount > 0 && this.m_historicBonusWeapon !== this) {
      const radSqr = fround(this.m_historicBonusRadius * this.m_historicBonusRadius)
      let count = 0
      const frameNow = G.TheGameLogic!.getFrame()
      const oldestThatWillCount = (frameNow - this.m_historicBonusTime) >>> 0 // Anything before this frame is "more than two seconds ago" eg
      for (const it of this.m_historicDamage) {
        if (it.frame >= oldestThatWillCount && is2DDistSquaredLessThan(pos!, it.location, radSqr)) {
          // This one is close enough in time and distance, so count it. This is tracked by template since it applies
          // across units, so don't try to clear historicDamage on success in here.
          ++count
        }
      }

      // minus 1 since we include ourselves implicitly
      if (count >= this.m_historicBonusCount - 1) {
        G.TheWeaponStore!.createAndFireTempWeapon(this.m_historicBonusWeapon, source, pos)

        /** @todo E3 hack! Clear the list for now to make sure we don't have multiple firestorms
         * remove this when the branches merge back into one.  What is causing the
         * multiple firestorms, who is to say ... this is a plug, not a fix! */
        this.m_historicDamage.length = 0
      } else {
        // add AFTER checking for historic stuff
        this.m_historicDamage.push(new HistoricWeaponDamageInfo(frameNow, pos!))
      }
    }

    // if there's a specific victim, use it's pos (overriding the value passed in)
    const primaryVictim = victimID ? G.TheGameLogic!.findObjectByID(victimID) : null // might be null...
    if (primaryVictim) {
      pos = primaryVictim.getPosition()
    }

    const damageType = this.getDamageType()
    const deathType = this.getDeathType()
    const damageStatusType = this.getDamageStatusType()
    if (this.getProjectileTemplate() === null || isProjectileDetonation) {
      let iter: SimpleObjectIterator | null
      let curVictim: Object | null
      const curVictimDistSqr = ref(0)

      const primaryRadius = this.getPrimaryDamageRadius(bonus)
      const secondaryRadius = this.getSecondaryDamageRadius(bonus)
      const primaryDamage = this.getPrimaryDamage(bonus)
      const secondaryDamage = this.getSecondaryDamage(bonus)
      const affects = this.getAffectsMask()

      const primaryRadiusSqr = sqr(primaryRadius)
      const radius = Math.max(primaryRadius, secondaryRadius)
      if (radius > 0) {
        iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, radius, DAMAGE_RANGE_CALC_TYPE)!
        curVictim = iter.firstWithNumeric(curVictimDistSqr)
      } else {
        // check against victimID rather than primaryVictim, since we may have targeted a legitimate victim
        // that got killed before the damage was dealt... (srj)
        iter = null
        curVictim = primaryVictim
        curVictimDistSqr.value = 0

        if (affects & WeaponAffectsMaskType.WEAPON_KILLS_SELF) {
          const damageInfo = new DamageInfo()
          damageInfo.in.m_damageType = damageType
          damageInfo.in.m_deathType = deathType
          damageInfo.in.m_sourceID = sourceID
          damageInfo.in.m_sourcePlayerMask = 0
          damageInfo.in.m_damageStatusType = damageStatusType
          damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
          source!.attemptDamage(damageInfo)
          return
        }
      }

      for (; curVictim !== null; curVictim = iter ? iter.nextWithNumeric(curVictimDistSqr) : null) {
        let killSelf = false
        if (source !== null) {
          // anytime something is designated as the "primary victim" (ie, the direct target
          // of the weapon), we ignore all the "affects" flags.
          if (curVictim !== primaryVictim) {
            if (affects & WeaponAffectsMaskType.WEAPON_KILLS_SELF && source === curVictim) {
              killSelf = true
            } else {
              // should object ever be allowed to damage themselves? methinks not...
              // exception: a few weapons allow this (eg, for suicide bombers).
              if ((affects & WeaponAffectsMaskType.WEAPON_AFFECTS_SELF) === 0) {
                // Remember that source is a missile for some units, and they don't want to injure them'selves' either
                if (source === curVictim || source.getProducerID() === curVictim.getID()) {
                  continue
                }
              }

              if (affects & WeaponAffectsMaskType.WEAPON_DOESNT_AFFECT_SIMILAR) {
                //This means we probably are affecting allies, but don't want to kill nearby members that are the same type as us.
                //A good example are a group of terrorists blowing themselves up. We don't want to cause a domino effect that kills
                //all of them.
                if (source.getTemplate()!.isEquivalentTo(curVictim.getTemplate()) && source.getRelationship(curVictim) === Relationship.ALLIES) {
                  continue
                }
              }

              if ((affects & WeaponAffectsMaskType.WEAPON_DOESNT_AFFECT_AIRBORNE) !== 0 && curVictim.isSignificantlyAboveTerrain()) {
                continue
              }

              /*
                The idea here is: if its our ally(/enemies), AND it's not the direct target, AND the weapon doesn't
                do radius-damage to allies(/enemies)... skip it.
              */
              const r = curVictim.getRelationship(source)
              let requiredMask: number
              if (r === Relationship.ALLIES) requiredMask = WeaponAffectsMaskType.WEAPON_AFFECTS_ALLIES
              else if (r === Relationship.ENEMIES) requiredMask = WeaponAffectsMaskType.WEAPON_AFFECTS_ENEMIES
              /* r == NEUTRAL */ else requiredMask = WeaponAffectsMaskType.WEAPON_AFFECTS_NEUTRALS

              if (!(affects & requiredMask)) {
                //Skip if we aren't affected by this weapon.
                continue
              }
            }
          }
        }

        const damageInfo = new DamageInfo()
        damageInfo.in.m_damageType = damageType
        damageInfo.in.m_deathType = deathType
        damageInfo.in.m_sourceID = sourceID
        damageInfo.in.m_sourcePlayerMask = 0
        damageInfo.in.m_damageStatusType = damageStatusType

        damageDirection.zero()
        if (source) {
          damageDirection.set(curVictim.getPosition()!)
          damageDirection.sub(source.getPosition()!)
        }

        const allowedAngle = this.getRadiusDamageAngle()
        if (allowedAngle < PI) {
          if (source === null) continue // We are directional damage, but can't figure out our direction.  Just bail.

          // People can only be hit in a cone oriented as the firer is oriented
          source.getTransformMatrix()!.Get_X_Vector(sourceVector)
          damageVector.Set(damageDirection.x, damageDirection.y, damageDirection.z)
          sourceVector.Normalize()
          damageVector.Normalize()

          // These are now normalized, so the dot productis actually the Cos of the angle they form
          // A smaller Cos would mean a more obtuse angle
          if (Vector3.Dot_Product(sourceVector, damageVector) < Cos(allowedAngle)) continue // Too far to the side, can't hurt them.
        }

        // Grab the vector between the source object causing the damage and the victim in order that we can
        // simulate a shockwave pushing objects around
        damageInfo.in.m_shockWaveAmount = this.m_shockWaveAmount
        if (damageInfo.in.m_shockWaveAmount > 0) {
          // Calculate the vector of the shockwave
          shockWaveVector.set(damageDirection)

          // Guard against zero vector. Make vector stright up if that is the case
          if (Math.abs(shockWaveVector.x) < WWMATH_EPSILON && Math.abs(shockWaveVector.y) < WWMATH_EPSILON && Math.abs(shockWaveVector.z) < WWMATH_EPSILON) {
            shockWaveVector.z = 1
          }

          // Populate the damge information with the shockwave information
          damageInfo.in.m_shockWaveVector.set(shockWaveVector)
          damageInfo.in.m_shockWaveRadius = this.m_shockWaveRadius
          damageInfo.in.m_shockWaveTaperOff = this.m_shockWaveTaperOff
        }

        if (source && source.getControllingPlayer()) {
          damageInfo.in.m_sourcePlayerMask = source.getControllingPlayer()!.getPlayerMask()
        }
        // note, don't bother with damage multipliers here...
        // that's handled internally by the attemptDamage() method.
        damageInfo.in.m_amount = curVictimDistSqr.value <= primaryRadiusSqr ? primaryDamage : secondaryDamage

        if (killSelf) {
          //Deal enough damage to kill yourself. I thought about getting the current health and applying
          //enough unresistable damage to die... however it's possible that we have different types of
          //deaths based on damage type and/or the possibility to resist certain damage types and
          //surviving -- so instead, I'm blindly inflicting a very high value of the intended damage type.
          damageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
        }

        // if the damage-dealer is a projectile, designate the damage as done by its launcher, not the projectile.
        // this is much more useful for the AI...
        if (source && source.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
          for (const u of source.getBehaviorModules()) {
            const pui = u.getProjectileUpdateInterface()
            if (pui !== null) {
              damageInfo.in.m_sourceID = pui.projectileGetLauncherID()
              break
            }
          }
        }

        curVictim.attemptDamage(damageInfo)
      }

      iter?.destroy()
    }
  }

  /** `expirationDate` wraps around while the game is younger than m_historicDamageLimit: then every entry counts as old. */
  trimOldHistoricDamage(): void {
    const expirationDate = (G.TheGameLogic!.getFrame() - G.TheWritableGlobalData!.m_historicDamageLimit) >>> 0
    while (this.m_historicDamage.length > 0) {
      const h = this.m_historicDamage[0]!
      if (h.frame <= expirationDate) {
        this.m_historicDamage.shift()
        continue
      } else {
        // since they are in strict chronological order,
        // stop as soon as we get to a nonexpired one
        break
      }
    }
  }

  static parseWeaponBonusSet(ini: INI, self: WeaponTemplate, _store: unknown, _userData?: unknown): void {
    if (!self.m_extraBonus) self.m_extraBonus = new WeaponBonusSet()

    self.m_extraBonus.parseWeaponBonusSet(ini)
  }

  static parseScatterTarget(ini: INI, self: WeaponTemplate, _store: unknown, _userData?: unknown): void {
    // Accept multiple listings of Coord2D's.
    const target = new Coord2D()
    INI.parseCoord2D(ini, null, ref(target), null)

    self.m_scatterTargets.push(target)
  }

  static parseShotDelay(ini: INI, self: WeaponTemplate, _store: unknown, _userData?: unknown): void {
    // This smart parser allows both a single number for traditional delay, and a labeled pair of numbers for a delay range
    const MIN_LABEL = 'Min'
    const MAX_LABEL = 'Max'

    // Where the line ends too early the original reads through null. The reference takes getNextToken, which throws.
    let token = ini.getNextToken(ini.getSepsColon())

    if (stricmp(token, MIN_LABEL) === 0) {
      // Two entry min/max
      self.m_minDelayBetweenShots = INI.scanInt(ini.getNextToken(ini.getSepsColon()))
      token = ini.getNextToken(ini.getSepsColon())
      if (stricmp(token, MAX_LABEL) !== 0) {
        // Messed up double entry
        self.m_maxDelayBetweenShots = self.m_minDelayBetweenShots
      } else self.m_maxDelayBetweenShots = INI.scanInt(ini.getNextToken(ini.getSepsColon()))
    } else {
      // single entry, as in no label so the first token is just a number
      self.m_minDelayBetweenShots = INI.scanInt(token)
      self.m_maxDelayBetweenShots = self.m_minDelayBetweenShots
    }

    // No matter what we have now, we want to convert it to frames from msec.
    // ShotDelay used to use parseDurationUnsignedInt, and we are expanding on that.
    self.m_minDelayBetweenShots = REAL_TO_INT(Math.ceil(ConvertDurationFromMsecsToFrames(fround(self.m_minDelayBetweenShots))))
    self.m_maxDelayBetweenShots = REAL_TO_INT(Math.ceil(ConvertDurationFromMsecsToFrames(fround(self.m_maxDelayBetweenShots))))
  }

  /** the parse table for INI definition */
  static readonly TheWeaponTemplateFieldParseTable: readonly FieldParse<WeaponTemplate>[] = [
    ['PrimaryDamage', INI.parseReal, null, 'm_primaryDamage'],
    ['PrimaryDamageRadius', INI.parseReal, null, 'm_primaryDamageRadius'],
    ['SecondaryDamage', INI.parseReal, null, 'm_secondaryDamage'],
    ['SecondaryDamageRadius', INI.parseReal, null, 'm_secondaryDamageRadius'],
    ['ShockWaveAmount', INI.parseReal, null, 'm_shockWaveAmount'],
    ['ShockWaveRadius', INI.parseReal, null, 'm_shockWaveRadius'],
    ['ShockWaveTaperOff', INI.parseReal, null, 'm_shockWaveTaperOff'],
    ['AttackRange', INI.parseReal, null, 'm_attackRange'],
    ['MinimumAttackRange', INI.parseReal, null, 'm_minimumAttackRange'],
    ['RequestAssistRange', INI.parseReal, null, 'm_requestAssistRange'],
    ['AcceptableAimDelta', INI.parseAngleReal, null, 'm_aimDelta'],
    ['ScatterRadius', INI.parseReal, null, 'm_scatterRadius'],
    ['ScatterTargetScalar', INI.parseReal, null, 'm_scatterTargetScalar'],
    ['ScatterRadiusVsInfantry', INI.parseReal, null, 'm_infantryInaccuracyDist'],
    ['DamageType', DamageTypeFlags.parseSingleBitFromINI, null, 'm_damageType'],
    ['DamageStatusType', ObjectStatusMaskType.parseSingleBitFromINI, null, 'm_damageStatusType'],
    ['DeathType', INI.parseIndexList, TheDeathNames, 'm_deathType'],
    ['WeaponSpeed', INI.parseVelocityReal, null, 'm_weaponSpeed'],
    ['MinWeaponSpeed', INI.parseVelocityReal, null, 'm_minWeaponSpeed'],
    ['ScaleWeaponSpeed', INI.parseBool, null, 'm_isScaleWeaponSpeed'],
    ['WeaponRecoil', INI.parseAngleReal, null, 'm_weaponRecoil'],
    ['MinTargetPitch', INI.parseAngleReal, null, 'm_minTargetPitch'],
    ['MaxTargetPitch', INI.parseAngleReal, null, 'm_maxTargetPitch'],
    ['RadiusDamageAngle', INI.parseAngleReal, null, 'm_radiusDamageAngle'],
    ['ProjectileObject', INI.parseAsciiString, null, 'm_projectileName'],
    ['FireSound', INI.parseAudioEventRTS, null, 'm_fireSound'],
    ['FireSoundLoopTime', INI.parseDurationUnsignedInt, null, 'm_fireSoundLoopTime'],
    ['FireFX', parseAllVetLevelsFXList, null, 'm_fireFXs'],
    ['ProjectileDetonationFX', parseAllVetLevelsFXList, null, 'm_projectileDetonateFXs'],
    ['FireOCL', parseAllVetLevelsAsciiString, null, 'm_fireOCLNames'],
    ['ProjectileDetonationOCL', parseAllVetLevelsAsciiString, null, 'm_projectileDetonationOCLNames'],
    ['ProjectileExhaust', parseAllVetLevelsPSys, null, 'm_projectileExhausts'],
    ['VeterancyFireFX', parsePerVetLevelFXList, null, 'm_fireFXs'],
    ['VeterancyProjectileDetonationFX', parsePerVetLevelFXList, null, 'm_projectileDetonateFXs'],
    ['VeterancyFireOCL', parsePerVetLevelAsciiString, null, 'm_fireOCLNames'],
    ['VeterancyProjectileDetonationOCL', parsePerVetLevelAsciiString, null, 'm_projectileDetonationOCLNames'],
    ['VeterancyProjectileExhaust', parsePerVetLevelPSys, null, 'm_projectileExhausts'],
    ['ClipSize', INI.parseInt, null, 'm_clipSize'],
    ['ContinuousFireOne', INI.parseInt, null, 'm_continuousFireOneShotsNeeded'],
    ['ContinuousFireTwo', INI.parseInt, null, 'm_continuousFireTwoShotsNeeded'],
    ['ContinuousFireCoast', INI.parseDurationUnsignedInt, null, 'm_continuousFireCoastFrames'],
    ['AutoReloadWhenIdle', INI.parseDurationUnsignedInt, null, 'm_autoReloadWhenIdleFrames'],
    ['ClipReloadTime', INI.parseDurationUnsignedInt, null, 'm_clipReloadTime'],
    ['DelayBetweenShots', WeaponTemplate.parseShotDelay, null, 0],
    ['ShotsPerBarrel', INI.parseInt, null, 'm_shotsPerBarrel'],
    ['DamageDealtAtSelfPosition', INI.parseBool, null, 'm_damageDealtAtSelfPosition'],
    ['RadiusDamageAffects', INI.parseBitString32, TheWeaponAffectsMaskNames, 'm_affectsMask'],
    ['ProjectileCollidesWith', INI.parseBitString32, TheWeaponCollideMaskNames, 'm_collideMask'],
    ['AntiAirborneVehicle', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE, 'm_antiMask'],
    ['AntiGround', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_GROUND, 'm_antiMask'],
    ['AntiProjectile', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_PROJECTILE, 'm_antiMask'],
    ['AntiSmallMissile', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_SMALL_MISSILE, 'm_antiMask'],
    ['AntiMine', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_MINE, 'm_antiMask'],
    ['AntiParachute', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_PARACHUTE, 'm_antiMask'],
    ['AntiAirborneInfantry', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_INFANTRY, 'm_antiMask'],
    ['AntiBallisticMissile', INI.parseBitInInt32, WeaponAntiMaskType.WEAPON_ANTI_BALLISTIC_MISSILE, 'm_antiMask'],
    ['AutoReloadsClip', INI.parseIndexList, TheWeaponReloadNames, 'm_reloadType'],
    ['ProjectileStreamName', INI.parseAsciiString, null, 'm_projectileStreamName'],
    ['LaserName', INI.parseAsciiString, null, 'm_laserName'],
    ['LaserBoneName', INI.parseAsciiString, null, 'm_laserBoneName'],
    ['WeaponBonus', WeaponTemplate.parseWeaponBonusSet, null, 0],
    ['HistoricBonusTime', INI.parseDurationUnsignedInt, null, 'm_historicBonusTime'],
    ['HistoricBonusRadius', INI.parseReal, null, 'm_historicBonusRadius'],
    ['HistoricBonusCount', INI.parseInt, null, 'm_historicBonusCount'],
    ['HistoricBonusWeapon', INI.parseWeaponTemplate, null, 'm_historicBonusWeapon'],
    ['LeechRangeWeapon', INI.parseBool, null, 'm_leechRangeWeapon'],
    ['ScatterTarget', WeaponTemplate.parseScatterTarget, null, 0],
    ['CapableOfFollowingWaypoints', INI.parseBool, null, 'm_capableOfFollowingWaypoint'],
    ['ShowsAmmoPips', INI.parseBool, null, 'm_isShowsAmmoPips'],
    ['AllowAttackGarrisonedBldgs', INI.parseBool, null, 'm_allowAttackGarrisonedBldgs'],
    ['PlayFXWhenStealthed', INI.parseBool, null, 'm_playFXWhenStealthed'],
    ['PreAttackDelay', INI.parseDurationUnsignedInt, null, 'm_preAttackDelay'],
    ['PreAttackType', INI.parseIndexList, TheWeaponPrefireNames, 'm_prefireType'],
    ['ContinueAttackRange', INI.parseReal, null, 'm_continueAttackRange'],
    ['SuspendFXDelay', INI.parseDurationUnsignedInt, null, 'm_suspendFXDelay'],
    ['MissileCallsOnDie', INI.parseBool, null, 'm_dieOnDetonate'],
    [null, null, null, 0],
  ]
}

class AssistanceRequestData {
  m_requestingObject: Object | null = null
  m_victimObject: Object | null = null
  m_requestDistanceSquared = 0
}

const key_assistUpdate = new StaticNameKey('AssistedTargetingUpdate')
const key_ProjectileStreamUpdate = new StaticNameKey('ProjectileStreamUpdate')
const key_LaserUpdate = new StaticNameKey('LaserUpdate')

function makeAssistanceRequest(requestOf: Object, requestData: AssistanceRequestData): void {
  // Don't ask ourselves (can't believe I forgot this one)
  if (requestOf === requestData.m_requestingObject) return

  // Only request of our kind of people
  if (!requestOf.getTemplate()!.isEquivalentTo(requestData.m_requestingObject!.getTemplate())) return

  // Who are close enough
  const distSq = G.ThePartitionManager!.getDistanceSquared(requestOf, requestData.m_requestingObject, DistanceCalculationType.FROM_CENTER_2D)
  if (distSq > requestData.m_requestDistanceSquared) return

  // and respond to requests
  const assistModule = requestOf.findUpdateModule(key_assistUpdate.key()) as AssistedTargetingUpdate | null
  if (assistModule === null) return

  // and say yes
  if (!assistModule.isFreeToAssist()) return

  assistModule.assistAttack(requestData.m_requestingObject, requestData.m_victimObject)
}

const extent = new Region3D()
function clipToTerrainExtent(approachTargetPos: Coord3D): void {
  G.TheTerrainLogic!.getExtent(extent)
  if (approachTargetPos.x < fround(extent.lo.x + PATHFIND_CELL_SIZE_F)) {
    approachTargetPos.x = fround(extent.lo.x + PATHFIND_CELL_SIZE_F)
  }
  if (approachTargetPos.y < fround(extent.lo.y + PATHFIND_CELL_SIZE_F)) {
    approachTargetPos.y = fround(extent.lo.y + PATHFIND_CELL_SIZE_F)
  }
  if (approachTargetPos.x > fround(extent.hi.x - PATHFIND_CELL_SIZE_F)) {
    approachTargetPos.x = fround(extent.hi.x - PATHFIND_CELL_SIZE_F)
  }
  if (approachTargetPos.y > fround(extent.hi.y - PATHFIND_CELL_SIZE_F)) {
    approachTargetPos.y = fround(extent.hi.y - PATHFIND_CELL_SIZE_F)
  }
}

const approachDir = new Coord3D()
const bridgeInfo = new TBridgeAttackInfo()
const losOrigin = new Coord3D()
const losVictimPos = new Coord3D()
const minPitch = ref(0)
const maxPitch = ref(0)
const turretAngle = ref(0)
const turretPitch = ref(0)
const attachTransform = new Matrix3D(true)
const turnAdjustment = new Matrix3D(true)
const pitchAdjustment = new Matrix3D(true)
const attachCopy = new Matrix3D(true)
const turretRotPos = new Coord3D()
const turretPitchPos = new Coord3D()

export class Weapon extends Snapshot {
  m_template: WeaponTemplate
  m_wslot: WeaponSlotType
  m_status: WeaponStatus
  /** UnsignedInt, like the frames below */
  m_ammoInClip: number
  m_whenWeCanFireAgain: number
  m_whenPreAttackFinished: number
  m_whenLastReloadStarted: number
  m_lastFireFrame: number
  m_suspendFXFrame: number
  m_projectileStreamID: ObjectID
  m_maxShotCount: number
  m_curBarrel: number
  m_numShotsForCurBarrel: number
  m_scatterTargetsUnused: number[] = []
  m_pitchLimited: boolean
  m_leechWeaponRangeActive: boolean

  /** The copy constructor is `clone`. */
  constructor(tmpl: WeaponTemplate | null, wslot: WeaponSlotType) {
    super()
    // Weapons start empty; you must reload before use.
    // (however, there is no delay for reloading the first time.)
    this.m_template = tmpl!
    this.m_wslot = wslot
    this.m_status = WeaponStatus.OUT_OF_AMMO
    this.m_ammoInClip = 0
    this.m_whenWeCanFireAgain = 0
    this.m_whenPreAttackFinished = 0
    this.m_whenLastReloadStarted = 0
    this.m_projectileStreamID = ObjectID.INVALID_ID
    this.m_leechWeaponRangeActive = false
    this.m_pitchLimited = this.m_template.getMinTargetPitch() > -PI || this.m_template.getMaxTargetPitch() < PI
    this.m_maxShotCount = NO_MAX_SHOTS_LIMIT
    this.m_curBarrel = 0
    this.m_numShotsForCurBarrel = this.m_template.getShotsPerBarrel()
    this.m_lastFireFrame = 0
    this.m_suspendFXFrame = (G.TheGameLogic!.getFrame() + this.m_template.getSuspendFXDelay()) >>> 0
  }

  clone(): Weapon {
    // Weapons lose all ammo when copied.
    const that = new Weapon(this.m_template, this.m_wslot)
    that.m_suspendFXFrame = this.getSuspendFXFrame()
    return that
  }

  set(that: Weapon): this {
    if (this !== that) {
      // Weapons lose all ammo when copied.
      this.m_template = that.m_template
      this.m_wslot = that.m_wslot
      this.m_status = WeaponStatus.OUT_OF_AMMO
      this.m_ammoInClip = 0
      this.m_whenPreAttackFinished = 0
      this.m_whenLastReloadStarted = 0
      this.m_whenWeCanFireAgain = 0
      this.m_leechWeaponRangeActive = false
      this.m_pitchLimited = this.m_template.getMinTargetPitch() > -PI || this.m_template.getMaxTargetPitch() < PI
      this.m_maxShotCount = NO_MAX_SHOTS_LIMIT
      this.m_curBarrel = 0
      this.m_lastFireFrame = 0
      this.m_suspendFXFrame = that.getSuspendFXFrame()
      this.m_numShotsForCurBarrel = this.m_template.getShotsPerBarrel()
      this.m_projectileStreamID = ObjectID.INVALID_ID
    }
    return this
  }

  override crc(xfer: Xfer): void {
    xfer.xferAsciiString(ref(this.m_template.getName()))

    // slot
    xfer.xferUser_Ref(refTo(this, 'm_wslot'), XferType.Enum)

    // ammo
    xfer.xferUnsignedInt(refTo(this, 'm_ammoInClip'))

    // when can fire again
    xfer.xferUnsignedInt(refTo(this, 'm_whenWeCanFireAgain'))

    // when pre attack finished
    xfer.xferUnsignedInt(refTo(this, 'm_whenPreAttackFinished'))

    // when last reload started
    xfer.xferUnsignedInt(refTo(this, 'm_whenLastReloadStarted'))

    // last fire frame
    xfer.xferUnsignedInt(refTo(this, 'm_lastFireFrame'))

    // projectile stream object
    xfer.xferObjectID(refTo(this, 'm_projectileStreamID'))

    // laser object (defunct)
    xfer.xferObjectID(ref<number>(ObjectID.INVALID_ID))

    // max shot count
    xfer.xferInt(refTo(this, 'm_maxShotCount'))

    // current barrel
    xfer.xferInt(refTo(this, 'm_curBarrel'))

    // num shots for current barrel
    xfer.xferInt(refTo(this, 'm_numShotsForCurBarrel'))

    // scatter targets unused
    xfer.xferUnsignedShort(ref(this.m_scatterTargetsUnused.length & 0xffff))

    for (const it of this.m_scatterTargetsUnused) xfer.xferInt(ref(it))

    // pitch limited
    xfer.xferBool(refTo(this, 'm_pitchLimited'))

    // leech weapon range active
    xfer.xferBool(refTo(this, 'm_leechWeaponRangeActive'))
  }

  /**
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) {
      const tmplName = ref(this.m_template.getName())
      xfer.xferAsciiString(tmplName)
      if (xfer.getXferMode() === XferMode.XFER_LOAD) {
        const tmpl = G.TheWeaponStore!.findWeaponTemplate(tmplName.value)
        if (tmpl === null) throw new Error('INI_INVALID_DATA')
        this.m_template = tmpl
      }
    }

    // slot
    xfer.xferUser_Ref(refTo(this, 'm_wslot'), XferType.Enum)

    // status
    xfer.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)

    // ammo
    xfer.xferUnsignedInt(refTo(this, 'm_ammoInClip'))

    // when can fire again
    xfer.xferUnsignedInt(refTo(this, 'm_whenWeCanFireAgain'))

    // wehn pre attack finished
    xfer.xferUnsignedInt(refTo(this, 'm_whenPreAttackFinished'))

    // when last reload started
    xfer.xferUnsignedInt(refTo(this, 'm_whenLastReloadStarted'))

    // last fire frame
    xfer.xferUnsignedInt(refTo(this, 'm_lastFireFrame'))

    // suspendFXFrame, this affects client only
    if (version.value >= 3) xfer.xferUnsignedInt(refTo(this, 'm_suspendFXFrame'))
    else this.m_suspendFXFrame = 0

    // projectile stream object
    xfer.xferObjectID(refTo(this, 'm_projectileStreamID'))

    // laser object
    xfer.xferObjectID(ref<number>(ObjectID.INVALID_ID))

    // max shot count
    xfer.xferInt(refTo(this, 'm_maxShotCount'))

    // current barrel
    xfer.xferInt(refTo(this, 'm_curBarrel'))

    // num shots for current barrel
    xfer.xferInt(refTo(this, 'm_numShotsForCurBarrel'))

    // scatter targets unused
    const scatterCount = ref(this.m_scatterTargetsUnused.length & 0xffff)
    xfer.xferUnsignedShort(scatterCount)
    const intData = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of this.m_scatterTargetsUnused) {
        intData.value = it
        xfer.xferInt(intData)
      }
    } else {
      // sanity, the scatter targets must be empty
      this.m_scatterTargetsUnused.length = 0

      for (let i = 0; i < scatterCount.value; ++i) {
        xfer.xferInt(intData)
        this.m_scatterTargetsUnused.push(intData.value)
      }
    }

    // pitch limited
    xfer.xferBool(refTo(this, 'm_pitchLimited'))

    // leech weapon range active
    xfer.xferBool(refTo(this, 'm_leechWeaponRangeActive'))
  }

  override loadPostProcess(): void {
    if (this.m_projectileStreamID !== ObjectID.INVALID_ID) {
      const projectileStream = G.TheGameLogic!.findObjectByID(this.m_projectileStreamID)
      if (projectileStream === null) {
        this.m_projectileStreamID = ObjectID.INVALID_ID
      }
    }
  }

  /** return true if we auto-reloaded our clip after firing. */
  fireWeapon(source: Object | null, target: Object | null, projectileID: Ref<ObjectID> | null = null): boolean {
    return this.privateFireWeapon(source, target, null, false, false, 0, projectileID, true)
  }

  /** return true if we auto-reloaded our clip after firing. */
  fireWeapon_Object_Coord3D_ObjectID(source: Object | null, pos: Coord3D | null, projectileID: Ref<ObjectID> | null = null): boolean {
    return this.privateFireWeapon(source, null, pos, false, false, 0, projectileID, true)
  }

  fireProjectileDetonationWeapon(source: Object | null, target: Object | null, extraBonusFlags: number, inflictDamage = true): void {
    this.privateFireWeapon(source, target, null, true, false, extraBonusFlags, null, inflictDamage)
  }

  fireProjectileDetonationWeapon_Object_Coord3D_WeaponBonusConditionFlags_Bool(source: Object | null, pos: Coord3D | null, extraBonusFlags: number, inflictDamage = true): void {
    this.privateFireWeapon(source, null, pos, true, false, extraBonusFlags, null, inflictDamage)
  }

  preFireWeapon(source: Object | null, victim: Object | null): void {
    const delay = this.getPreAttackDelay(source, victim)
    if (delay > 0) {
      this.setStatus(WeaponStatus.PRE_ATTACK)
      this.setPreAttackFinishedFrame((G.TheGameLogic!.getFrame() + delay) >>> 0)
      if (this.m_template.isLeechRangeWeapon()) {
        this.setLeechRangeActive(true)
      }
    }
  }

  //Currently, this function was added to allow a script to force fire a weapon,
  //and immediately gain control of the weapon that was fired to give it special orders...
  forceFireWeapon(source: Object | null, pos: Coord3D | null): Object | null {
    //Fire the weapon at the position. Internally, it'll store the weapon projectile ID if so created.
    const projectileID = ref<ObjectID>(ObjectID.INVALID_ID)
    const ignoreRange = true
    this.privateFireWeapon(source, null, pos, false, ignoreRange, 0, projectileID, true)
    return G.TheGameLogic!.findObjectByID(projectileID.value)
  }

  estimateWeaponDamage(source: Object | null, target: Object | null): number {
    return this.estimateWeaponDamage_Object_Object_Coord3D(source, target, null)
  }

  estimateWeaponDamage_Object_Coord3D(source: Object | null, pos: Coord3D | null): number {
    return this.estimateWeaponDamage_Object_Object_Coord3D(source, null, pos)
  }

  /** Our Object's weapon bonus changed, so we need to update to reflect that instead of waiting */
  onWeaponBonusChange(source: Object | null): void {
    // We are concerned with our reload times being off if our ROF just changed.

    this.computeBonus(source, 0, bonusScratch) // The middle arg is for projectiles to inherit damage bonus from launcher

    let newDelay = 0
    let needUpdate = false

    if (this.getStatus() === WeaponStatus.RELOADING_CLIP) {
      newDelay = this.m_template.getClipReloadTime(bonusScratch)
      needUpdate = true
    } else if (this.getStatus() === WeaponStatus.BETWEEN_FIRING_SHOTS) {
      newDelay = this.m_template.getDelayBetweenShots(bonusScratch)
      needUpdate = true
    }

    if (needUpdate) {
      this.m_whenLastReloadStarted = G.TheGameLogic!.getFrame()
      this.m_whenWeCanFireAgain = (this.m_whenLastReloadStarted + newDelay) >>> 0

      if (source!.isReloadTimeShared()) {
        for (let wt = 0; wt < WeaponSlotType.WEAPONSLOT_COUNT; wt++) {
          const weapon = source!.getWeaponInWeaponSlot(wt as WeaponSlotType)
          if (weapon) {
            weapon.setPossibleNextShotFrame(this.m_whenWeCanFireAgain)
            weapon.setStatus(WeaponStatus.RELOADING_CLIP)
          }
        }
      }
    }
  }

  /** return true if the target is within attack range, false otherwise. */
  isWithinAttackRange(source: Object | null, target: Object | null): boolean {
    let distSqr: number
    const attackRangeSqr = sqr(this.getAttackRange(source))

    if (!target!.isKindOf(KindOfType.KINDOF_BRIDGE)) {
      distSqr = G.ThePartitionManager!.getDistanceSquared(source, target, ATTACK_RANGE_CALC_TYPE)
    } else {
      // Special case - bridges have two attackable points at either end.
      G.TheTerrainLogic!.getBridgeAttackPoints(target, bridgeInfo)
      distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, bridgeInfo.attackPoint1, ATTACK_RANGE_CALC_TYPE)
      if (distSqr > attackRangeSqr) {
        // Try the other one.
        distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, bridgeInfo.attackPoint2, ATTACK_RANGE_CALC_TYPE)
      }
    }

    const minAttackRangeSqr = sqr(this.m_template.getMinimumAttackRange())
    if (distSqr < minAttackRangeSqr) {
      // too close. can't attack.
      return false
    }

    if (distSqr <= attackRangeSqr) {
      // Note - only compare contact weapons with structures.  If you do the collision check
      // against vehicles, the attacker may get close enough to the vehicle to get crushed
      // before it fires its weapon.  jba.
      if (this.isContactWeapon() && target!.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        //We're close enough to fire off ranged weapons -- but in the case of contact weapons
        //we want to do a more detailed check to see if we're actually colliding with the target.
        const iter = G.ThePartitionManager!.iteratePotentialCollisions(source!.getPosition(), source!.getGeometryInfo(), 0)!
        let collides = false
        for (let them = iter.first(); them; them = iter.next()) {
          if (target === them) {
            collides = true
            break
          }
        }
        iter.destroy()
        return collides
      }
      return true
    }
    return false
  }

  isWithinAttackRange_Object_Coord3D(source: Object | null, pos: Coord3D | null): boolean {
    const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, pos, ATTACK_RANGE_CALC_TYPE)
    const attackRangeSqr = sqr(this.getAttackRange(source))
    const minAttackRangeSqr = sqr(this.m_template.getMinimumAttackRange())
    if (distSqr < minAttackRangeSqr) {
      return false
    }
    return distSqr <= attackRangeSqr
  }

  isTooClose(source: Object | null, target: Object | null): boolean {
    const minAttackRange = this.m_template.getMinimumAttackRange()
    if (minAttackRange === 0) return false

    const distSqr = G.ThePartitionManager!.getDistanceSquared(source, target, ATTACK_RANGE_CALC_TYPE)
    if (distSqr < sqr(minAttackRange)) {
      return true
    }
    return false
  }

  isTooClose_Object_Coord3D(source: Object | null, pos: Coord3D | null): boolean {
    const minAttackRange = this.m_template.getMinimumAttackRange()
    if (minAttackRange === 0) return false

    const distSqr = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(source, pos, ATTACK_RANGE_CALC_TYPE)
    if (distSqr < sqr(minAttackRange)) {
      return true
    }
    return false
  }

  isGoalPosWithinAttackRange(source: Object | null, goalPos: Coord3D | null, target: Object | null, targetPos: Coord3D | null): boolean {
    let distSqr: number
    // Note - undersize by 1/4 of a pathfind cell, so that the goal is not teetering on the edge
    // of firing range.  jba.
    // Note 2 - even with RATIONALIZE_ATTACK_RANGE, we still need to subtract 1/4 of a pathfind cell,
    // otherwise if it teters on the edge, attacks can fail.  jba.
    const attackRangeSqr = sqr(fround(this.getAttackRange(source) - UNDERSIZE))

    const partition = G.ThePartitionManager!
    if (target !== null) {
      if (target.isKindOf(KindOfType.KINDOF_BRIDGE)) {
        // Special case - bridges have two attackable points at either end.
        G.TheTerrainLogic!.getBridgeAttackPoints(target, bridgeInfo)
        distSqr = partition.getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(source, goalPos, bridgeInfo.attackPoint1, ATTACK_RANGE_CALC_TYPE)
        if (distSqr > attackRangeSqr) {
          // Try the other one.
          distSqr = partition.getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(source, goalPos, bridgeInfo.attackPoint2, ATTACK_RANGE_CALC_TYPE)
        }
      } else {
        distSqr = partition.getGoalDistanceSquared(source, goalPos, target, ATTACK_RANGE_CALC_TYPE)
      }
    } else {
      distSqr = partition.getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(source, goalPos, targetPos, ATTACK_RANGE_CALC_TYPE)
    }

    // Note - oversize by 1/4 of a pathfind cell, so that the goal is not teetering on the edge
    // of firing range.  jba.
    // Note 2 - even with RATIONALIZE_ATTACK_RANGE, we still need to add 1/4 of a pathfind cell,
    // otherwise if it teters on the edge, attacks can fail.  jba.
    const minAttackRangeSqr = sqr(fround(this.m_template.getMinimumAttackRange() + UNDERSIZE))
    if (distSqr < minAttackRangeSqr) {
      return false
    }
    return distSqr <= attackRangeSqr
  }

  //Used only by garrison contains that move objects around before doing the range check.
  //If target object is specified, we'll use his position, but if it's NULL we will use the
  //target position passed in.
  //NOTE: This is not a user friendly function -- use with caution if at all! -- Kris
  isSourceObjectWithGoalPositionWithinAttackRange(source: Object | null, goalPos: Coord3D | null, target: Object | null, targetPos: Coord3D | null): boolean {
    let distSqr: number
    if (target) distSqr = G.ThePartitionManager!.getGoalDistanceSquared(source, goalPos, target, ATTACK_RANGE_CALC_TYPE)
    else if (targetPos)
      distSqr = G.ThePartitionManager!.getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(source, goalPos, targetPos, ATTACK_RANGE_CALC_TYPE)
    else return false

    const attackRangeSqr = sqr(this.getAttackRange(source))
    const minAttackRangeSqr = sqr(this.m_template.getMinimumAttackRange())
    if (distSqr < minAttackRangeSqr) {
      return false
    }
    return distSqr <= attackRangeSqr
  }

  /**
   * Compute a target position from which 'source' can target 'target'. Note that this doesn't
   * guarantee that source can actually move to the location, it just guarantees that the
   * target position is plausibly within attack range. returns TRUE if the source's current pos
   * is already close enough (in which case that current pos is stuffed into the return arg).
   */
  computeApproachTarget(source: Object | null, target: Object | null, pos: Coord3D | null, angleOffset: number, approachTargetPos: Coord3D): boolean {
    // compute unit direction vector from us to our victim
    let targetPos: Coord3D
    const dir = approachDir
    if (target) {
      targetPos = target.getPosition()!
      G.ThePartitionManager!.getVectorTo(target, source, ATTACK_RANGE_CALC_TYPE, dir)
    } else if (pos) {
      targetPos = pos
      G.ThePartitionManager!.getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(source, pos, ATTACK_RANGE_CALC_TYPE, dir)
      // Flip the vector to get from source to pos.
      dir.x = -dir.x
      dir.y = -dir.y
      dir.z = -dir.z
    } else {
      approachTargetPos.zero()
      return false
    }

    const dist = dir.length()
    const minAttackRange = this.m_template.getMinimumAttackRange()
    if (minAttackRange > PATHFIND_CELL_SIZE_F && dist < minAttackRange) {
      // We aret too close, so move away from the target.
      // Recompute dir, cause if the bounding spheres touch, it will be 0.
      const srcPos = source!.getPosition()!
      dir.x = fround(srcPos.x - targetPos.x)
      dir.y = fround(srcPos.y - targetPos.y)
      dir.z = 0
      dir.normalize()

      // if we're airborne and too close, just head for the opposite side.
      if (source!.isAboveTerrain()) {
        // Don't do a 180 degree turn.
        const angle = WWMath.Atan2(-dir.y, -dir.x)
        let relAngle = fround(source!.getOrientation() - angle)
        if (relAngle > 2 * PI) relAngle = fround(relAngle - 2 * PI)
        if (relAngle < -2 * PI) relAngle = fround(relAngle + 2 * PI)
        if (Math.abs(relAngle) < PI / 2) {
          dir.x = -dir.x
          dir.y = -dir.y
          dir.z = -dir.z
        }
      }

      if (angleOffset !== 0) {
        const angle = WWMath.Atan2(dir.y, dir.x)
        dir.x = Cos(fround(angle + angleOffset))
        dir.y = Sin(fround(angle + angleOffset))
      }

      // select a spot along the line between us, halfway between the min & max range.
      let attackRange = fround(fround(this.getAttackRange(source) + minAttackRange) / 2)
      if (target) attackRange = fround(attackRange + target.getGeometryInfo().getBoundingCircleRadius())
      attackRange = fround(attackRange + source!.getGeometryInfo().getBoundingCircleRadius())
      approachTargetPos.x = fround(fround(attackRange * dir.x) + targetPos.x)
      approachTargetPos.y = fround(fround(attackRange * dir.y) + targetPos.y)
      approachTargetPos.z = fround(fround(attackRange * dir.z) + targetPos.z)
      ///@todo - make sure we can get to the approach position.
      clipToTerrainExtent(approachTargetPos)
      return false
    }

    const FUDGE = fround(0.001)
    if (dist < FUDGE) {
      // we're close enough!
      approachTargetPos.set(source!.getPosition()!)
      return true
    } else {
      if (this.isContactWeapon()) {
        // Weapon is basically a contact weapon, like a car bomb.  The approach target logic
        // has been modified to let it approach the object, so just return the target position.	jba.
        approachTargetPos.set(targetPos)
        return false
      }

      dir.x = fround(dir.x / dist)
      dir.y = fround(dir.y / dist)
      dir.z = fround(dir.z / dist)

      if (angleOffset !== 0) {
        const angle = WWMath.Atan2(dir.y, dir.x)
        dir.x = Cos(fround(angle + angleOffset))
        dir.y = Sin(fround(angle + angleOffset))
      }

      // select a spot along the line between us, in range of our weapon
      const ATTACK_RANGE_APPROACH_FUDGE = fround(0.9)
      const attackRange = fround(this.getAttackRange(source) * ATTACK_RANGE_APPROACH_FUDGE)
      approachTargetPos.x = fround(fround(attackRange * dir.x) + targetPos.x)
      approachTargetPos.y = fround(fround(attackRange * dir.y) + targetPos.y)
      approachTargetPos.z = fround(fround(attackRange * dir.z) + targetPos.z)

      if (source!.getAI() && source!.getAI()!.isAircraftThatAdjustsDestination()) {
        // Adjust the target so that we are not stacked atop another aircraft.
        G.TheAI!.pathfinder()!.adjustTargetDestination(source, target, pos, this, approachTargetPos)
      }

      return false
    }
  }

  /*
    note that "load" makes the ammo instantly available, while "reload" keeps the weapon in the RELOADING
    state until the clip-reload-time is up. Normally you should use "load" only for newly-created
    units, who presumably come into existence with fully loaded weapons.
  */
  loadAmmoNow(sourceObj: Object | null): void {
    this.computeBonus(sourceObj, 0, bonusScratch)
    this.reloadWithBonus(sourceObj, bonusScratch, true)
  }
  reloadAmmo(sourceObj: Object | null): void {
    this.computeBonus(sourceObj, 0, bonusScratch)
    this.reloadWithBonus(sourceObj, bonusScratch, false)
  }

  getStatus(): WeaponStatus {
    const now = G.TheGameLogic!.getFrame()
    if (now < this.m_whenPreAttackFinished) {
      return WeaponStatus.PRE_ATTACK
    }
    if (now >= this.m_whenWeCanFireAgain) {
      if (this.m_ammoInClip > 0) this.m_status = WeaponStatus.READY_TO_FIRE
      else this.m_status = WeaponStatus.OUT_OF_AMMO
    }
    return this.m_status
  }

  /** Some AI needs to know when the soonest I can possibly next shoot.  Bonuses have been figured into this number already. */
  getPossibleNextShotFrame(): number { return this.m_whenWeCanFireAgain }
  getPreAttackFinishedFrame(): number { return this.m_whenPreAttackFinished }
  getLastReloadStartedFrame(): number { return this.m_whenLastReloadStarted }

  getPercentReadyToFire(): number {
    switch (this.getStatus()) {
      case WeaponStatus.OUT_OF_AMMO:
      case WeaponStatus.PRE_ATTACK:
        return 0

      case WeaponStatus.READY_TO_FIRE:
        return 1

      case WeaponStatus.BETWEEN_FIRING_SHOTS:
      case WeaponStatus.RELOADING_CLIP: {
        const now = G.TheGameLogic!.getFrame()
        const nextShot = this.getPossibleNextShotFrame()
        if (now >= nextShot) return 1

        const totalTime = (nextShot - this.m_whenLastReloadStarted) >>> 0
        if (totalTime === 0) {
          return 1
        }

        const timeLeft = (nextShot - now) >>> 0
        const timeSoFar = (totalTime - timeLeft) >>> 0
        if (timeSoFar >= totalTime) {
          return 1
        } else {
          return fround(fround(timeSoFar) / fround(totalTime))
        }
      }
    }
    return 0
  }

  // do not ever use this unless you are weaponset.cpp
  setPossibleNextShotFrame(frameNum: number): void { this.m_whenWeCanFireAgain = frameNum }
  setPreAttackFinishedFrame(frameNum: number): void { this.m_whenPreAttackFinished = frameNum }
  setLastReloadStartedFrame(frameNum: number): void { this.m_whenLastReloadStarted = frameNum }

  //Kris: Patch 1.01 - November 10, 2003
  //This function was added to transfer key weapon stats for Jarmen Kell to and from the bike for
  //the sniper attack, so he can share the stats.
  transferNextShotStatsFrom(weapon: Weapon): void {
    this.m_whenWeCanFireAgain = weapon.getPossibleNextShotFrame()
    this.m_whenLastReloadStarted = weapon.getLastReloadStartedFrame()
    this.m_status = weapon.getStatus()
  }

  // we must pass the source object for these (and for ANY FUTURE ADDITIONS)
  // so that we can take the source's weapon bonuses, if any, into account.
  // Also note: you should RARELY need to call getAttackRange. If what you want is to
  // determine if you are within attack range, please call isWithinAttackRange instead.
  getAttackRange(source: Object | null): number {
    this.computeBonus(source, 0, bonusScratch)
    return this.m_template.getAttackRange(bonusScratch)
  }

  /** Returns the max distance between the centerpoints of source & victim	for victim to be in range. */
  getAttackDistance(source: Object | null, victimObj: Object | null, victimPos: Coord3D | null): number {
    let range = this.getAttackRange(source)

    if (victimObj !== null) {
      range = fround(range + source!.getGeometryInfo().getBoundingCircleRadius())
      range = fround(range + victimObj.getGeometryInfo().getBoundingCircleRadius())
    }

    return range
  }

  /** I just made this projectile and may need to keep track of it */
  newProjectileFired(sourceObj: Object | null, projectile: Object | null, victimObj: Object | null, victimPos: Coord3D | null): void {
    // If I have a stream, I need to tell it about this new guy
    if (this.m_template.getProjectileStreamName() === '') return // nope, no streak logic to do

    let projectileStream = G.TheGameLogic!.findObjectByID(this.m_projectileStreamID)
    if (projectileStream === null) {
      this.m_projectileStreamID = ObjectID.INVALID_ID // reset, since it might have been "valid" but deleted out from under us
      const pst = G.TheThingFactory!.findTemplate(this.m_template.getProjectileStreamName())
      projectileStream = G.TheThingFactory!.newObject(pst, sourceObj!.getControllingPlayer()!.getDefaultTeam())
      if (projectileStream === null) return
      this.m_projectileStreamID = projectileStream.getID()
    }

    //Check for projectile stream update
    const update = projectileStream.findUpdateModule(key_ProjectileStreamUpdate.key()) as ProjectileStreamUpdate | null
    if (update) {
      update.setPosition(sourceObj!.getPosition())
      update.addProjectile(sourceObj!.getID(), projectile!.getID(), victimObj ? victimObj.getID() : ObjectID.INVALID_ID, victimPos)
      return
    }
  }

  isLaser(): boolean { return this.m_template.getLaserName() !== '' }

  createLaser(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null): void {
    const pst = G.TheThingFactory!.findTemplate(this.m_template.getLaserName())
    if (!pst) return
    const laser = G.TheThingFactory!.newObject(pst, sourceObj!.getControllingPlayer()!.getDefaultTeam())
    if (laser === null) return

    // Give it a good basis in reality to ensure it can draw when on screen.
    laser.setPosition(sourceObj!.getPosition())

    //Check for laser update
    const draw = laser.getDrawable()
    if (draw) {
      const update = draw.findClientUpdateModule(key_LaserUpdate.key()) as LaserUpdate | null
      if (update) {
        const pos = victimPos!.clone()
        if (victimObj && !victimObj.isKindOf(KindOfType.KINDOF_PROJECTILE) && !victimObj.isAirborneTarget()) {
          //Targets are positioned on the ground, so raise the beam up so we're not shooting their feet.
          //Projectiles are a different story, target their exact position.
          pos.z = fround(pos.z + 10)
        }
        update.initLaser(sourceObj, victimObj, sourceObj!.getPosition(), pos, this.m_template.getLaserBoneName())
      }
    }
  }

  getTemplate(): WeaponTemplate { return this.m_template }
  getWeaponSlot(): WeaponSlotType { return this.m_wslot }
  getName(): string { return this.m_template.getName() }
  /** frame a shot was last fired on */
  getLastShotFrame(): number { return this.m_lastFireFrame }
  // If we are "reloading", then m_ammoInClip is a lie.  It will say full.
  getRemainingAmmo(): number { return this.getStatus() === WeaponStatus.RELOADING_CLIP ? 0 : this.m_ammoInClip }
  getReloadType(): WeaponReloadType { return this.m_template.getReloadType() }
  getAutoReloadsClip(): boolean { return this.m_template.getAutoReloadsClip() }
  getAimDelta(): number { return this.m_template.getAimDelta() }
  getScatterRadius(): number { return this.m_template.getScatterRadius() }
  getScatterTargetScalar(): number { return this.m_template.getScatterTargetScalar() }
  getAntiMask(): number { return this.m_template.getAntiMask() }
  isCapableOfFollowingWaypoint(): boolean { return this.m_template.isCapableOfFollowingWaypoint() }
  getContinuousFireOneShotsNeeded(): number { return this.m_template.getContinuousFireOneShotsNeeded() }
  getContinuousFireTwoShotsNeeded(): number { return this.m_template.getContinuousFireTwoShotsNeeded() }
  getContinuousFireCoastFrames(): number { return this.m_template.getContinuousFireCoastFrames() }
  getAutoReloadWhenIdleFrames(): number { return this.m_template.getAutoReloadWhenIdleFrames() }
  getFireSound(): AudioEventRTS { return this.m_template.getFireSound() }
  getFireSoundLoopTime(): number { return this.m_template.getFireSoundLoopTime() }
  getDamageType(): DamageType { return this.m_template.getDamageType() }
  getDeathType(): DeathType { return this.m_template.getDeathType() }
  getContinueAttackRange(): number { return this.m_template.getContinueAttackRange() }
  isShowsAmmoPips(): boolean { return this.m_template.isShowsAmmoPips() }
  getClipSize(): number { return this.m_template.getClipSize() }
  // Contact weapons (like car bombs) need to basically collide with their target.
  isContactWeapon(): boolean { return this.m_template.isContactWeapon() }

  getClipReloadTime(source: Object | null): number {
    this.computeBonus(source, 0, bonusScratch)
    return this.m_template.getClipReloadTime(bonusScratch)
  }

  getPrimaryDamageRadius(source: Object | null): number {
    this.computeBonus(source, 0, bonusScratch)
    return this.m_template.getPrimaryDamageRadius(bonusScratch)
  }

  getPreAttackDelay(source: Object | null, victim: Object | null): number {
    // Look for a reason to return zero and have no delay.
    const type = this.m_template.getPrefireType()
    if (type === WeaponPrefireType.PREFIRE_PER_CLIP) {
      if (this.m_template.getClipSize() > 0 && this.m_ammoInClip < this.m_template.getClipSize()) return 0 // I only delay once a clip, and this is not the first shot
    } else if (type === WeaponPrefireType.PREFIRE_PER_ATTACK) {
      if (source!.getNumConsecutiveShotsFiredAtTarget(victim) > 0) return 0 // I only delay once an attack, and I have already shot this guy
    }
    //else it is per shot, so it always applies

    this.computeBonus(source, 0, bonusScratch)
    return this.m_template.getPreAttackDelay(bonusScratch)
  }

  isDamageWeapon(): boolean {
    //These damage types are special attacks that don't do damage directly, even
    //if they can indirectly. These are here to prevent the UI from allowing the
    //user to mouseover a target and think it can attack it using these types.
    switch (this.m_template.getDamageType()) {
      case DamageType.DAMAGE_DEPLOY:
        //Kris @todo
        //Evaluate a better way to handle this weapon type... doesn't fit being a damage weapon.
        //May want to check if cargo can attack!
        return true

      case DamageType.DAMAGE_DISARM:
        return true // hmm, can only "damage" mines, but still...

      case DamageType.DAMAGE_HACK:
        return false
    }

    //Use no bonus
    const whoCares = bonusScratch
    whoCares.clear()
    if (this.m_template.getPrimaryDamage(whoCares) > 0 || this.m_template.getSecondaryDamage(whoCares) > 0) {
      return true
    }

    return false
  }

  isPitchLimited(): boolean { return this.m_pitchLimited }

  isWithinTargetPitch(source: Object | null, victim: Object | null): boolean {
    if (this.isContactWeapon() || !this.isPitchLimited()) return true

    const src = source!.getPosition()!
    const dst = victim!.getPosition()!

    const ACCCEPTABLE_DZ = 10
    if (Math.abs(fround(dst.z - src.z)) < ACCCEPTABLE_DZ) return true // always good enough if dz is small, regardless of pitch

    source!.getGeometryInfo().calcPitches(src, victim!.getGeometryInfo(), dst, minPitch, maxPitch)

    // if there's any intersection between the the two pitch ranges, we're good to go.
    if (
      (minPitch.value >= this.m_template.getMinTargetPitch() && minPitch.value <= this.m_template.getMaxTargetPitch()) ||
      (maxPitch.value >= this.m_template.getMinTargetPitch() && maxPitch.value <= this.m_template.getMaxTargetPitch()) ||
      (minPitch.value <= this.m_template.getMinTargetPitch() && maxPitch.value >= this.m_template.getMaxTargetPitch())
    )
      return true

    return false
  }

  //Leech range functionality simply means this weapon has unlimited range temporarily. How it works is if the
  //weapon template has the LeechRangeWeapon set, it means that once the unit has closed to standard weapon range
  //it fires the weapon, and will be able to hit the target even if it moves out of range! The unit will simply
  //stand there. This functionality is used by hack attacks.
  setLeechRangeActive(active: boolean): void { this.m_leechWeaponRangeActive = active }
  hasLeechRange(): boolean { return this.m_leechWeaponRangeActive }

  setMaxShotCount(maxShots: number): void { this.m_maxShotCount = maxShots }
  getMaxShotCount(): number { return this.m_maxShotCount }

  isClearFiringLineOfSightTerrain(source: Object | null, victim: Object | null): boolean {
    losOrigin.set(source!.getPosition()!)
    this.getFiringLineOfSightOrigin(source, losOrigin)
    victim!.getGeometryInfo().getCenterPosition(victim!.getPosition()!, losVictimPos)
    return G.ThePartitionManager!.isClearLineOfSightTerrain(null, losOrigin, null, losVictimPos)
  }

  isClearFiringLineOfSightTerrain_Object_Coord3D(source: Object | null, victimPos: Coord3D): boolean {
    losOrigin.set(source!.getPosition()!)
    this.getFiringLineOfSightOrigin(source, losOrigin)
    return G.ThePartitionManager!.isClearLineOfSightTerrain(null, losOrigin, null, victimPos)
  }

  /** Determine whether if source was at goalPos whether it would have clear line of sight. */
  isClearGoalFiringLineOfSightTerrain(source: Object | null, goalPos: Coord3D, victim: Object | null): boolean {
    losOrigin.set(goalPos)
    this.getFiringLineOfSightOrigin(source, losOrigin)
    victim!.getGeometryInfo().getCenterPosition(victim!.getPosition()!, losVictimPos)
    return G.ThePartitionManager!.isClearLineOfSightTerrain(null, losOrigin, null, losVictimPos)
  }

  /** Determine whether if source was at goalPos whether it would have clear line of sight. */
  isClearGoalFiringLineOfSightTerrain_Object_Coord3D_Coord3D(source: Object | null, goalPos: Coord3D, victimPos: Coord3D): boolean {
    losOrigin.set(goalPos)
    this.getFiringLineOfSightOrigin(source, losOrigin)
    return G.ThePartitionManager!.isClearLineOfSightTerrain(null, losOrigin, null, victimPos)
  }

  static calcProjectileLaunchPosition(launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, worldTransform: Matrix3D, worldPos: Coord3D): void {
    if (launcher!.getContainedBy()) {
      // If we are in an enclosing container, our launch position is our actual position.  Yes, I am putting
      // a minor case and an oft used function, but the major case is huge and full of math.
      if (launcher!.getContainedBy()!.getContain()!.isEnclosingContainerFor(launcher)) {
        worldTransform.set(launcher!.getTransformMatrix()!)
        worldPos.x = worldTransform.Get_X_Translation()
        worldPos.y = worldTransform.Get_Y_Translation()
        worldPos.z = worldTransform.Get_Z_Translation()
        return
      }
    }

    turretAngle.value = 0
    turretPitch.value = 0
    const ai = launcher!.getAIUpdateInterface()
    const tur = ai ? ai.getWhichTurretForWeaponSlot(wslot, turretAngle, turretPitch) : WhichTurretType.TURRET_INVALID

    attachTransform.Make_Identity()
    turretRotPos.zero()
    turretPitchPos.zero()
    const draw = launcher!.getDrawable()
    if (!draw || !draw.getProjectileLaunchOffset(wslot, specificBarrelToUse, attachTransform, tur, turretRotPos, turretPitchPos)) {
      attachTransform.Make_Identity()
      turretRotPos.zero()
      turretPitchPos.zero()
    }
    if (tur !== WhichTurretType.TURRET_INVALID) {
      // The attach transform is the pristine front and center position of the fire point
      // We can't read from the client, so we need to reproduce the actual point that
      // takes turn and pitch into account.
      turnAdjustment.Make_Identity()
      pitchAdjustment.Make_Identity()

      // To rotate about a point, move that point to 0,0, rotate, then move it back.
      // Pre rotate will keep the first twist from screwing the angle of the second pitch
      pitchAdjustment.Translate(turretPitchPos.x, turretPitchPos.y, turretPitchPos.z)
      pitchAdjustment.In_Place_Pre_Rotate_Y(-turretPitch.value)
      pitchAdjustment.Translate(-turretPitchPos.x, -turretPitchPos.y, -turretPitchPos.z)

      turnAdjustment.Translate(turretRotPos.x, turretRotPos.y, turretRotPos.z)
      turnAdjustment.In_Place_Pre_Rotate_Z(turretAngle.value)
      turnAdjustment.Translate(-turretRotPos.x, -turretRotPos.y, -turretRotPos.z)

      attachCopy.set(attachTransform)
      attachTransform.mul(turnAdjustment, pitchAdjustment)
      attachTransform.postMul(attachCopy)
    }

    launcher!.convertBonePosToWorldPos(null, attachTransform, null, worldTransform)

    worldPos.x = worldTransform.Get_X_Translation()
    worldPos.y = worldTransform.Get_Y_Translation()
    worldPos.z = worldTransform.Get_Z_Translation()
  }

  static positionProjectileForLaunch(projectile: Object | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number): void {
    // if our launch vehicle is gone, destroy ourselves
    if (launcher === null) {
      G.TheGameLogic!.destroyObject(projectile)
      return
    }

    const worldTransform = new Matrix3D(true)
    const worldPos = new Coord3D()

    Weapon.calcProjectileLaunchPosition(launcher, wslot, specificBarrelToUse, worldTransform, worldPos)

    projectile!.getDrawable()!.setDrawableHidden(false)
    projectile!.setTransformMatrix(worldTransform)
    projectile!.setPosition(worldPos)
    projectile!.getExperienceTracker()!.setExperienceSink(launcher.getID())

    const launcherPhys = launcher.getPhysics()
    const missilePhys = projectile!.getPhysics()
    if (launcherPhys && missilePhys) {
      launcherPhys.transferVelocityTo(missilePhys)
      missilePhys.setIgnoreCollisionsWith(launcher)
    }
  }

  /**
   * special purpose call for jets in airfields: directly set the ammoinclip to a certain
   * percentage full (note that percent=1.0 is full, NOT percent=100.0!). this will end up
   * with status as READY_TO_FIRE or OUT_OF_AMMO, but never RELOADING_CLIP!
   */
  setClipPercentFull(percent: number, allowReduction: boolean): void {
    if (this.m_template.getClipSize() === 0) return

    const ammo = REAL_TO_INT_FLOOR(fround(fround(this.m_template.getClipSize()) * percent)) >>> 0
    if (ammo > this.m_ammoInClip || (allowReduction && ammo < this.m_ammoInClip)) {
      this.m_ammoInClip = ammo
      // A fault of the original: the two are the wrong way round. getStatus puts it right.
      this.m_status = this.m_ammoInClip ? WeaponStatus.OUT_OF_AMMO : WeaponStatus.READY_TO_FIRE
      this.m_whenLastReloadStarted = G.TheGameLogic!.getFrame()
      this.m_whenWeCanFireAgain = this.m_whenLastReloadStarted
      this.rebuildScatterTargets()
    }
  }
  getSuspendFXFrame(): number { return this.m_suspendFXFrame }

  /** return true if we auto-reloaded our clip after firing. */
  privateFireWeapon(
    sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null, isProjectileDetonation: boolean, ignoreRanges: boolean, extraBonusFlags: number,
    projectileID: Ref<ObjectID> | null, inflictDamage: boolean,
  ): boolean {
    if (projectileID) projectileID.value = ObjectID.INVALID_ID

    if (!this.m_template) return false

    // If we are a networked weapon, tell everyone nearby they might want to get in on this shot
    if (this.m_template.getRequestAssistRange() && victimObj) this.processRequestAssistance(sourceObj, victimObj)

    //For weapon templates that have the leech range weapon flag set, it essentially grants
    //the weapon unlimited range for the remainder of the attack. While it's triggered here
    //it's the AIAttackState machine that actually uses and resets this value.
    //This makes the ASSUMPTION that it is IMPOSSIBLE TO FIRE A WEAPON WITHOUT BEING IN AN AIATTACKSTATE
    //
    // @todo srj -- this isn't a universally true assertion! eg, FireWeaponDie lets you do this easily.
    //
    if (this.m_template.isLeechRangeWeapon()) {
      this.setLeechRangeActive(true)
    }

    //Special case damge type overrides requiring special handling.
    switch (this.m_template.getDamageType()) {
      case DamageType.DAMAGE_DEPLOY: {
        const ai = sourceObj!.getAI()
        if (ai) {
          const atInterface = ai.getAssaultTransportAIInterface()
          if (atInterface) {
            atInterface.beginAssault(victimObj)
          }
        }
        break
      }

      case DamageType.DAMAGE_DISARM: {
        if (sourceObj && victimObj) {
          let found = false
          for (const bmi of victimObj.getBehaviorModules()) {
            const lmi = bmi.getLandMineInterface()
            if (lmi) {
              const v = sourceObj.getVeterancyLevel()
              FXList.doFXPos(this.m_template.getFireFX(v), victimObj.getPosition(), victimObj.getTransformMatrix(), 0, victimObj.getPosition(), 0)
              lmi.disarm()
              found = true
              break
            }
          }

          // it's a mine, but doesn't have LandMineInterface...
          // A fault of the original: `found` only counts for the first of the three.
          if ((!found && victimObj.isKindOf(KindOfType.KINDOF_MINE)) || victimObj.isKindOf(KindOfType.KINDOF_BOOBY_TRAP) || victimObj.isKindOf(KindOfType.KINDOF_DEMOTRAP)) {
            const v = sourceObj.getVeterancyLevel()
            FXList.doFXPos(this.m_template.getFireFX(v), victimObj.getPosition(), victimObj.getTransformMatrix(), 0, victimObj.getPosition(), 0)
            G.TheGameLogic!.destroyObject(victimObj) // douse this thing before somebody gets hurt!
            found = true
          }

          if (found) {
            sourceObj.getControllingPlayer()!.getAcademyStats()!.recordMineCleared()
          }
        }

        this.m_maxShotCount = (this.m_maxShotCount - 1) | 0
        this.m_ammoInClip = (this.m_ammoInClip - 1) >>> 0 // so we can use the delay between shots on the mine clearing weapon
        if (this.m_ammoInClip <= 0 && this.m_template.getAutoReloadsClip()) {
          this.reloadAmmo(sourceObj)
          return true // reloaded
        } else {
          return false // did not reload
        }
      }

      case DamageType.DAMAGE_HACK: {
        //We're using a hacker unit to hack a target. Hacking has various effects and
        //instead of inflicting damage, we are waiting for a period of time until the hack takes effect.
        //return FALSE;
      }
    }

    const bonus = new WeaponBonus()
    this.computeBonus(sourceObj, extraBonusFlags, bonus)

    if (this.getStatus() !== WeaponStatus.READY_TO_FIRE) return false

    const now = G.TheGameLogic!.getFrame()
    let reloaded = false
    if (this.m_ammoInClip > 0) {
      const barrelCount = sourceObj!.getDrawable()!.getBarrelCount(this.m_wslot)
      if (this.m_curBarrel >= barrelCount) {
        this.m_curBarrel = 0
        this.m_numShotsForCurBarrel = this.m_template.getShotsPerBarrel()
      }

      if (this.m_scatterTargetsUnused.length) {
        // If I have a set scatter pattern, I need to offset the target by a random pick from that pattern
        if (victimObj) {
          victimPos = victimObj.getPosition()
          victimObj = null
        }
        const targetPos = victimPos!.clone() // need to copy, as this pointer is actually inside somebody potentially
        const randomPick = GameLogicRandomValue(0, this.m_scatterTargetsUnused.length - 1)
        const targetIndex = this.m_scatterTargetsUnused[randomPick]!

        const scatterTargetScalar = this.getScatterTargetScalar() // essentially a radius, but operates only on this scatterTarget table
        const scatterOffset = this.m_template.getScatterTargetsVector()[targetIndex]!

        targetPos.x = fround(targetPos.x + fround(scatterOffset.x * scatterTargetScalar))
        targetPos.y = fround(targetPos.y + fround(scatterOffset.y * scatterTargetScalar))

        targetPos.z = G.TheTerrainLogic!.getGroundHeight(targetPos.x, targetPos.y)

        // To erase from a vector, put the last on the one you used and pop the back.
        this.m_scatterTargetsUnused[randomPick] = this.m_scatterTargetsUnused[this.m_scatterTargetsUnused.length - 1]!
        this.m_scatterTargetsUnused.pop()
        this.m_template.fireWeaponTemplate(sourceObj, this.m_wslot, this.m_curBarrel, victimObj, targetPos, bonus, isProjectileDetonation, ignoreRanges, this, projectileID, inflictDamage)
      } else {
        this.m_template.fireWeaponTemplate(sourceObj, this.m_wslot, this.m_curBarrel, victimObj, victimPos, bonus, isProjectileDetonation, ignoreRanges, this, projectileID, inflictDamage)
      }

      this.m_lastFireFrame = now
      this.m_ammoInClip = (this.m_ammoInClip - 1) >>> 0
      this.m_maxShotCount = (this.m_maxShotCount - 1) | 0
      this.m_numShotsForCurBarrel = (this.m_numShotsForCurBarrel - 1) | 0
      if (this.m_numShotsForCurBarrel <= 0) {
        this.m_curBarrel = (this.m_curBarrel + 1) | 0
        this.m_numShotsForCurBarrel = this.m_template.getShotsPerBarrel()
      }

      if (this.m_ammoInClip <= 0) {
        if (this.m_template.getAutoReloadsClip()) {
          this.reloadAmmo(sourceObj)
          reloaded = true
        } else {
          this.m_status = WeaponStatus.OUT_OF_AMMO
          this.m_whenWeCanFireAgain = 0x7fffffff
        }
      } else {
        this.m_status = WeaponStatus.BETWEEN_FIRING_SHOTS
        const delay = this.m_template.getDelayBetweenShots(bonus)
        this.m_whenLastReloadStarted = now
        this.m_whenWeCanFireAgain = (now + delay) >>> 0

        // if we are sharing reload times
        // go through other weapons in weapon set
        // set their m_whenWeCanFireAgain to this guy's delay
        // set their m_status to this guy's status

        if (sourceObj!.isReloadTimeShared()) {
          for (let wt = 0; wt < WeaponSlotType.WEAPONSLOT_COUNT; wt++) {
            const weapon = sourceObj!.getWeaponInWeaponSlot(wt as WeaponSlotType)
            if (weapon) {
              weapon.setPossibleNextShotFrame(this.m_whenWeCanFireAgain)
              weapon.setStatus(WeaponStatus.BETWEEN_FIRING_SHOTS)
            }
          }
        }
      }
    }

    return reloaded
  }

  estimateWeaponDamage_Object_Object_Coord3D(sourceObj: Object | null, victimObj: Object | null, victimPos: Coord3D | null): number {
    if (!this.m_template) return 0

    // if the weapon is just reloading, it's ok. if it's out of ammo
    // (and won't autoreload), then we aren't gonna do any damage.
    if (this.getStatus() === WeaponStatus.OUT_OF_AMMO && !this.m_template.getAutoReloadsClip()) return 0

    this.computeBonus(sourceObj, 0, bonusScratch)

    return this.m_template.estimateWeaponTemplateDamage(sourceObj, victimObj, victimPos, bonusScratch)
  }

  reloadWithBonus(sourceObj: Object | null, bonus: WeaponBonus, loadInstantly: boolean): void {
    // don't restart our reload delay.
    if (this.m_template.getClipSize() > 0 && this.m_ammoInClip === this.m_template.getClipSize() && !sourceObj!.isReloadTimeShared()) return

    this.m_ammoInClip = this.m_template.getClipSize() >>> 0
    if (this.m_ammoInClip <= 0) this.m_ammoInClip = 0x7fffffff // 0 == unlimited (or effectively so)

    this.m_status = WeaponStatus.RELOADING_CLIP
    const reloadTime = fround(loadInstantly ? 0 : this.m_template.getClipReloadTime(bonus))
    this.m_whenLastReloadStarted = G.TheGameLogic!.getFrame()
    // The C++ adds as floats here.
    this.m_whenWeCanFireAgain = REAL_TO_UNSIGNEDINT(fround(fround(this.m_whenLastReloadStarted) + reloadTime))

    // if we are sharing reload times
    // go through other weapons in weapon set
    // set their m_whenWeCanFireAgain to this guy's delay
    // set their m_status to this guy's status
    if (sourceObj!.isReloadTimeShared()) {
      for (let wt = 0; wt < WeaponSlotType.WEAPONSLOT_COUNT; wt++) {
        const weapon = sourceObj!.getWeaponInWeaponSlot(wt as WeaponSlotType)
        if (weapon) {
          weapon.setPossibleNextShotFrame(this.m_whenWeCanFireAgain)
          weapon.setStatus(WeaponStatus.RELOADING_CLIP)
        }
      }
    }

    this.rebuildScatterTargets()
  }

  /** Weapons can call for extra attacks from nearby objects */
  processRequestAssistance(requestingObject: Object | null, victimObject: Object | null): void {
    // Iterate through our player's objects, and tell everyone like us within our assistance range
    // who is free to do so to assist us on this shot.
    const ourPlayer = requestingObject!.getControllingPlayer()
    if (!ourPlayer) return

    const requestData = new AssistanceRequestData()
    requestData.m_requestingObject = requestingObject
    requestData.m_victimObject = victimObject
    requestData.m_requestDistanceSquared = fround(this.m_template.getRequestAssistRange() * this.m_template.getRequestAssistRange())

    ourPlayer.iterateObjects(makeAssistanceRequest, requestData)
  }

  getFiringLineOfSightOrigin(source: Object | null, origin: Coord3D): void {
    //GS 1-6-03
    // Sorry, but we have to simplify this.  If we take the actual projectile launch pos, then
    // that point can change. Take a Ranger with his gun on his shoulder.  His point is very high so
    // he clears this check and transitions to attacking.  This puts his gun at waist level and
    // now he fails this check so he transitions back.  Our height won't change.
    origin.z = fround(origin.z + source!.getGeometryInfo().getMaxHeightAbovePosition())
  }

  computeBonus(source: Object | null, extraBonusFlags: number, bonus: WeaponBonus): void {
    bonus.clear()
    let flags = source!.getWeaponBonusCondition()
    flags |= extraBonusFlags

    if (source!.getContainedBy()) {
      // We may be able to add in our container's flags
      const theirContain = source!.getContainedBy()!.getContain()
      if (theirContain && theirContain.isWeaponBonusPassedToPassengers()) flags |= theirContain.getWeaponBonusPassedToPassengers()
    }

    if (G.TheWritableGlobalData!.m_weaponBonusSet) G.TheWritableGlobalData!.m_weaponBonusSet.appendBonuses(flags, bonus)
    const extra = this.m_template.getExtraBonus()
    if (extra) extra.appendBonuses(flags, bonus)
  }

  rebuildScatterTargets(): void {
    this.m_scatterTargetsUnused.length = 0
    const scatterTargetsCount = this.m_template.getScatterTargetsVector().length
    if (scatterTargetsCount) {
      // When I reload, I need to rebuild the list of ScatterTargets to shoot at.
      for (let targetIndex = 0; targetIndex < scatterTargetsCount; targetIndex++) this.m_scatterTargetsUnused.push(targetIndex)
    }
  }

  // setter function for status that should not be used outside this class
  setStatus(status: WeaponStatus): void { this.m_status = status }
}

/**
 * The "store" used to hold all the WeaponTemplates in existence. This is usually used when creating
 * an Object, but can be used at any time after that. (It is explicitly
 * OK to swap an Object's Weapon out at any given time.)
 */
export class WeaponStore extends SubsystemInterface {
  m_weaponTemplateVector: WeaponTemplate[] = []
  /** By key, as in the reference. The original searches the vector. */
  m_weaponTemplateHashMap = new Map<NameKeyType, WeaponTemplate>()
  m_weaponDDI: WeaponStore_WeaponDelayedDamageInfo[] = []

  override destroy(): void {
    this.deleteAllDelayedDamage()

    for (const wt of this.m_weaponTemplateVector) wt.destroy()
    this.m_weaponTemplateVector.length = 0
    this.m_weaponTemplateHashMap.clear()
    super.destroy()
  }

  override init(): void {}

  override postProcessLoad(): void {
    if (!G.TheThingFactory) return

    for (const wt of this.m_weaponTemplateVector) wt.postProcessLoad()
  }

  override reset(): void {
    // clean up any overriddes. (None ever stands here: newOverride keeps its template to itself.)
    for (const wt of this.m_weaponTemplateVector) {
      if (wt.isOverride()) {
        wt.friend_clearNextTemplate()
        wt.destroy()
      }
    }

    this.deleteAllDelayedDamage()
    this.resetWeaponTemplates()
  }

  /** Dealing damage can add to the list, and what it adds has its turn in the same walk. */
  override update(): void {
    for (let ddi = 0; ddi < this.m_weaponDDI.length; ) {
      const curFrame = G.TheGameLogic!.getFrame()
      const wi = this.m_weaponDDI[ddi]!
      if (curFrame >= wi.m_delayDamageFrame) {
        // we never do projectile-detonation-damage via this code path.
        const isProjectileDetonation = false
        wi.m_delayedWeapon!.dealDamageInternal(wi.m_delaySourceID, wi.m_delayIntendedVictimID, wi.m_delayDamagePos, wi.m_bonus, isProjectileDetonation)
        this.m_weaponDDI.splice(ddi, 1)
      } else {
        ++ddi
      }
    }
  }

  /** Find the WeaponTemplate with the given name. If no such WeaponTemplate exists, return null. */
  findWeaponTemplate(name: string): WeaponTemplate | null {
    if (stricmp(name, 'None') === 0) return null
    return this.findWeaponTemplatePrivate(G.TheNameKeyGenerator!.nameToKey(name))
  }
  findWeaponTemplateByNameKey(key: NameKeyType): WeaponTemplate | null { return this.findWeaponTemplatePrivate(key) }

  /** this dynamically allocates a new Weapon, which is owned (and must be freed!) by the caller. */
  allocateNewWeapon(tmpl: WeaponTemplate | null, wslot: WeaponSlotType): Weapon {
    return new Weapon(tmpl, wslot) // my, that was easy
  }

  createAndFireTempWeapon(wt: WeaponTemplate | null, source: Object | null, pos: Coord3D | null): void {
    if (wt === null) return
    const w = G.TheWeaponStore!.allocateNewWeapon(wt, WeaponSlotType.PRIMARY_WEAPON)
    w.loadAmmoNow(source)
    w.fireWeapon_Object_Coord3D_ObjectID(source, pos)
    w.destroy()
  }

  createAndFireTempWeapon_WeaponTemplate_Object_Object(wt: WeaponTemplate | null, source: Object | null, target: Object | null): void {
    if (wt === null) return
    const w = G.TheWeaponStore!.allocateNewWeapon(wt, WeaponSlotType.PRIMARY_WEAPON)
    w.loadAmmoNow(source)
    w.fireWeapon(source, target)
    w.destroy()
  }

  handleProjectileDetonation(wt: WeaponTemplate | null, source: Object | null, pos: Coord3D | null, extraBonusFlags: number, inflictDamage = true): void {
    const w = G.TheWeaponStore!.allocateNewWeapon(wt, WeaponSlotType.PRIMARY_WEAPON)
    w.loadAmmoNow(source)
    w.fireProjectileDetonationWeapon_Object_Coord3D_WeaponBonusConditionFlags_Bool(source, pos, extraBonusFlags, inflictDamage)
    w.destroy()
  }

  static parseWeaponTemplateDefinition(ini: INI): void {
    // read the weapon name
    const name = ini.getNextToken()

    // find existing item if present
    let weapon = G.TheWeaponStore!.findWeaponTemplatePrivate(G.TheNameKeyGenerator!.nameToKey(name))
    if (weapon) {
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) weapon = G.TheWeaponStore!.newOverride(weapon)
      else return
    } else {
      // no item is present, create a new one
      weapon = G.TheWeaponStore!.newWeaponTemplate(name)
    }

    // parse the ini weapon definition
    ini.initFromINI(weapon, weapon!.getFieldParse())

    if (isNone(weapon!.m_projectileName)) weapon!.m_projectileName = ''
  }

  findWeaponTemplatePrivate(key: NameKeyType): WeaponTemplate | null {
    return this.m_weaponTemplateHashMap.get(key) ?? null
  }

  newWeaponTemplate(name: string): WeaponTemplate | null {
    // sanity
    if (name === '') return null

    // allocate a new weapon
    const wt = new WeaponTemplate()
    wt.m_name = name
    wt.m_nameKey = G.TheNameKeyGenerator!.nameToKey(name)
    this.m_weaponTemplateVector.push(wt)
    this.m_weaponTemplateHashMap.set(wt.m_nameKey, wt)

    return wt
  }

  /** The original forgets to put the override into its list. So nobody finds it, and a map that changes a weapon changes nothing but the m_extraBonus that both share. */
  newOverride(weaponTemplate: WeaponTemplate | null): WeaponTemplate | null {
    if (!weaponTemplate) return null

    // allocate a new weapon
    const wt = new WeaponTemplate()
    wt.set(weaponTemplate)
    wt.friend_setNextTemplate(weaponTemplate)

    return wt
  }

  deleteAllDelayedDamage(): void {
    this.m_weaponDDI.length = 0
  }

  resetWeaponTemplates(): void {
    for (const wt of this.m_weaponTemplateVector) wt.reset()
  }

  setDelayedDamage(weapon: WeaponTemplate, pos: Coord3D, whichFrame: number, sourceID: ObjectID, victimID: ObjectID, bonus: WeaponBonus): void {
    const wi = new WeaponStore_WeaponDelayedDamageInfo()
    wi.m_delayedWeapon = weapon
    wi.m_delayDamagePos.set(pos)
    wi.m_delayDamageFrame = whichFrame
    wi.m_delaySourceID = sourceID
    wi.m_delayIntendedVictimID = victimID
    wi.m_bonus.set(bonus)
    this.m_weaponDDI.push(wi)
  }
}

/**
 * WeaponDelayedDamageInfo is a utility class used by the WeaponStore to keep track
 * of what damage will need to be dealt in the future. It is never used for Projectile
 * weaponry, but rather for weapons that do damage in the short-term future without
 * instantiating full-fledged Objects as a bullet. (e.g., tank shells do this.)
 */
export class WeaponStore_WeaponDelayedDamageInfo {
  m_delayedWeapon: WeaponTemplate | null = null
  m_delayDamagePos = new Coord3D()
  m_delayDamageFrame = 0
  m_delaySourceID: ObjectID = ObjectID.INVALID_ID
  m_delayIntendedVictimID: ObjectID = ObjectID.INVALID_ID
  m_bonus = new WeaponBonus()
}
