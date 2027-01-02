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

// Translated to TypeScript and changed: ActiveBody.cpp and ActiveBody.h.

import {
  AbleToAttackType, AllowPlayerRelationship, Armor, ArmorSetFlags, ArmorSetType, type ArmorTemplateSet, AudioEventRTS, BodyDamageType, BodyModule, BodyModuleData, BridgeBehavior, BridgeTowerType,
  CanAttackResult, CommandSourceType, ConvertDurationFromMsecsToFrames, Coord3D, type DamageFX, DamageInfo, type DamageInfoInput, DamageType, DisabledType, DistanceCalculationType, type FieldParse, G, GameClientRandomValue,
  GameLogicRandomValue, INI, IsSubdualDamage, IterOrderType, KindOfType, MAKE_OBJECT_STATUS_MASK, MaxHealthChangeType, type Module, ModuleData, type MultiIniFieldParse, NO_MAX_SHOTS_LIMIT, type NameKeyType, type Object, ObjectID,
  ObjectStatusTypes, PLAYERMASK_ALL, ParticleSystemID, type ParticleSystem, type ParticleSystemTemplate, PartitionFilterOnMap, PartitionFilterPlayerAffiliation, PlayerType, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, Relationship, StaticNameKey, type Thing,
  VeterancyLevel, type Xfer, XferMode, XferType, ref, refTo, sqr, RTS, Pro, isHeatOnWalls, isParkedCar, markStory, TOLD,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ActiveBody')

const YELLOW_DAMAGE_PERCENT = 0.25

const NO_COLLISIONS = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_COLLISIONS)
const REPULSOR = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_REPULSOR)

/**
 * Body particle systems are particle systems that are automatically created and attached to an object as the damage state changes for that object. We keep a list of these
 * so that when we transition from one state to another we can kill any old particle systems that we need to before we create new ones
 */
export class BodyParticleSystem {
  m_particleSystemID: number = ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID
  m_next: BodyParticleSystem | null = null
  destroy(): void {}
}

/** The static variables of updateBodyParticleSystems, set when it first runs. */
export const ActiveBodyFile = { templates: null as ReturnType<typeof findTemplates> | null }

function findTemplates() {
  const manager = G.TheParticleSystemManager!
  const data = G.TheWritableGlobalData!
  return {
    fireSmallTemplate: manager.findTemplate(data.m_autoFireParticleSmallSystem),
    fireMediumTemplate: manager.findTemplate(data.m_autoFireParticleMediumSystem),
    fireLargeTemplate: manager.findTemplate(data.m_autoFireParticleLargeSystem),
    smokeSmallTemplate: manager.findTemplate(data.m_autoSmokeParticleSmallSystem),
    smokeMediumTemplate: manager.findTemplate(data.m_autoSmokeParticleMediumSystem),
    smokeLargeTemplate: manager.findTemplate(data.m_autoSmokeParticleLargeSystem),
    aflameTemplate: manager.findTemplate(data.m_autoAflameParticleSystem),
  }
}

const MAX_BONES = 16
/** Of createParticleSystems. */
const bonePositions = Array.from({ length: MAX_BONES }, () => new Coord3D())
const usedBoneIndices = Array.from({ length: MAX_BONES }, () => false)

function calcDamageState(health: number, maxHealth: number): BodyDamageType {
  const TheGlobalData = G.TheWritableGlobalData
  if (!TheGlobalData) return BodyDamageType.BODY_PRISTINE

  const ratio = fround(health / maxHealth)

  if (ratio > TheGlobalData.m_unitDamagedThresh) return BodyDamageType.BODY_PRISTINE
  if (ratio > TheGlobalData.m_unitReallyDamagedThresh) return BodyDamageType.BODY_DAMAGED
  if (ratio > 0) return BodyDamageType.BODY_REALLYDAMAGED
  return BodyDamageType.BODY_RUBBLE
}

const dataFieldParse: readonly FieldParse<ActiveBodyModuleData>[] = [
  ['MaxHealth', INI.parseReal, null, 'm_maxHealth'],
  ['InitialHealth', INI.parseReal, null, 'm_initialHealth'],
  ['SubdualDamageCap', INI.parseReal, null, 'm_subdualDamageCap'],
  ['SubdualDamageHealRate', INI.parseDurationUnsignedInt, null, 'm_subdualDamageHealRate'],
  ['SubdualDamageHealAmount', INI.parseReal, null, 'm_subdualDamageHealAmount'],
  [null, null, null, 0],
]

export class ActiveBodyModuleData extends BodyModuleData {
  m_maxHealth = 0
  m_initialHealth = 0
  /** Subdual damage will never accumulate past this */
  m_subdualDamageCap = 0
  /** Every this often, we drop subdual damage... */
  m_subdualDamageHealRate = 0
  /** by this much. */
  m_subdualDamageHealAmount = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

export class ActiveBody extends BodyModule {
  m_currentHealth = 0
  /** previous health value before current health change op */
  m_prevHealth = 0
  m_maxHealth = 0
  m_initialHealth = 0
  /** Starts at zero and goes up. Inherited modules will do something when "subdued". */
  m_currentSubdualDamage = 0
  m_curDamageState: BodyDamageType = BodyDamageType.BODY_PRISTINE
  m_nextDamageFXTime = 0
  m_lastDamageFXDone: DamageType | -1 = -1
  /** store the last DamageInfo object that we received */
  m_lastDamageInfo = new DamageInfo()
  /** So we don't think we just got damaged on the first frame */
  m_lastDamageTimestamp = 0xffffffff
  /** So we don't think we just got healed on the first frame */
  m_lastHealingTimestamp = 0xffffffff
  m_frontCrushed = false
  m_backCrushed = false
  m_lastDamageCleared = false
  m_indestructible = false
  /** particle systems created and attached to this object */
  m_particleSystems: BodyParticleSystem | null = null

  // Note, you MUST call validateArmorAndDamageFX() before accessing these fields.
  m_curArmorSetFlags = new ArmorSetFlags()
  m_curArmorSet: ArmorTemplateSet | null = null
  m_curArmor = new Armor()
  m_curDamageFX: DamageFX | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_currentHealth = this.getActiveBodyModuleData().m_initialHealth
    this.m_prevHealth = this.getActiveBodyModuleData().m_initialHealth
    this.m_maxHealth = this.getActiveBodyModuleData().m_maxHealth
    this.m_initialHealth = this.getActiveBodyModuleData().m_initialHealth

    // force an initially-valid armor setup
    this.validateArmorAndDamageFX()
    // start us in the right state
    this.setCorrectDamageState()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new ActiveBody(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }

  getActiveBodyModuleData(): ActiveBodyModuleData { return this.getModuleData() as ActiveBodyModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ActiveBodyModuleData()
    if (ini) ini.initFromINIMultiProc(data, ActiveBodyModuleData.buildFieldParse)
    return data
  }

  override onDelete(): void {
    // delete all particle systems
    this.deleteAllParticleSystems()
  }

  setCorrectDamageState(): void {
    this.m_curDamageState = calcDamageState(this.m_currentHealth, this.m_maxHealth)
    if (this.m_curDamageState === BodyDamageType.BODY_REALLYDAMAGED) markStory(this.getObject()!, TOLD.HURT)

    if (this.m_curDamageState === BodyDamageType.BODY_RUBBLE && this.getObject()!.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      let rubbleHeight = this.getObject()!.getTemplate()!.getStructureRubbleHeight()

      if (rubbleHeight <= 0) rubbleHeight = G.TheWritableGlobalData!.m_defaultStructureRubbleHeight

      this.getObject()!.setGeometryInfoZ(rubbleHeight)

      // Have to tell pathfind as well, as rubble pathfinds differently.
      G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(this.getObject())
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(this.getObject())

      // here we make sure nobody collides with us, ever again...
      // THis allows projectiles shot from infantry that are inside rubble to get out of said rubble safely
      this.getObject()!.setStatus(NO_COLLISIONS)
    }
  }

  override setDamageState(newState: BodyDamageType): void {
    let ratio = 1
    if (newState === BodyDamageType.BODY_PRISTINE) ratio = 1
    else if (newState === BodyDamageType.BODY_DAMAGED) ratio = G.TheWritableGlobalData!.m_unitDamagedThresh
    else if (newState === BodyDamageType.BODY_REALLYDAMAGED) ratio = G.TheWritableGlobalData!.m_unitReallyDamagedThresh
    else if (newState === BodyDamageType.BODY_RUBBLE) ratio = 0
    let desiredHealth = fround(fround(this.m_maxHealth * ratio) - 1) // -1 because < not <= in calcState
    desiredHealth = desiredHealth > 0 ? desiredHealth : 0
    this.internalChangeHealth(fround(desiredHealth - this.m_currentHealth))
    this.setCorrectDamageState()
  }

  validateArmorAndDamageFX(): void {
    const set = this.getObject()!.getTemplate()!.findArmorTemplateSet(this.m_curArmorSetFlags)
    if (set && set !== this.m_curArmorSet) {
      if (set.getArmorTemplate()) this.m_curArmor = G.TheArmorStore!.makeArmor(set.getArmorTemplate())
      else this.m_curArmor.clear()
      this.m_curDamageFX = set.getDamageFX()
      this.m_curArmorSet = set
    }
  }

  override estimateDamage(damageInfo: DamageInfoInput): number {
    this.validateArmorAndDamageFX()

    // Subdual damage can't affect you if you can't be subdued
    if (IsSubdualDamage(damageInfo.m_damageType) && !this.canBeSubdued()) return 0

    if (damageInfo.m_damageType === DamageType.DAMAGE_KILL_GARRISONED) {
      const contain = this.getObject()!.getContain()
      if (contain && contain.getContainCount() > 0 && contain.isGarrisonable() && !contain.isImmuneToClearBuildingAttacks()) return 1
      else return 0
    }

    if (!RTS.GENERALS && damageInfo.m_damageType === DamageType.DAMAGE_SNIPER) {
      // If we're a pathfinder shooting a stinger site under construction... don't. Special case code.
      if (this.getObject()!.isKindOf(KindOfType.KINDOF_STRUCTURE) && this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return 0
    }

    return this.m_curArmor.adjustDamage(damageInfo.m_damageType, damageInfo.m_amount)
  }

  doDamageFX(damageInfo: DamageInfo): void {
    let damageTypeToUse = damageInfo.in.m_damageType
    if (damageInfo.in.m_damageFXOverride !== DamageType.DAMAGE_UNRESISTABLE) {
      // Just the visual aspect of damage can be overridden in some cases.
      // Unresistable is the default to mean no override, as we are out of bits.
      damageTypeToUse = damageInfo.in.m_damageFXOverride
    }

    if (this.m_curDamageFX) {
      const now = G.TheGameLogic!.getFrame()
      if (damageTypeToUse === this.m_lastDamageFXDone && this.m_nextDamageFXTime > now) return
      const source = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID) // might be null, I guess
      this.m_lastDamageFXDone = damageTypeToUse
      this.m_nextDamageFXTime = (now + this.m_curDamageFX.getDamageFXThrottleTime(damageTypeToUse, source)) >>> 0
      this.m_curDamageFX.doDamageFX(damageTypeToUse, damageInfo.out.m_actualDamageDealt, source, this.getObject())
    }
  }

  override attemptDamage(damageInfo: DamageInfo | null): void {
    this.validateArmorAndDamageFX()

    // sanity
    if (damageInfo === null) return

    if (this.m_indestructible) return

    // initialize these, just in case we bail out early
    damageInfo.out.m_actualDamageDealt = 0
    damageInfo.out.m_actualDamageClipped = 0

    // we cannot damage again objects that are already dead
    const obj = this.getObject()!
    if (obj.isEffectivelyDead()) return
    if (isHeatOnWalls(obj, damageInfo.in)) return

    const damager = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID)
    if (damager) {
      // Store the template so later if the attacking object dies, we use script conditions to look at the
      // damager's template inside evaluateTeamAttackedByType or evaluateNameAttackedByType.
      damageInfo.in.m_sourceTemplate = damager.getTemplate()
    }

    let alreadyHandled = false
    let allowModifier = true
    let amount = this.m_curArmor.adjustDamage(damageInfo.in.m_damageType, damageInfo.in.m_amount)

    switch (damageInfo.in.m_damageType) {
      case DamageType.DAMAGE_HEALING: {
        // Healing and Damage are separate, so this shouldn't happen
        if (!damageInfo.in.m_kill) this.attemptHealing(damageInfo)
        return
      }

      case DamageType.DAMAGE_KILLPILOT: {
        // This type of damage doesn't actually damage the unit, but it does kill it's
        // pilot, in the case of a vehicle.
        if (obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
          // Handle special case for combat bike. We actually will kill the bike by
          // forcing the rider to leave the bike. That way the bike will automatically
          // scuttle and be unusable.
          const contain = obj.getContain()
          if (contain && contain.isRiderChangeContain()) {
            const ai = obj.getAI()!

            if (ai.isMoving()) {
              // Bike is moving, so just blow it up instead.
              if (damager) damager.scoreTheKill(obj)
              obj.kill()
            } else if (contain.getContainedItemsList()!.length) {
              // A bike without a rider crashes the original.

              // Removing the rider will scuttle the bike.
              const rider = contain.getContainedItemsList()![0]!
              ai.aiEvacuateInstantly(true, CommandSourceType.CMD_FROM_AI)

              // Kill the rider.
              if (damager) damager.scoreTheKill(rider)
              rider.kill()
            }
          } else {
            // Make it unmanned, so units can easily check the ability to "take control of it"
            obj.setDisabled(DisabledType.DISABLED_UNMANNED)
            G.TheGameLogic!.deselectObject(obj, PLAYERMASK_ALL, true)

            if (!RTS.GENERALS && obj.getAI()) obj.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)

            // Convert it to the neutral team so it renders gray giving visual representation that it is unmanned.
            obj.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
          }

          // We don't care which team sniped the vehicle... we use this information to flag whether or not
          // we captured a vehicle.
          G.ThePlayerList!.getNeutralPlayer()!.getAcademyStats()!.recordVehicleSniped()
        }
        alreadyHandled = true
        allowModifier = false
        break
      }

      case DamageType.DAMAGE_KILL_GARRISONED: {
        // This code is very misleading (but in a good way). One would think this is
        // an excellent place to add the hook to kill garrisoned troops. And that is
        // a correct assumption. Unfortunately, the vast majority of garrison slayings
        // are performed in DumbProjectileBehavior::projectileHandleCollision().
        const killsToMake = REAL_TO_INT_FLOOR(damageInfo.in.m_amount)
        const contain = obj.getContain()
        if (contain && contain.getContainCount() > 0 && contain.isGarrisonable() && !contain.isImmuneToClearBuildingAttacks()) {
          let numKilled = 0

          // garrisonable buildings subvert the normal process here.
          const items = contain.getContainedItemsList()
          if (items) {
            for (let it = 0; it < items.length && numKilled < killsToMake;) {
              const thingToKill = items[it]!
              if (!thingToKill.isEffectivelyDead()) {
                if (damager) damager.scoreTheKill(thingToKill)
                thingToKill.kill()
                ++numKilled
                thingToKill.getControllingPlayer()!.getAcademyStats()!.recordClearedGarrisonedBuilding()
              }
              // it++: who dies may leave the list at once, and then the one behind him stands in his place.
              const now = items.indexOf(thingToKill)
              if (now >= 0) it = now + 1
            }
          }
        }
        alreadyHandled = true
        allowModifier = false
        break
      }

      case DamageType.DAMAGE_STATUS: {
        // Damage amount is msec time we set the status given in damageStatusType
        const realFramesToStatusFor = ConvertDurationFromMsecsToFrames(amount)
        obj.doStatusDamage(damageInfo.in.m_damageStatusType, fround(REAL_TO_INT_CEIL(realFramesToStatusFor)))
        alreadyHandled = true
        allowModifier = false
        break
      }
    }

    if (IsSubdualDamage(damageInfo.in.m_damageType)) {
      if (!this.canBeSubdued()) return

      // A closed fault: whose health changes while he is disabled, as by a second life, stays disabled for ever. The original compares numbers that belong to different healths. A projectile has no such state.
      const wasSubdued = Pro.repairs && !obj.isKindOf(KindOfType.KINDOF_PROJECTILE) ? obj.isDisabledByType(DisabledType.DISABLED_SUBDUED) : this.isSubdued()
      this.internalAddSubdualDamage(amount)
      const nowSubdued = this.isSubdued()
      alreadyHandled = true
      allowModifier = false

      if (wasSubdued !== nowSubdued) this.onSubdualChange(nowSubdued)

      this.getObject()!.notifySubdualDamage(amount)
    }

    if (allowModifier) {
      if (damageInfo.in.m_damageType !== DamageType.DAMAGE_UNRESISTABLE) {
        // Apply the damage scalar (extra bonuses -- like strategy center defensive battle plan)
        // And remember not to adjust unresistable damage, just like the armor code can't.
        amount = fround(amount * this.m_damageScalar)
      }
    }

    // sanity check the damage value -- can't apply negative damage
    if (amount > 0 || damageInfo.in.m_kill) {
      const oldState = this.m_curDamageState

      // If the object is going to die, make sure we damage all remaining health.
      if (damageInfo.in.m_kill) amount = this.m_currentHealth

      if (!alreadyHandled) {
        // do the damage simplistic damage subtraction
        this.internalChangeHealth(-amount)
      }

      // record the actual damage done from this, and when it happened
      damageInfo.out.m_actualDamageDealt = amount
      damageInfo.out.m_actualDamageClipped = fround(this.m_prevHealth - this.m_currentHealth)

      // then copy the whole DamageInfo struct for easy lookup
      // (object pointer loses scope as soon as atteptdamage's caller ends)
      // m_lastDamageTimestamp is initialized to FFFFFFFFFF, so doing a < compare is problematic.
      if (this.m_lastDamageTimestamp !== G.TheGameLogic!.getFrame() && this.m_lastDamageTimestamp !== (G.TheGameLogic!.getFrame() - 1) >>> 0) {
        this.m_lastDamageInfo.set(damageInfo)
        this.m_lastDamageCleared = false
        this.m_lastDamageTimestamp = G.TheGameLogic!.getFrame()
      } else {
        // Multiple damages applied in one/next frame. We prefer the one that tells who the attacker is.
        const srcObj1 = G.TheGameLogic!.findObjectByID(this.m_lastDamageInfo.in.m_sourceID)
        const srcObj2 = G.TheGameLogic!.findObjectByID(damageInfo.in.m_sourceID)
        if (srcObj2) {
          if (srcObj1) {
            if (srcObj2.isKindOf(KindOfType.KINDOF_VEHICLE) || srcObj2.isKindOf(KindOfType.KINDOF_INFANTRY) || srcObj2.isFactionStructure()) {
              this.m_lastDamageInfo.set(damageInfo)
              this.m_lastDamageCleared = false
              this.m_lastDamageTimestamp = G.TheGameLogic!.getFrame()
            }
          } else {
            this.m_lastDamageInfo.set(damageInfo)
            this.m_lastDamageCleared = false
            this.m_lastDamageTimestamp = G.TheGameLogic!.getFrame()
          }
        } else {
          // no change.
        }
      }

      // Notify the player that they have been attacked by this player
      if (this.m_lastDamageInfo.in.m_sourceID !== ObjectID.INVALID_ID) {
        const srcObj = G.TheGameLogic!.findObjectByID(this.m_lastDamageInfo.in.m_sourceID)
        if (srcObj) {
          const srcPlayer = srcObj.getControllingPlayer()!
          obj.getControllingPlayer()!.setAttackedBy(srcPlayer.getPlayerIndex())
        }
      }

      // if our health has gone down then do run the damage module callback
      if (this.m_currentHealth < this.m_prevHealth) {
        for (const m of obj.getBehaviorModules()) {
          const d = m.getDamage()
          if (!d) continue

          d.onDamage(damageInfo)
        }
      }

      if (this.m_curDamageState !== oldState) {
        for (const m of obj.getBehaviorModules()) {
          const d = m.getDamage()
          if (!d) continue

          d.onBodyDamageStateChange(damageInfo, oldState, this.m_curDamageState)
        }

        if (this.m_curDamageState === BodyDamageType.BODY_DAMAGED) {
          const damaged = obj.getTemplate()!.getSoundOnDamaged()!.clone()
          damaged.setObjectID(obj.getID())
          G.TheAudio!.addAudioEvent(damaged)
        } else if (this.m_curDamageState === BodyDamageType.BODY_REALLYDAMAGED) {
          const reallyDamaged = obj.getTemplate()!.getSoundOnReallyDamaged()!.clone()
          reallyDamaged.setObjectID(obj.getID())
          G.TheAudio!.addAudioEvent(reallyDamaged)
        }
      }

      // Should we play our fear sound?
      if (
        fround(this.m_prevHealth / this.m_maxHealth) > YELLOW_DAMAGE_PERCENT &&
        fround(this.m_currentHealth / this.m_maxHealth) < YELLOW_DAMAGE_PERCENT &&
        this.m_currentHealth > 0
      ) {
        // 25% chance to play
        if (GameLogicRandomValue(0, 99) < 25) {
          const fearSound = obj.getTemplate()!.getVoiceFear()!.clone()
          fearSound.setPosition(obj.getPosition())
          fearSound.setPlayerIndex(obj.getControllingPlayer()!.getPlayerIndex())
          G.TheAudio!.addAudioEvent(fearSound)
        }
      }

      // check to see if we died
      if (this.m_currentHealth <= 0 && this.m_prevHealth > 0) {
        // Give our killer credit for killing us, if there is one.
        if (damager) damager.scoreTheKill(obj)
        if (damager && damageInfo.in.m_damageType === DamageType.DAMAGE_CRUSH && isParkedCar(obj)) markStory(damager, TOLD.CRUSHED)

        obj.onDie(damageInfo)
      }
    }

    this.doDamageFX(damageInfo)

    // Damaged repulsable civilians scare (repulse) other civs.
    if (G.TheAI!.getAiData()!.m_enableRepulsors) {
      if (obj.isKindOf(KindOfType.KINDOF_CAN_BE_REPULSED)) obj.setStatus(REPULSOR)
    }

    // Retaliate, even if I'm dead -- we'll still get my nearby friends to get revenge!!!
    // Also only retaliate if we're controlled by a human player and the thing that attacked me
    // is an enemy.
    const controllingPlayer = obj.getControllingPlayer()
    if (controllingPlayer && controllingPlayer.isLogicalRetaliationModeEnabled() && controllingPlayer.getPlayerType() === PlayerType.PLAYER_HUMAN) {
      if (this.shouldRetaliateAgainstAggressor(obj, damager)) {
        const f1 = new PartitionFilterPlayerAffiliation(controllingPlayer, AllowPlayerRelationship.ALLOW_ALLIES, true)
        const filters = [f1, new PartitionFilterOnMap()]

        const distance = fround(G.TheAI!.getAiData()!.m_retaliateFriendsRadius + obj.getGeometryInfo().getBoundingCircleRadius())
        const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
          obj.getPosition(), distance, DistanceCalculationType.FROM_CENTER_2D, filters, IterOrderType.ITER_FASTEST)!
        for (let them = iter.first(); them; them = iter.next()) {
          if (!this.shouldRetaliate(them)) continue
          const ai = them.getAI()
          if (ai === null) continue
          // If we have AI and we're mobile, then assist!
          if (!them.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
            // But only if we can attack it!
            const result = them.getAbleToAttackSpecificObject(AbleToAttackType.ATTACK_NEW_TARGET, damager, CommandSourceType.CMD_FROM_AI)
            if (result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING || result === CanAttackResult.ATTACKRESULT_POSSIBLE) {
              ai.aiGuardRetaliate(damager, them.getPosition(), NO_MAX_SHOTS_LIMIT, CommandSourceType.CMD_FROM_AI)
            }
          }
        }
        iter.destroy()
      }
    }
  }

  /**
   * This considers whether obj should invoke his friends to retaliate against damager.
   * Note that obj could be a structure, so we don't actually check whether obj will retaliate, as in many cases he wouldn't.
   */
  shouldRetaliateAgainstAggressor(obj: Object, damager: Object | null): boolean {
    if (damager === null) return false
    if (damager.isAirborneTarget()) return false // Don't retaliate against aircraft.
    if (damager.getRelationship(obj) !== Relationship.ENEMIES) return false // only retaliate against enemies.
    const distSqr = G.ThePartitionManager!.getDistanceSquared(obj, damager, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
    if (distSqr > sqr(G.TheAI!.getAiData()!.m_maxRetaliateDistance)) return false
    // Only human players retaliate.
    if (obj.getControllingPlayer()!.getPlayerType() !== PlayerType.PLAYER_HUMAN) return false
    // Drones never retaliate.
    if (obj.isKindOf(KindOfType.KINDOF_DRONE)) return false
    return true
  }

  shouldRetaliate(obj: Object): boolean {
    // Cannot retaliate objects dont.
    if (obj.isKindOf(KindOfType.KINDOF_CANNOT_RETALIATE)) return false
    if (obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) return false
    // Drones never retaliate.
    if (obj.isKindOf(KindOfType.KINDOF_DRONE)) return false
    // Any unit that isn't idle won't retaliate.
    if (obj.getAI()) {
      if (!obj.getAI()!.isIdle()) return false
    } else return false // Non-ai can't retaliate.
    // Stealthed units don't retaliate unless they're detected.
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) return false
    // If we're using an ability, don't stop.
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY)) return false
    return true
  }

  override attemptHealing(damageInfo: DamageInfo | null): void {
    this.validateArmorAndDamageFX()

    // sanity
    if (damageInfo === null) return

    if (damageInfo.in.m_damageType !== DamageType.DAMAGE_HEALING) {
      // Healing and Damage are separate, so this shouldn't happen
      this.attemptDamage(damageInfo)
      return
    }

    const obj = this.getObject()!

    // sorry, once yer dead, yer dead.
    // Special case for bridges, cause the system now things they're dead
    if (!obj.isKindOf(KindOfType.KINDOF_BRIDGE) && !obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER) && obj.isEffectivelyDead()) return

    // initialize these, just in case we bail out early
    damageInfo.out.m_actualDamageDealt = 0
    damageInfo.out.m_actualDamageClipped = 0

    const amount = this.m_curArmor.adjustDamage(damageInfo.in.m_damageType, damageInfo.in.m_amount)

    // sanity check the damage value -- can't apply negative healing
    if (amount > 0) {
      const oldState = this.m_curDamageState

      // do the damage simplistic damage ADDITION
      this.internalChangeHealth(amount)

      // record the actual damage done from this, and when it happened
      damageInfo.out.m_actualDamageDealt = amount
      damageInfo.out.m_actualDamageClipped = fround(this.m_prevHealth - this.m_currentHealth)

      // then copy the whole DamageInfo struct for easy lookup
      // (object pointer loses scope as soon as atteptdamage's caller ends)
      this.m_lastDamageInfo.set(damageInfo)
      this.m_lastDamageCleared = false
      if (!Pro.repairs) this.m_lastDamageTimestamp = G.TheGameLogic!.getFrame() // A closed fault: who is healed while he is shot at stays hidden.
      this.m_lastHealingTimestamp = G.TheGameLogic!.getFrame()

      // if our health has gone UP then do run the damage module callback
      if (this.m_currentHealth > this.m_prevHealth) {
        for (const m of obj.getBehaviorModules()) {
          const d = m.getDamage()
          if (!d) continue

          d.onHealing(damageInfo)
        }
      }

      if (this.m_curDamageState !== oldState) {
        for (const m of obj.getBehaviorModules()) {
          const d = m.getDamage()
          if (!d) continue

          d.onBodyDamageStateChange(damageInfo, oldState, this.m_curDamageState)
        }
      }
    }

    this.doDamageFX(damageInfo)
  }

  /** Simple setting of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death". */
  override setInitialHealth(initialPercent: number): void {
    // save the current health as the previous health
    this.m_prevHealth = this.m_currentHealth

    const factor = fround(fround(initialPercent) / 100)
    const newHealth = fround(factor * this.m_initialHealth)

    // change the health to the requested percentage.
    this.internalChangeHealth(fround(newHealth - this.m_currentHealth))
  }

  /** Simple setting of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death". */
  override setMaxHealth(maxHealth: number, healthChangeType: MaxHealthChangeType = MaxHealthChangeType.SAME_CURRENTHEALTH): void {
    const prevMaxHealth = this.m_maxHealth
    this.m_maxHealth = maxHealth
    this.m_initialHealth = maxHealth

    switch (healthChangeType) {
      case MaxHealthChangeType.PRESERVE_RATIO: {
        // 400/500 (80%) + 100 becomes 480/600 (80%)
        // 200/500 (40%) - 100 becomes 160/400 (40%)
        const ratio = fround(this.m_currentHealth / prevMaxHealth)
        const newHealth = fround(maxHealth * ratio)
        this.internalChangeHealth(fround(newHealth - this.m_currentHealth))
        break
      }
      case MaxHealthChangeType.ADD_CURRENT_HEALTH_TOO: {
        // Add the same amount that we are adding to the max health.
        // This could kill you if max health is reduced (if we ever have that ability to add buffer health like in D&D)
        // 400/500 (80%) + 100 becomes 500/600 (83%)
        // 200/500 (40%) - 100 becomes 100/400 (25%)
        this.internalChangeHealth(fround(maxHealth - prevMaxHealth))
        break
      }
      case MaxHealthChangeType.SAME_CURRENTHEALTH:
        // do nothing
        break

      case MaxHealthChangeType.FULLY_HEAL: {
        // Set current to the new Max.
        // 400/500 (80%) + 100 becomes 600/600 (100%)
        // 200/500 (40%) - 100 becomes 400/400 (100%)
        this.internalChangeHealth(fround(this.m_maxHealth - this.m_currentHealth))
        break
      }
    }

    //
    // when max health is getting clipped to a lower value, if our current health
    // value is now outside of the max health range we will set it back down to the
    // new cap.  Note that we are *NOT* going through any healing or damage methods here
    // and are doing a direct set
    //
    if (this.m_currentHealth > maxHealth) this.internalChangeHealth(fround(maxHealth - this.m_currentHealth))
  }

  /** Given the current damage state of the object, evaluate the visual model conditions that have a visual impact on the object */
  override evaluateVisualCondition(): void {
    const draw = this.getObject()!.getDrawable()
    if (draw) draw.reactToBodyDamageStateChange(this.m_curDamageState)

    //
    // destroy any particle systems that were attached to our body for the old state
    // and create new particle systems for the new state
    //
    this.updateBodyParticleSystems()
  }

  /**
   * Create up to maxSystems particle systems of type particleSystemName and attach to bones specified by the bone base name. If there are more bones than maxSystems
   * then the bones will be randomly selected
   */
  createParticleSystems(boneBaseName: string, systemTemplate: ParticleSystemTemplate | null, maxSystems: number): void {
    const us = this.getObject()!

    // sanity
    if (systemTemplate === null) return

    // get the bones
    const numBones = us.getMultiLogicalBonePosition(boneBaseName, MAX_BONES, bonePositions, null, false)

    // if no bones found nothing else to do
    if (numBones === 0) return

    //
    // if we don't have enough bones to go up to maxSystems, we will change maxSystems to be
    // the number of bones we actually have (we don't want systems doubling up on bones)
    //
    if (numBones < maxSystems) maxSystems = numBones

    //
    // create an array that we'll use to mark which bone positions have already been used,
    // this is necessary when we have more bones than particle systems we're going to
    // create, in which case we place the particle systems at random bone locations
    // but don't want to repeat any
    //
    usedBoneIndices.fill(false)

    // create the particle systems
    let pos: Coord3D | null = null
    for (let i = 0; i < maxSystems; ++i) {
      // pick a bone index to place this particle system at
      const boneIndex = GameClientRandomValue(0, maxSystems - i - 1)

      // find the actual bone location to use and mark that bone index as used
      let count = 0
      for (let j = 0; j < numBones; j++) {
        // ignore bone positions that have already been used
        if (usedBoneIndices[j]) continue

        // this spot is available, if count == boneIndex then use this index
        if (count === boneIndex) {
          pos = bonePositions[j]!
          usedBoneIndices[j] = true
          break
        } else {
          // we won't use this index, increment count until we find a suitable index to use
          ++count
        }
      }

      // create particle system here
      const particleSystem = G.TheParticleSystemManager!.createParticleSystem(systemTemplate)
      if (particleSystem) {
        // set the position of the particle system in local object space
        particleSystem.setPosition(pos)

        // attach particle system to object
        particleSystem.attachToObject(us)

        this.keepParticleSystem(particleSystem)
      }
    }
  }
  /** create a new body particle system entry and keep this particle system in it */
  keepParticleSystem(particleSystem: ParticleSystem): void {
    const newEntry = new BodyParticleSystem()
    newEntry.m_particleSystemID = particleSystem.getSystemID()
    newEntry.m_next = this.m_particleSystems
    this.m_particleSystems = newEntry
  }
  /** Not in the C++: whether it is one of those that a hurt body has by itself, and not known to it. Rust writes its saved games without that list. */
  hasLost(particleSystem: ParticleSystem): boolean {
    ActiveBodyFile.templates ??= findTemplates()
    if (!globalThis.Object.values(ActiveBodyFile.templates).includes(particleSystem.getTemplate())) return false
    for (let entry = this.m_particleSystems; entry; entry = entry.m_next) if (entry.m_particleSystemID === particleSystem.getSystemID()) return false
    return true
  }

  /** Delete all the body particle systems */
  deleteAllParticleSystems(): void {
    while (this.m_particleSystems) {
      // get this particle system
      const particleSystem = G.TheParticleSystemManager!.findParticleSystem(this.m_particleSystems.m_particleSystemID)
      if (particleSystem) particleSystem.destroy_ParticleSystem()

      // get next system in the body
      const nextBodySystem: BodyParticleSystem | null = this.m_particleSystems.m_next

      // destroy this entry
      this.m_particleSystems.destroy()

      // set the body systems head to the next
      this.m_particleSystems = nextBodySystem
    }
  }

  /** This function is called on state changes only. Body Type or Aflameness. */
  override updateBodyParticleSystems(): void {
    const { fireSmallTemplate, fireMediumTemplate, fireLargeTemplate, smokeSmallTemplate, smokeMediumTemplate, smokeLargeTemplate, aflameTemplate } = (ActiveBodyFile.templates ??= findTemplates())
    const data = G.TheWritableGlobalData!
    let countModifier: number
    let fireSmall: ParticleSystemTemplate | null
    let fireMedium: ParticleSystemTemplate | null
    let fireLarge: ParticleSystemTemplate | null
    let smokeSmall: ParticleSystemTemplate | null
    let smokeMedium: ParticleSystemTemplate | null
    let smokeLarge: ParticleSystemTemplate | null

    //
    // when we're aflame, we use a slightly different set of particle systems that are
    // auto created that lends itself to more fire and bigger fire
    //
    if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_AFLAME)) {
      fireSmall = fireMediumTemplate // small fire becomes medium fire
      fireMedium = fireLargeTemplate // medium fire becomes large fire
      fireLarge = fireLargeTemplate // large fire stays large
      smokeSmall = fireSmallTemplate // small smoke becomes small fire
      smokeMedium = fireSmallTemplate // medium smoke becomes small fire
      smokeLarge = fireSmallTemplate // large smoke becomes small fire

      // we get to make more of them all too
      countModifier = 2
    } else {
      // use regular templates
      fireSmall = fireSmallTemplate
      fireMedium = fireMediumTemplate
      fireLarge = fireLargeTemplate
      smokeSmall = smokeSmallTemplate
      smokeMedium = smokeMediumTemplate
      smokeLarge = smokeLargeTemplate

      // we make just the normal amount of these
      countModifier = 1
    }

    //
    // remove any particle systems we have currently in the list in favor of any new ones
    // that we're going to autopopulate ourselves with
    //
    this.deleteAllParticleSystems()

    //
    // create particle systems for the new body state
    //

    // small fire bones
    this.createParticleSystems(data.m_autoFireParticleSmallPrefix, fireSmall, Math.imul(data.m_autoFireParticleSmallMax, countModifier))

    // medium fire bones
    this.createParticleSystems(data.m_autoFireParticleMediumPrefix, fireMedium, Math.imul(data.m_autoFireParticleMediumMax, countModifier))

    // large fire bones
    this.createParticleSystems(data.m_autoFireParticleLargePrefix, fireLarge, Math.imul(data.m_autoFireParticleLargeMax, countModifier))

    // small smoke bones
    this.createParticleSystems(data.m_autoSmokeParticleSmallPrefix, smokeSmall, Math.imul(data.m_autoSmokeParticleSmallMax, countModifier))

    // medium smoke bones
    this.createParticleSystems(data.m_autoSmokeParticleMediumPrefix, smokeMedium, Math.imul(data.m_autoSmokeParticleMediumMax, countModifier))

    // large smoke bones
    this.createParticleSystems(data.m_autoSmokeParticleLargePrefix, smokeLarge, Math.imul(data.m_autoSmokeParticleLargeMax, countModifier))

    // actively on fire
    if (this.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_AFLAME)) {
      this.createParticleSystems(data.m_autoAflameParticlePrefix, aflameTemplate, Math.imul(data.m_autoAflameParticleMax, countModifier))
    }
  }

  /**
   * Simple changing of the health value, it does *NOT* track any transition states for the event of "damage" or the event of "death". If you with to kill an object and give
   * these modules a chance to react to that event use the proper damage method calls.
   * No game logic should go in here. This is the low level math and flag maintenance. Game stuff goes in attemptDamage and attemptHealing.
   */
  override internalChangeHealth(delta: number): void {
    // save the current health as the previous health
    this.m_prevHealth = this.m_currentHealth

    // change the health by the delta, it can be positive or negative
    this.m_currentHealth = fround(this.m_currentHealth + delta)

    // high end cap
    const maxHealth = this.m_maxHealth
    if (this.m_currentHealth > maxHealth) this.m_currentHealth = maxHealth

    // low end cap
    const lowEndCap = 0 // low end cap for health, don't go below this
    if (this.m_currentHealth < lowEndCap) this.m_currentHealth = lowEndCap

    // recalc the damage state
    const oldState = this.m_curDamageState
    this.setCorrectDamageState()

    // if our state has changed
    if (this.m_curDamageState !== oldState) {
      //
      // show a visual change in the model for the damage state, we do not show visual changes
      // for damage states when things are under construction because we just don't have
      // all the art states for that during buildup animation
      //
      if (!this.getObject()!.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) this.evaluateVisualCondition()
    }

    // mark the bit according to our health. (if our AI is dead but our health improves, it will
    // still re-flag this bit in the AIDeadState every frame.)
    this.getObject()!.setEffectivelyDead(this.m_currentHealth <= 0)
  }

  internalAddSubdualDamage(delta: number): void {
    const data = this.getActiveBodyModuleData()
    let cap = data.m_subdualDamageCap
    // A closed fault: who has more health by his rank than the cap is never disabled. The cap grows with the health then.
    if (Pro.repairs && cap > data.m_maxHealth && cap <= this.m_maxHealth) cap = fround(fround(cap * this.m_maxHealth) / data.m_maxHealth)

    this.m_currentSubdualDamage = fround(this.m_currentSubdualDamage + delta)
    this.m_currentSubdualDamage = this.m_currentSubdualDamage < cap ? this.m_currentSubdualDamage : cap
    // A closed fault: what heals faster than it is disabled goes below 0, and is safe for as long as it takes to come up again.
    if (Pro.repairs && this.m_currentSubdualDamage < 0) this.m_currentSubdualDamage = 0
  }

  /** Any body with subdue listings can be subdued. */
  canBeSubdued(): boolean { return this.getActiveBodyModuleData().m_subdualDamageCap > 0 }

  /** Override this if you want a totally different effect than DISABLED_SUBDUED */
  onSubdualChange(isNowSubdued: boolean): void {
    if (!this.getObject()!.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      const me = this.getObject()!

      if (isNowSubdued) {
        me.setDisabled(DisabledType.DISABLED_SUBDUED)

        const contain = me.getContain()
        if (contain) contain.orderAllPassengersToIdle(CommandSourceType.CMD_FROM_AI)
      } else {
        me.clearDisabled(DisabledType.DISABLED_SUBDUED)

        if (me.isKindOf(KindOfType.KINDOF_FS_INTERNET_CENTER)) {
          // Any unit inside an internet center is a hacker! Order
          // them to start hacking again.
          const contain = me.getContain()
          if (contain) contain.orderAllPassengersToHackInternet(CommandSourceType.CMD_FROM_AI)
        }
      }
    } else if (isNowSubdued) {
      // There is no coming back from being jammed, and projectiles can't even heal, but this makes it clear.
      const pui = this.getObject()!.getProjectileUpdateInterface()
      if (pui) pui.projectileNowJammed()
    }
  }

  isSubdued(): boolean { return this.m_maxHealth <= this.m_currentSubdualDamage }
  override getHealth(): number { return this.m_currentHealth }
  override getDamageState(): BodyDamageType { return this.m_curDamageState }
  override getMaxHealth(): number { return this.m_maxHealth }
  override getSubdualDamageHealRate(): number { return this.getActiveBodyModuleData().m_subdualDamageHealRate }
  override getSubdualDamageHealAmount(): number { return this.getActiveBodyModuleData().m_subdualDamageHealAmount }
  override hasAnySubdualDamage(): boolean { return this.m_currentSubdualDamage > 0 }
  override getInitialHealth(): number { return this.m_initialHealth }

  override getCurrentSubdualDamageAmount(): number { return this.m_currentSubdualDamage }

  override getLastDamageInfo(): DamageInfo | null { return this.m_lastDamageInfo }
  override getLastDamageTimestamp(): number { return this.m_lastDamageTimestamp }
  override getLastHealingTimestamp(): number { return this.m_lastHealingTimestamp }
  override getClearableLastAttacker(): ObjectID { return this.m_lastDamageCleared ? ObjectID.INVALID_ID : this.m_lastDamageInfo.in.m_sourceID }
  override clearLastAttacker(): void { this.m_lastDamageCleared = true }

  override setArmorSetFlag(ast: ArmorSetType): void { this.m_curArmorSetFlags.set(ast, 1) }
  override clearArmorSetFlag(ast: ArmorSetType): void { this.m_curArmorSetFlags.set(ast, 0) }
  override testArmorSetFlag(ast: ArmorSetType): boolean { return this.m_curArmorSetFlags.test(ast) }

  override getFrontCrushed(): boolean { return this.m_frontCrushed }
  override getBackCrushed(): boolean { return this.m_backCrushed }

  override setFrontCrushed(v: boolean): void { this.m_frontCrushed = v }
  override setBackCrushed(v: boolean): void { this.m_backCrushed = v }

  override getPreviousHealth(): number { return this.m_prevHealth }

  override isIndestructible(): boolean { return this.m_indestructible }

  /** Set or unset the overridable indestructible flag in the body */
  override setIndestructible(indestructible: boolean): void {
    this.m_indestructible = indestructible

    // for bridges, we mirror this state on its towers
    const us = this.getObject()!
    if (us.isKindOf(KindOfType.KINDOF_BRIDGE)) {
      const bbi = BridgeBehavior.getBridgeBehaviorInterfaceFromObject(us)
      if (bbi) {
        for (let i = 0; i < BridgeTowerType.BRIDGE_MAX_TOWERS; ++i) {
          const tower = G.TheGameLogic!.findObjectByID(bbi.getTowerID(i as BridgeTowerType))
          if (tower) {
            const body = tower.getBodyModule()

            if (body) body.setIndestructible(indestructible)
          }
        }
      }
    }
  }

  override onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback = true): void {
    if (oldLevel === newLevel) return

    if (oldLevel < newLevel) {
      if (provideFeedback) {
        const veterancyChanged = new AudioEventRTS()
        switch (newLevel) {
          case VeterancyLevel.LEVEL_VETERAN:
            veterancyChanged.set(this.getObject()!.getTemplate()!.getSoundPromotedVeteran()!)
            break
          case VeterancyLevel.LEVEL_ELITE:
            veterancyChanged.set(this.getObject()!.getTemplate()!.getSoundPromotedElite()!)
            break
          case VeterancyLevel.LEVEL_HEROIC:
            veterancyChanged.set(this.getObject()!.getTemplate()!.getSoundPromotedHero()!)
            break
        }

        veterancyChanged.setObjectID(this.getObject()!.getID())
        G.TheAudio!.addAudioEvent(veterancyChanged)
      }

      // Also mark the UI dirty -- incase the object is selected or contained.
      const obj = this.getObject()!
      const draw = G.TheInGameUI!.getFirstSelectedDrawable()
      if (draw) {
        const checkOwner = draw.getObject()
        if (checkOwner === obj) {
          // Our selected object has been promoted!
          G.TheControlBar!.markUIDirty()
        } else {
          const containedBy = obj.getContainedBy()
          if (containedBy && G.TheInGameUI!.getSelectCount() === 1) {
            const checkOwner = draw.getObject()
            if (checkOwner === containedBy) {
              // But only if the contained by object is containing me!
              G.TheControlBar!.markUIDirty()
            }
          }
        }
      }
    }

    const oldBonus = G.TheWritableGlobalData!.m_healthBonus[oldLevel]!
    const newBonus = G.TheWritableGlobalData!.m_healthBonus[newLevel]!
    const mult = fround(newBonus / oldBonus)

    // change the max
    this.setMaxHealth(fround(this.m_maxHealth * mult), MaxHealthChangeType.PRESERVE_RATIO)

    switch (newLevel) {
      case VeterancyLevel.LEVEL_REGULAR:
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_VETERAN)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_ELITE)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_HERO)
        break
      case VeterancyLevel.LEVEL_VETERAN:
        this.setArmorSetFlag(ArmorSetType.ARMORSET_VETERAN)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_ELITE)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_HERO)
        break
      case VeterancyLevel.LEVEL_ELITE:
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_VETERAN)
        this.setArmorSetFlag(ArmorSetType.ARMORSET_ELITE)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_HERO)
        break
      case VeterancyLevel.LEVEL_HEROIC:
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_VETERAN)
        this.clearArmorSetFlag(ArmorSetType.ARMORSET_ELITE)
        this.setArmorSetFlag(ArmorSetType.ARMORSET_HERO)
        break
    }
  }

  override setAflame(setting: boolean): void {
    //
    // All this does now is act like a major body state change. It is called after Aflame has been
    // set or cleared as an Object Status
    //
    this.updateBodyParticleSystems()
  }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer.xferReal(refTo(this, 'm_currentHealth'))

    if (!RTS.GENERALS) xfer.xferReal(refTo(this, 'm_currentSubdualDamage'))

    xfer.xferReal(refTo(this, 'm_prevHealth'))

    xfer.xferReal(refTo(this, 'm_maxHealth'))

    xfer.xferReal(refTo(this, 'm_initialHealth'))

    xfer.xferUser_Ref(refTo(this, 'm_curDamageState'), XferType.Enum)

    xfer.xferUnsignedInt(refTo(this, 'm_nextDamageFXTime'))

    xfer.xferUser_Ref(refTo(this, 'm_lastDamageFXDone'), XferType.Enum)

    xfer.xferSnapshot(this.m_lastDamageInfo)

    xfer.xferUnsignedInt(refTo(this, 'm_lastDamageTimestamp'))

    xfer.xferUnsignedInt(refTo(this, 'm_lastHealingTimestamp'))

    xfer.xferBool(refTo(this, 'm_frontCrushed'))

    xfer.xferBool(refTo(this, 'm_backCrushed'))

    xfer.xferBool(refTo(this, 'm_lastDamageCleared'))

    xfer.xferBool(refTo(this, 'm_indestructible'))

    // particle system count
    const particleSystemCount = ref(0)
    for (let system = this.m_particleSystems; system; system = system.m_next) particleSystemCount.value = (particleSystemCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(particleSystemCount)

    // particle systems
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // walk the particle systems
      for (let system = this.m_particleSystems; system; system = system.m_next) {
        // write particle system ID
        xfer.xferUser_Ref(refTo(system, 'm_particleSystemID'), XferType.Enum)
      }
    } else {
      const particleSystemID = ref<number>(ParticleSystemID.INVALID_PARTICLE_SYSTEM_ID)

      // the list should be empty at this time
      if (this.m_particleSystems !== null) throw new Error('SC_INVALID_DATA: ActiveBody::xfer - m_particleSystems should be empty, but is not')

      // read all data elements
      for (let i = 0; i < particleSystemCount.value; ++i) {
        // read particle system ID
        xfer.xferUser_Ref(particleSystemID, XferType.Enum)

        // allocate entry and add to list
        const newEntry = new BodyParticleSystem()
        newEntry.m_particleSystemID = particleSystemID.value
        newEntry.m_next = this.m_particleSystems // the list will be reversed, but we don't care
        this.m_particleSystems = newEntry
      }
    }

    // armor set flags
    this.m_curArmorSetFlags.xfer(xfer)
  }
}
