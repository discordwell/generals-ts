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

// Translated to TypeScript and changed: MissileAIUpdate.cpp and MissileAIUpdate.h.

import {
  AIUpdateInterface, AIUpdateModuleData, BodyDamageType, CommandSourceType, Coord3D, DamageInfo, DamageType, DeathType, DistanceCalculationType, FXList, type FieldParse, G, GameLogicRandomValue, INI, KindOfMaskType,
  MAKE_OBJECT_STATUS_MASK, Matrix3D, MissileAIUpdate_MissileStateType, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes,
  PATHFIND_CELL_SIZE_F, ParticleSystemID, type ParticleSystemTemplate, PathfindLayerEnum, type ProjectileUpdateInterface, StaticNameKey, type Thing, UpdateSleepTime, Vector3, Weapon,
  type WeaponSlotType, type WeaponTemplate, type Xfer, XferType, ref, refTo, sqr, toInt, RTS, isTruce, Pro,
} from './all.ts'

const fround = Math.fround
/** Who can turn his thrust by less than this, 5 degrees, does not get to where he was not sent. */
const HARDLY = Math.PI / 36

const { PRELAUNCH, LAUNCH, IGNITION, ATTACK_NOTURN, ATTACK, DEAD, KILL, KILL_SELF } = MissileAIUpdate_MissileStateType
const { CMD_FROM_AI } = CommandSourceType
const { FROM_CENTER_2D, FROM_CENTER_3D, FROM_BOUNDINGSPHERE_3D } = DistanceCalculationType
const { LAYER_GROUND } = PathfindLayerEnum
const { INVALID_ID } = ObjectID
const { INVALID_PARTICLE_SYSTEM_ID } = ParticleSystemID

const BIGNUM = 99999
const APPROACH_HEIGHT = 10

const nk = new StaticNameKey('MissileAIUpdate')

const noCollisions = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)
const missileKillingSelf = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_MISSILE_KILLING_SELF)
const braking = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_BRAKING)

/** Of projectileHandleCollision. */
const delta = new Coord3D()
/** Of doKillState. */
const goalPos = new Coord3D()
/** Of update. */
const newPos = new Coord3D()
const tmp = new Coord3D()

const dataFieldParse: readonly FieldParse<MissileAIUpdateModuleData>[] = [
  ['TryToFollowTarget', INI.parseBool, null, 'm_tryToFollowTarget'],
  ['FuelLifetime', INI.parseDurationUnsignedInt, null, 'm_fuelLifetime'],
  ['IgnitionDelay', INI.parseDurationUnsignedInt, null, 'm_ignitionDelay'],
  ['InitialVelocity', INI.parseVelocityReal, null, 'm_initialVel'],
  ['DistanceToTravelBeforeTurning', INI.parseReal, null, 'm_initialDist'],
  ['DistanceToTargetBeforeDiving', INI.parseReal, null, 'm_diveDistance'],
  ['DistanceToTargetForLock', INI.parseReal, null, 'm_lockDistance'],
  ['IgnitionFX', INI.parseFXList, null, 'm_ignitionFX'],
  ['UseWeaponSpeed', INI.parseBool, null, 'm_useWeaponSpeed'],
  ['DetonateOnNoFuel', INI.parseBool, null, 'm_detonateOnNoFuel'],
  ['DistanceScatterWhenJammed', INI.parseReal, null, 'm_distanceScatterWhenJammed'],
  ['GarrisonHitKillRequiredKindOf', KindOfMaskType.parseFromINI, null, 'm_garrisonHitKillKindof'],
  ['GarrisonHitKillForbiddenKindOf', KindOfMaskType.parseFromINI, null, 'm_garrisonHitKillKindofNot'],
  ['GarrisonHitKillCount', INI.parseInt, null, 'm_garrisonHitKillCount'],
  ['GarrisonHitKillFX', INI.parseFXList, null, 'm_garrisonHitKillFX'],
  ['DetonateCallsKill', INI.parseBool, null, 'm_detonateCallsKill'],
  ['KillSelfDelay', INI.parseDurationUnsignedInt, null, 'm_killSelfDelay'],
  [null, null, null, 0],
]

export class MissileAIUpdateModuleData extends AIUpdateModuleData {
  /** if true, attack object, not pos */
  m_tryToFollowTarget = true
  /** num frames till missile runs out of motive power (0 == inf) */
  m_fuelLifetime = 0
  /** delay in frames from when missile is 'fired', to when it starts moving */
  m_ignitionDelay = 0
  m_initialVel = 0
  m_initialDist = 0
  /** If I get this close to my target, start ignoring my preferred height */
  m_diveDistance = 0
  /** FXList to do when missile 'ignites' */
  m_ignitionFX: FXList | null = null
  /** if true, limit speed of projectile to the Weapon's info */
  m_useWeaponSpeed = false
  /** If true, don't just stop thrusting, blow up when out of gas */
  m_detonateOnNoFuel = false
  m_garrisonHitKillCount = 0
  /** the kind(s) of units that can be collided with */
  m_garrisonHitKillKindof = new KindOfMaskType()
  /** the kind(s) of units that CANNOT be collided with */
  m_garrisonHitKillKindofNot = new KindOfMaskType()
  m_garrisonHitKillFX: FXList | null = null
  /** How far I scatter when Jammed */
  m_distanceScatterWhenJammed = 75
  /** If I get this close to my target, guaranteed hit. */
  m_lockDistance = 75
  /** if true, kill() will be called, instead of KILL_SELF state, which calls destroy. */
  m_detonateCallsKill = false
  /** If I have detonated and entered the KILL-SELF state, how long do I wait before I Kill/destroy self? Just long enough for the contrail to catch up to me */
  m_killSelfDelay = 3

  static override buildFieldParse(p: MultiIniFieldParse): void {
    AIUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class MissileAIUpdate extends AIUpdateInterface implements ProjectileUpdateInterface {
  /** the behavior state of the missile */
  m_state: MissileAIUpdate_MissileStateType = PRELAUNCH
  /** time of state change */
  m_stateTimestamp = G.TheGameLogic!.getFrame()
  /** if nonzero, how often we update our target pos */
  m_nextTargetTrackTime = 0x7fffffff // so that we never recalc target pos, by default
  /** ID of object that launched us (INVALID_ID if not yet launched) */
  m_launcherID: ObjectID = INVALID_ID
  /** ID of object that I am rocketing towards (INVALID_ID if not yet launched) */
  m_victimID: ObjectID = INVALID_ID
  /** how long 'til we run out of fuel */
  m_fuelExpirationDate = 0
  /** when zero, ok to start turning */
  m_noTurnDistLeft = this.getMissileAIUpdateModuleData().m_initialDist
  m_maxAccel = BIGNUM
  /** When firing uphill, we aim high to clear the brow of the hill. */
  m_originalTargetPos = new Coord3D()
  m_prevPos = this.getObject()!.getPosition()!.clone()
  m_extraBonusFlags = 0
  /** weapon to fire at end (or null) */
  m_detonationWeaponTmpl: WeaponTemplate | null = null
  m_exhaustSysTmpl: ParticleSystemTemplate | null = null
  /** our exhaust particle system (if any) */
  m_exhaustID: ParticleSystemID = INVALID_PARTICLE_SYSTEM_ID
  /** The frame in which the missile will get distracted by decoy countermeasures. */
  m_framesTillDecoyed = 0
  /** Was I originally shot at a moving object? */
  m_isTrackingTarget = false
  /** if true, missile will explode on contact */
  m_isArmed = false
  /** if true, missile will not cause damage when it detonates. (Used for flares). */
  m_noDamage = false
  /** No target, just shooting at a scattered position. Nobody sets it, also in the original, so a missile can be jammed more than once. */
  m_isJammed = false

  override destroy(): void {
    this.tossExhaust()
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new MissileAIUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getMissileAIUpdateModuleData(): MissileAIUpdateModuleData { return this.getModuleData() as MissileAIUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new MissileAIUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, MissileAIUpdateModuleData.buildFieldParse)
    return data
  }

  override getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return this }
  projectileIsArmed(): boolean { return this.m_isArmed }
  projectileGetLauncherID(): ObjectID { return this.m_launcherID }

  /**
   * There is no need to destroy the attached particle systems here because the particle systems themselves detect that their "parent" object is gone
   * and destroy themselves. But for the exhaust we invalidate the ID so that we can't do anything else with it since we're being deleted.
   */
  override onDelete(): void {
    this.m_exhaustID = INVALID_PARTICLE_SYSTEM_ID
  }

  tossExhaust(): void {
    if (this.m_exhaustID !== INVALID_PARTICLE_SYSTEM_ID) {
      G.TheParticleSystemManager!.destroyParticleSystemByID(this.m_exhaustID)
      this.m_exhaustID = INVALID_PARTICLE_SYSTEM_ID
    }
  }

  switchToState(s: MissileAIUpdate_MissileStateType): void {
    if (this.m_state !== s) {
      this.m_state = s
      this.m_stateTimestamp = G.TheGameLogic!.getFrame()
    }
  }

  /** Prepares the missile for launch via proper weapon-system channels. */
  projectileLaunchAtObjectOrPosition(
    victim: Object | null, victimPos: Coord3D | null, launcher: Object | null, wslot: WeaponSlotType, specificBarrelToUse: number, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null,
  ): void {
    this.m_launcherID = launcher ? launcher.getID() : INVALID_ID
    this.m_detonationWeaponTmpl = detWeap
    this.m_extraBonusFlags = launcher ? launcher.getWeaponBonusCondition() : 0

    Weapon.positionProjectileForLaunch(this.getObject(), launcher, wslot, specificBarrelToUse)

    this.projectileFireAtObjectOrPosition(victim, victimPos, detWeap, exhaustSysOverride)
  }

  /** The actual firing of the missile once setup. */
  projectileFireAtObjectOrPosition(victim: Object | null, victimPos: Coord3D | null, detWeap: WeaponTemplate | null, exhaustSysOverride: ParticleSystemTemplate | null): void {
    const d = this.getMissileAIUpdateModuleData()
    const obj = this.getObject()!

    this.m_exhaustSysTmpl = exhaustSysOverride
    this.m_detonationWeaponTmpl = detWeap
    let initialVelToUse = d.m_initialVel
    if (d.m_useWeaponSpeed) {
      const weaponSpeed = detWeap!.getWeaponSpeed()
      initialVelToUse = weaponSpeed

      const curLoco = this.getCurLocomotor()
      if (curLoco) {
        this.m_maxAccel = weaponSpeed
        curLoco.setMaxSpeed(weaponSpeed)
        curLoco.setMaxAcceleration(this.m_maxAccel)
      }
    }

    const deltaZ = fround(victimPos!.z - obj.getPosition()!.z)
    const dx = fround(victimPos!.x - obj.getPosition()!.x)
    const dy = fround(victimPos!.y - obj.getPosition()!.y)
    let xyDist = fround(Math.sqrt(fround(sqr(dx) + sqr(dy))))
    if (xyDist < 1) xyDist = 1
    let zFactor = 0
    if (deltaZ > 0) zFactor = fround(deltaZ / xyDist)

    const dir = this.getObject()!.getTransformMatrix()!.Get_X_Vector()
    dir.Normalize()
    // A closed fault: the flames of a tank on a slope fly over whoever is above or below it, for they hardly steer. They fly straight at him where he would be missed by more than his size.
    const isStraight = Pro.repairs && (this.getCurLocomotor()?.getMaxThrustAngle() ?? Infinity) < HARDLY && Math.abs(deltaZ) > (victim ? victim.getGeometryInfo().getBoundingSphereRadius() : 2 * PATHFIND_CELL_SIZE_F)
    dir.Z = isStraight ? fround(fround(deltaZ / xyDist) * fround(Math.sqrt(fround(sqr(dir.X) + sqr(dir.Y))))) : fround(dir.Z + fround(2 * zFactor))
    dir.Normalize()
    const physics = this.getObject()!.getPhysics()
    if (physics && initialVelToUse > 0) {
      const forceMag = fround(physics.getMass() * initialVelToUse)

      const force = new Coord3D()
      force.x = fround(forceMag * dir.X)
      force.y = fround(forceMag * dir.Y)
      force.z = fround(forceMag * dir.Z)

      physics.applyMotiveForce(force)
    }

    const objPos = new Vector3(obj.getPosition()!.x, obj.getPosition()!.y, obj.getPosition()!.z)

    const newXform = new Matrix3D()
    newXform.buildTransformMatrix(objPos, dir)
    obj.setTransformMatrix(newXform)

    this.switchToState(LAUNCH)
    this.m_isTrackingTarget = false
    // Missiles do their thing by colliding with something and exploding. So they Move to the target instead of Attacking the target.
    if (victim && d.m_tryToFollowTarget) {
      this.getStateMachine()!.setGoalPosition(victim.getPosition())
      this.aiMoveToObject(victim, CMD_FROM_AI)
      this.m_originalTargetPos.set(victim.getPosition()!)
      this.m_isTrackingTarget = true // Remember that I was originally shot at a moving object, so if the target dies I can do something cool.
      this.m_victimID = victim.getID()
    } else {
      // Otherwise, we are just a Coord shot.
      const initialPos = victimPos!.clone()
      this.m_originalTargetPos.set(victimPos!)
      if (d.m_lockDistance > 0) initialPos.z = fround(initialPos.z + APPROACH_HEIGHT)
      this.aiMoveToPosition(initialPos, CMD_FROM_AI)
      this.m_victimID = INVALID_ID
    }

    if (!RTS.GENERALS) this.setCurrentVictim(victim) // extending access to the victim via the parent class
    this.m_prevPos.set(this.getObject()!.getPosition()!)
  }

  // It always says that it has handled the collision, so PhysicsBehavior never comes to ask for MissileAIUpdate::processCollision, which is left out.
  projectileHandleCollision(other: Object | null): boolean {
    const obj = this.getObject()!
    const d = this.getMissileAIUpdateModuleData()

    // check if our warhead is "armed" - if not, we are inert
    if (this.projectileIsArmed() === false) return true

    if (other === null) {
      // we hit the ground. Check to see if we hit something unexpected.
      const goal = this.getGoalPosition()!
      const pos = obj.getPosition()!
      delta.x = fround(pos.x - goal.x)
      delta.y = fround(pos.y - goal.y)
      delta.z = fround(pos.z - goal.z)
      if (delta.z > PATHFIND_CELL_SIZE_F) {
        // we're above our target goal.
        if (delta.length() > 3 * PATHFIND_CELL_SIZE_F) {
          // we're somewhere else.
          return true
        }
      }
    }

    if (other !== null) {
      const projectileLauncher = G.TheGameLogic!.findObjectByID(this.projectileGetLauncherID())

      // if it's not the specific thing we were targeting, see if we should incidentally collide...
      // Without a weapon the original crashes here, the reference goes on.
      if (this.m_detonationWeaponTmpl !== null && !this.m_detonationWeaponTmpl.shouldProjectileCollideWith(projectileLauncher, obj, other, this.m_victimID)) return true

      if (d.m_garrisonHitKillCount > 0 && !isTruce(obj.getControllingPlayer(), other.getControllingPlayer())) {
        const contain = other.getContain()
        if (contain && contain.getContainCount() > 0 && contain.isGarrisonable() && !contain.isImmuneToClearBuildingAttacks()) {
          let numKilled = 0

          // garrisonable buildings subvert the normal process here.
          const items = contain.getContainedItemsList()
          if (items) {
            let it = items[0]
            while (it && numKilled < d.m_garrisonHitKillCount) {
              const thingToKill = it
              it = items[items.indexOf(it) + 1] // before the kill, which can take him out of the list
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

            // don't do the normal explosion; just destroy ourselves & return
            G.TheGameLogic!.destroyObject(obj)

            return true
          }
        }
      }
    }

    // collided with something... blow'd up!
    this.detonate()

    // mark ourself as "no collisions" (since we might still exist in slow death mode)
    obj.setStatus(noCollisions)
    return true
  }

  detonate(): void {
    const obj = this.getObject()!

    if (this.m_detonationWeaponTmpl) {
      G.TheWeaponStore!.handleProjectileDetonation(this.m_detonationWeaponTmpl, obj, obj.getPosition(), this.m_extraBonusFlags, !this.m_noDamage)

      if (this.m_detonationWeaponTmpl.getDieOnDetonate()) dieDetonated(obj)
    } else if (!this.m_noDamage) dieDetonated(obj)
    if (obj.getDrawable()) obj.getDrawable()!.setDrawableHidden(true)
    // Delay destroying the object two frames to let the contrail catch up. jba.

    this.switchToState(KILL_SELF)

    if (!RTS.GENERALS) obj.setStatus(missileKillingSelf)
  }

  doPrelaunchState(): void {
    const curLoco = this.getCurLocomotor()
    if (curLoco) {
      curLoco.setMaxAcceleration(0)
      curLoco.setMaxTurnRate(0)
    }
  }

  doKillSelfState(): void {
    const modData = this.getMissileAIUpdateModuleData()

    // Hold in this state [modData.m_killSelfDelay] frames to let the contrail catch up. jba.
    if (this.m_stateTimestamp > (G.TheGameLogic!.getFrame() - modData.m_killSelfDelay) >>> 0) return
    const obj = this.getObject()!
    if (this.m_detonationWeaponTmpl) {
      if (modData.m_detonateCallsKill) obj.kill() // kill it (vs destroying it) so that its Die modules are called
      else G.TheGameLogic!.destroyObject(obj)
    }
    this.switchToState(DEAD)
  }

  doLaunchState(): void {
    const curLoco = this.getCurLocomotor()
    if (curLoco) {
      curLoco.setMaxAcceleration(0)
      curLoco.setMaxTurnRate(0)
    }

    const delay = this.getMissileAIUpdateModuleData().m_ignitionDelay
    if ((G.TheGameLogic!.getFrame() - this.m_stateTimestamp) >>> 0 >= delay) this.switchToState(IGNITION)
  }

  doIgnitionState(): void {
    const d = this.getMissileAIUpdateModuleData()

    const curLoco = this.getCurLocomotor()
    if (curLoco) {
      curLoco.setMaxAcceleration(this.m_maxAccel)
      curLoco.setMaxTurnRate(0)
    }

    FXList.doFXObj(d.m_ignitionFX, this.getObject())
    if (this.m_exhaustSysTmpl !== null) this.m_exhaustID = G.TheParticleSystemManager!.createAttachedParticleSystemID(this.m_exhaustSysTmpl, this.getObject())

    // arm the missile's "warhead"
    this.m_isArmed = true
    const now = G.TheGameLogic!.getFrame()
    this.m_fuelExpirationDate = d.m_fuelLifetime ? (now + d.m_fuelLifetime) >>> 0 : 0x7fffffff

    this.switchToState(ATTACK_NOTURN)
  }

  doAttackState(turnOK: boolean): void {
    const curLoco = this.getCurLocomotor()

    const d = this.getMissileAIUpdateModuleData()
    if (G.TheGameLogic!.getFrame() >= this.m_fuelExpirationDate) {
      if (d.m_detonateOnNoFuel) {
        this.detonate()
        return
      }

      if (curLoco) {
        curLoco.setMaxAcceleration(0)
        curLoco.setMaxTurnRate(0)
      }
      this.tossExhaust()
    } else if (curLoco) {
      curLoco.setMaxAcceleration(this.m_maxAccel)
      curLoco.setMaxTurnRate(turnOK ? BIGNUM : 0)
    }

    if (d.m_lockDistance > 0) {
      let lockDistanceSquared = d.m_lockDistance
      let distanceToTargetSquared: number
      if (this.m_isTrackingTarget && this.getGoalObject() !== null) {
        distanceToTargetSquared = G.ThePartitionManager!.getDistanceSquared(this.getObject(), this.getGoalObject(), FROM_CENTER_2D)
      } else {
        distanceToTargetSquared = G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.getGoalPosition(), FROM_CENTER_2D)
      }
      if (lockDistanceSquared > 0) {
        // Immobile or ground target. Halve the lock distance.
        if (!this.m_isTrackingTarget) lockDistanceSquared = fround(lockDistanceSquared * 0.5)
        lockDistanceSquared = fround(lockDistanceSquared * lockDistanceSquared)
        if (distanceToTargetSquared < lockDistanceSquared) {
          // Ground pos. Change to original goal.
          if (!this.m_isTrackingTarget) this.aiMoveToPosition(this.m_originalTargetPos, CMD_FROM_AI)
          this.switchToState(KILL)
          return
        }
      }
    }

    if (curLoco && curLoco.getPreferredHeight() > 0) {
      // Am I close enough to the target to ignore my preferred height setting?
      // A closed fault: it dives where its target was when it was fired, and misses whoever drives on.
      const target = Pro.repairs && this.m_isTrackingTarget ? this.getGoalObject() : null
      const distanceToTargetSquared = target
        ? G.ThePartitionManager!.getDistanceSquared(this.getObject(), target, FROM_CENTER_2D)
        : G.ThePartitionManager!.getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(this.getObject(), this.getGoalPosition(), FROM_CENTER_2D)
      let diveDistanceSquared = d.m_diveDistance
      if (curLoco && curLoco.getPreferredHeight()) {
        diveDistanceSquared = fround(diveDistanceSquared * diveDistanceSquared)
        if (distanceToTargetSquared < diveDistanceSquared) curLoco.setUsePreciseZPos(true)
      }
    }

    if (this.m_noTurnDistLeft <= 0) this.switchToState(ATTACK)

    // If I was fired at a flyer and have lost target (most likely they died), then I need to do something better
    // than cloverleaf around their last spot.
    if (this.m_isTrackingTarget && this.getGoalObject() === null) this.airborneTargetGone()
  }

  doKillState(): void {
    if (G.TheGameLogic!.getFrame() >= this.m_fuelExpirationDate) {
      if (this.getMissileAIUpdateModuleData().m_detonateOnNoFuel) {
        this.detonate()
        return
      }

      // srj sez: killstate missiles should not be allowed to live forever.
      this.airborneTargetGone()
      return
    }

    // Kill state uses the OBJECT_STATUS_BRAKING, which is a flag to the locomotor to "Cheat" and move directly towards the target.
    // This ensures that the missile will hit. jba.
    const curLoco = this.getCurLocomotor()
    const obj = this.getObject()!
    // Objects that are braking don't follow the normal physics, so they end up at their destination exactly.
    obj.setStatus(braking)

    if (curLoco) {
      curLoco.setMaxAcceleration(this.m_maxAccel)
      curLoco.setMaxTurnRate(BIGNUM)
    }
    if (this.isIdle()) {
      // we finished the move
      if (this.getGoalObject() !== null) {
        const curLoco = this.getCurLocomotor()
        let closeEnough = 1
        if (curLoco) closeEnough = curLoco.getMaxSpeedForCondition(BodyDamageType.BODY_PRISTINE)
        const distanceToTargetSq = G.ThePartitionManager!.getDistanceSquared(this.getObject(), this.getGoalObject(), RTS.GENERALS ? FROM_CENTER_3D : FROM_BOUNDINGSPHERE_3D)
        if (distanceToTargetSq < fround(closeEnough * closeEnough)) {
          goalPos.set(this.getGoalObject()!.getPosition()!)
          this.getObject()!.setPosition(goalPos)
          this.detonate()
        } else this.aiMoveToObject(this.getGoalObject(), CMD_FROM_AI)
      } else this.detonate()
    }
    // If I was fired at a flyer and have lost target (most likely they died), then I need to do something better
    // than cloverleaf around their last spot.
    if (this.m_isTrackingTarget && this.getGoalObject() === null) this.airborneTargetGone()
  }

  doDeadState(): void {
    const curLoco = this.getCurLocomotor()
    if (curLoco) {
      curLoco.setMaxAcceleration(0)
      curLoco.setMaxTurnRate(0)
    }
  }

  /** Simulate one frame of a missile's behavior */
  override update(): UpdateSleepTime {
    newPos.set(this.getObject()!.getPosition()!)
    if (this.m_noTurnDistLeft > 0 && this.m_state >= IGNITION) {
      const distThisTurn = fround(Math.sqrt(fround(fround(sqr(fround(newPos.x - this.m_prevPos.x)) + sqr(fround(newPos.y - this.m_prevPos.y))) + sqr(fround(newPos.z - this.m_prevPos.z)))))
      this.m_noTurnDistLeft = fround(this.m_noTurnDistLeft - distThisTurn)
      this.m_prevPos.set(newPos)
    }

    // If this missile has been marked to divert to countermeasures, check when that will occur, then do it when the timer expires.
    if (this.m_framesTillDecoyed && this.m_framesTillDecoyed <= G.TheGameLogic!.getFrame()) {
      const missile = this.getObject()!
      this.m_framesTillDecoyed = 0
      this.m_noDamage = true
      let victim = G.TheGameLogic!.findObjectByID(this.m_victimID)
      if (victim) {
        const targetID = missile.calculateCountermeasureToDivertTo(victim)
        if (targetID !== INVALID_ID) {
          victim = G.TheGameLogic!.findObjectByID(targetID)!
          this.getStateMachine()!.setGoalPosition(victim.getPosition())
          this.aiMoveToObject(victim, CMD_FROM_AI)
          this.m_originalTargetPos.set(victim.getPosition()!)
          this.m_isTrackingTarget = true // Remember that I was originally shot at a moving object, so if the target dies I can do something cool.
          this.m_victimID = victim.getID()
        }
      }
    }

    if (newPos.z < 0) {
      // we ended up under the world. go away.
      G.TheGameLogic!.destroyObject(this.getObject())
      return UpdateSleepTime.UPDATE_SLEEP_FOREVER
    }
    switch (this.m_state) {
      case PRELAUNCH:
        this.doPrelaunchState()
        break

      case LAUNCH:
        this.doLaunchState()
        // special case! doLaunchState may have changed the state, then just fall thru
        if ((this.m_state as MissileAIUpdate_MissileStateType) !== IGNITION) break
      case IGNITION:
        this.doIgnitionState()
        break

      case ATTACK_NOTURN:
        this.doAttackState(false)
        break

      case ATTACK:
        this.doAttackState(true)
        break

      case KILL:
        this.doKillState()
        break

      case KILL_SELF:
        this.doKillSelfState()
        break

      case DEAD:
        this.doDeadState()
        break
    }

    super.update()

    // note that we want to use getHighestLayerForDestination() here, so that anything even slightly
    // below the bridge translates into GROUND. (getLayerForDestination just does a "closest" check)
    const oldLayer = this.getObject()!.getLayer()
    const newLayer = G.TheTerrainLogic!.getHighestLayerForDestination(this.getObject()!.getPosition())
    this.getObject()!.setLayer(newLayer)

    if (this.projectileIsArmed() && oldLayer !== LAYER_GROUND && newLayer === LAYER_GROUND) {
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

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** My airborne target has died, so I have to do something cool to make up for that */
  airborneTargetGone(): void {
    // I would really love it if this could retarget, but all of the targeting and legality is done
    // by the Weapon that fired me. The safest thing for me to do in this state is to just run out of gas.
    this.m_fuelExpirationDate = G.TheGameLogic!.getFrame()
    this.switchToState(KILL_SELF)
  }

  /** Set number of frames till missile diverts to countermeasures. */
  setFramesTillCountermeasureDiversionOccurs(frames: number): void {
    const now = G.TheGameLogic!.getFrame()
    this.m_framesTillDecoyed = (now + frames) >>> 0
  }

  /** We lose our Object target and scatter to the ground */
  projectileNowJammed(): void {
    if (this.m_isJammed) return // Already jammed

    const data = this.getMissileAIUpdateModuleData()

    this.getObject()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_JAMMED)

    const targetPosition = new Coord3D()
    if (this.m_isTrackingTarget && this.getGoalObject()) targetPosition.set(this.getGoalObject()!.getPosition()!)
    else targetPosition.set(this.getGoalPosition()!)

    // The original draws whole numbers here.
    const scatter = data.m_distanceScatterWhenJammed
    targetPosition.x = fround(targetPosition.x + fround(GameLogicRandomValue(toInt(-scatter), toInt(scatter))))
    targetPosition.y = fround(targetPosition.y + fround(GameLogicRandomValue(toInt(-scatter), toInt(scatter))))
    targetPosition.z = G.TheTerrainLogic!.getLayerHeight(targetPosition.x, targetPosition.y, G.TheTerrainLogic!.getHighestLayerForDestination(targetPosition))

    this.getStateMachine()!.setGoalObject(null)
    // Projectiles are expressly forbidden from getting AIIdle. Who am I to argue.
    // I need to do something though, because I can no longer give a new move command
    // while moving because of the big state machine crash fix.
    this.aiMoveToPosition(targetPosition, CMD_FROM_AI)

    this.m_isTrackingTarget = false
    this.m_originalTargetPos.set(targetPosition)
    this.m_victimID = INVALID_ID
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = RTS.GENERALS ? 4 : 6
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    if (version.value >= 2) xfer!.xferCoord3D(this.m_originalTargetPos)

    xfer!.xferUser_Ref(refTo(this, 'm_state'), XferType.Enum)
    xfer!.xferUnsignedInt(refTo(this, 'm_stateTimestamp'))
    xfer!.xferUnsignedInt(refTo(this, 'm_nextTargetTrackTime'))
    xfer!.xferObjectID(refTo(this, 'm_launcherID'))
    xfer!.xferObjectID(refTo(this, 'm_victimID'))
    xfer!.xferBool(refTo(this, 'm_isArmed'))
    xfer!.xferUnsignedInt(refTo(this, 'm_fuelExpirationDate'))
    xfer!.xferReal(refTo(this, 'm_noTurnDistLeft'))
    xfer!.xferReal(refTo(this, 'm_maxAccel'))

    const weaponName = ref('')
    if (this.m_detonationWeaponTmpl) weaponName.value = this.m_detonationWeaponTmpl.getName()
    xfer!.xferAsciiString(weaponName)
    if (weaponName.value !== '' && this.m_detonationWeaponTmpl === null) this.m_detonationWeaponTmpl = G.TheWeaponStore!.findWeaponTemplate(weaponName.value)

    const exhaustName = ref('')
    if (this.m_exhaustSysTmpl) exhaustName.value = this.m_exhaustSysTmpl.getName()
    xfer!.xferAsciiString(exhaustName)
    if (exhaustName.value !== '' && this.m_exhaustSysTmpl === null) this.m_exhaustSysTmpl = G.TheParticleSystemManager!.findTemplate(exhaustName.value)

    xfer!.xferBool(refTo(this, 'm_isTrackingTarget'))

    if (version.value >= 3) xfer!.xferCoord3D(this.m_prevPos)

    if (version.value >= 4) {
      xfer!.xferUnsignedInt(refTo(this, 'm_extraBonusFlags'))
      xfer!.xferUser_Ref(refTo(this, 'm_exhaustID'), XferType.Enum)
    }

    if (version.value >= 5) {
      xfer!.xferUnsignedInt(refTo(this, 'm_framesTillDecoyed'))
      xfer!.xferBool(refTo(this, 'm_noDamage'))
    }

    if (version.value >= 6) xfer!.xferBool(refTo(this, 'm_isJammed'))
  }
}

/** What detonate() of the C++ writes out twice: damage that kills the missile for certain. */
function dieDetonated(obj: Object): void {
  const damageInfo = new DamageInfo()
  damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
  damageInfo.in.m_deathType = DeathType.DEATH_DETONATED
  damageInfo.in.m_sourceID = INVALID_ID
  damageInfo.in.m_amount = obj.getBodyModule()!.getMaxHealth()
  obj.attemptDamage(damageInfo)
}
