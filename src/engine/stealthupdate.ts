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

// Translated to TypeScript and changed: StealthUpdate.cpp and StealthUpdate.h.

import {
  AudioEventRTS, CommandSourceType, Coord3D, DamageType, type DisabledMaskType, DisabledType, DistanceCalculationType, Eva, EvaMessage, FOREVER, FXList, type FieldParse, G,
  GameClientRandomValueReal, GameLogicRandomValue, INI, type INIFieldParseProc, KindOfType, MAKE_DISABLED_MASK, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module,
  type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectScriptStatusBit, ObjectStatusMaskType, ObjectStatusTypes, PI, type Player, type Ref, Relationship,
  STEALTH_NOT_WHILE_ATTACKING, STEALTH_NOT_WHILE_FIRING_PRIMARY, STEALTH_NOT_WHILE_FIRING_SECONDARY, STEALTH_NOT_WHILE_FIRING_TERTIARY, STEALTH_NOT_WHILE_FIRING_WEAPON,
  STEALTH_NOT_WHILE_MOVING, STEALTH_NOT_WHILE_RIDERS_ATTACKING, STEALTH_NOT_WHILE_TAKING_DAMAGE, STEALTH_NOT_WHILE_USING_ABILITY, STEALTH_ONLY_WITH_BLACK_MARKET, Sin,
  StaticNameKey, StealthLookType, TheStealthLevelNames, type Thing, type ThingTemplate, TimeOfDay, UpdateModule, UpdateModuleData, UpdateSleepTime, WeaponSlotType, type Xfer,
  XferMode, ref, refTo, RTS, Pro, DISABLEDMASK_ALL,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('StealthUpdate')

const { OBJECT_STATUS_CAN_STEALTH, OBJECT_STATUS_STEALTHED, OBJECT_STATUS_DETECTED, OBJECT_STATUS_DISGUISED, OBJECT_STATUS_IS_FIRING_WEAPON, OBJECT_STATUS_IS_USING_ABILITY } = ObjectStatusTypes
const { UPDATE_SLEEP_NONE, UPDATE_SLEEP_FOREVER } = UpdateSleepTime

const CAN_STEALTH = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_CAN_STEALTH)
const CAN_STEALTH_AND_STEALTHED = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_CAN_STEALTH, OBJECT_STATUS_STEALTHED)
const STEALTHED = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_STEALTHED)
const DETECTED = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_DETECTED)
const DISGUISED = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_DISGUISED)
const HELD = MAKE_DISABLED_MASK(DisabledType.DISABLED_HELD)

/** Of setWakeupIfInRange. */
const srcpos = new Coord3D()

/** Eva is loaded after this file. */
const parseEvaMessageFromIni: INIFieldParseProc = (ini, instance, store, userData) => Eva.parseEvaMessageFromIni(ini, instance, store, userData)

const dataFieldParse: readonly FieldParse<StealthUpdateModuleData>[] = [
  ['StealthDelay', INI.parseDurationUnsignedInt, null, 'm_stealthDelay'],
  ['MoveThresholdSpeed', INI.parseVelocityReal, null, 'm_stealthSpeed'],
  ['StealthForbiddenConditions', INI.parseBitString32, TheStealthLevelNames, 'm_stealthLevel'],
  ['HintDetectableConditions', ObjectStatusMaskType.parseFromINI, null, 'm_hintDetectableStates'],
  ['RequiredStatus', ObjectStatusMaskType.parseFromINI, null, 'm_requiredStatus'],
  ['ForbiddenStatus', ObjectStatusMaskType.parseFromINI, null, 'm_forbiddenStatus'],
  ['FriendlyOpacityMin', INI.parsePercentToReal, null, 'm_friendlyOpacityMin'],
  ['FriendlyOpacityMax', INI.parsePercentToReal, null, 'm_friendlyOpacityMax'],
  ['PulseFrequency', INI.parseDurationUnsignedInt, null, 'm_pulseFrames'],
  ['DisguisesAsTeam', INI.parseBool, null, 'm_teamDisguised'],
  ['RevealDistanceFromTarget', INI.parseReal, null, 'm_revealDistanceFromTarget'],
  ['OrderIdleEnemiesToAttackMeUponReveal', INI.parseBool, null, 'm_orderIdleEnemiesToAttackMeUponReveal'],
  ['DisguiseFX', INI.parseFXList, null, 'm_disguiseFX'],
  ['DisguiseRevealFX', INI.parseFXList, null, 'm_disguiseRevealFX'],
  ['DisguiseTransitionTime', INI.parseDurationUnsignedInt, null, 'm_disguiseTransitionFrames'],
  ['DisguiseRevealTransitionTime', INI.parseDurationUnsignedInt, null, 'm_disguiseRevealTransitionFrames'],
  ['InnateStealth', INI.parseBool, null, 'm_innateStealth'],
  ['UseRiderStealth', INI.parseBool, null, 'm_useRiderStealth'],
  ['EnemyDetectionEvaEvent', parseEvaMessageFromIni, null, 'm_enemyDetectionEvaEvent'],
  ['OwnDetectionEvaEvent', parseEvaMessageFromIni, null, 'm_ownDetectionEvaEvent'],
  ['BlackMarketCheckDelay', INI.parseDurationUnsignedInt, null, 'm_blackMarketCheckFrames'],
  ['GrantedBySpecialPower', INI.parseBool, null, 'm_grantedBySpecialPower'],
  [null, null, null, 0],
]

export class StealthUpdateModuleData extends UpdateModuleData {
  m_hintDetectableStates = new ObjectStatusMaskType()
  m_requiredStatus = new ObjectStatusMaskType()
  m_forbiddenStatus = new ObjectStatusMaskType()
  m_disguiseRevealFX: FXList | null = null
  m_disguiseFX: FXList | null = null
  m_stealthSpeed = 0
  m_friendlyOpacityMin = 0.5
  m_friendlyOpacityMax = 1
  m_revealDistanceFromTarget = 0
  m_disguiseTransitionFrames = 0
  m_disguiseRevealTransitionFrames = 0
  m_pulseFrames = 30
  m_stealthDelay = 0xffffffff
  m_stealthLevel = 0
  m_blackMarketCheckFrames = 0
  m_enemyDetectionEvaEvent: EvaMessage = EvaMessage.EVA_Invalid
  m_ownDetectionEvaEvent: EvaMessage = EvaMessage.EVA_Invalid
  m_innateStealth = true
  m_orderIdleEnemiesToAttackMeUponReveal = false
  m_teamDisguised = false
  m_useRiderStealth = false
  m_grantedBySpecialPower = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

function isBlackMarket(obj: Object | null, userData: Ref<boolean>): void {
  if (obj && obj.isKindOf(KindOfType.KINDOF_FS_BLACK_MARKET)) {
    if (obj.isEffectivelyDead()) return
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return
    if (obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return
    userData.value = true
  }
}

function setWakeupIfInRange(obj: Object, victim: Object): void {
  const ai = obj.getAI()
  if (!ai) return

  const vision = obj.getVisionRange()

  srcpos.set(obj.getPosition()!)
  srcpos.sub(victim.getPosition()!)
  if (srcpos.length() > vision) return

  ai.wakeUpAndAttemptToTarget()
}

/** Hides its object, or the vehicle of its rider, and disguises the bomb truck. */
export class StealthUpdate extends UpdateModule {
  m_stealthAllowedFrame = 0
  m_detectionExpiresFrame = 0
  m_nextBlackMarketCheckFrame = 0
  m_enabled = false
  m_pulsePhaseRate = fround(0.2)
  m_pulsePhase = 0
  /** The player that we want to be disguised as, and might not be yet. */
  m_disguiseAsPlayerIndex = -1
  /** The same for the template. */
  m_disguiseAsTemplate: ThingTemplate | null = null
  /** How many frames are left before the transition is complete. In its middle the drawable changes. */
  m_disguiseTransitionFrames = 0
  m_disguiseHalfpointReached = false
  /** Set while we gain the disguise, clear while we lose it. */
  m_transitioningToDisguise = false
  /** We're disguised as far as other players are concerned. */
  m_disguised = false
  /** 0 means forever, everything else is the number of frames before the stealth is lost. */
  m_framesGranted = 0
  /** Not saved: the disguise has to come back after loading. */
  m_xferRestoreDisguise = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const data = this.getStealthUpdateModuleData()

    this.m_stealthAllowedFrame = (G.TheGameLogic!.getFrame() + data.m_stealthDelay) >>> 0

    // Must be enabled manually if using disguise system (bomb truck uses)
    this.m_enabled = !data.m_teamDisguised

    this.m_pulsePhase = GameClientRandomValueReal(0, PI)

    // Giving innate stealth units this status bit allows other code to easily check the status bit.
    if (data.m_innateStealth) this.getObject()!.setStatus(CAN_STEALTH)

    // start active, since some stealths start enabled from the get-go
    if (data.m_grantedBySpecialPower) this.setWakeFrame(this.getObject(), UPDATE_SLEEP_FOREVER)
    else this.setWakeFrame(this.getObject(), UPDATE_SLEEP_NONE)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new StealthUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getStealthUpdateModuleData(): StealthUpdateModuleData {
    return this.getModuleData() as StealthUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new StealthUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, StealthUpdateModuleData.buildFieldParse)
    return data
  }

  override getStealth(): StealthUpdate | null { return this }

  /** Still gets called, even if held */
  /** A closed fault: whoever is disabled while he is hidden is not found any more, whatever stands beside him. */
  override getDisabledTypesToProcess(): DisabledMaskType { return Pro.repairs ? DISABLEDMASK_ALL : HELD }

  isDisguised(): boolean { return this.m_disguiseAsTemplate !== null }
  getDisguisedPlayerIndex(): number { return this.m_disguiseAsPlayerIndex }
  getDisguisedTemplate(): ThingTemplate | null { return this.m_disguiseAsTemplate }
  getStealthDelay(): number { return this.getStealthUpdateModuleData().m_stealthDelay }
  getStealthLevel(): number { return this.getStealthUpdateModuleData().m_stealthLevel }
  getEnemyDetectionEvaEvent(): EvaMessage { return this.getStealthUpdateModuleData().m_enemyDetectionEvaEvent }
  getOwnDetectionEvaEvent(): EvaMessage { return this.getStealthUpdateModuleData().m_ownDetectionEvaEvent }
  getOrderIdleEnemiesToAttackMeUponReveal(): boolean { return this.getStealthUpdateModuleData().m_orderIdleEnemiesToAttackMeUponReveal }
  isGrantedBySpecialPower(): boolean { return this.getStealthUpdateModuleData().m_grantedBySpecialPower }
  isTemporaryGrant(): boolean { return this.m_framesGranted > 0 }
  canDisguise(): boolean { return this.getStealthUpdateModuleData().m_teamDisguised }
  getRevealDistanceFromTarget(): number { return this.getStealthUpdateModuleData().m_revealDistanceFromTarget }

  receiveGrant(active = true, frames = 0): void {
    const obj = this.getObject()
    if (obj === null) return

    if (this.canDisguise()) return // so bombtrucks and stuff do not get foiled by this.

    this.m_enabled = active

    if (this.m_enabled) {
      obj.setStatus(CAN_STEALTH_AND_STEALTHED)
      this.m_stealthAllowedFrame = G.TheGameLogic!.getFrame()
      this.setWakeFrame(obj, UPDATE_SLEEP_NONE)
      this.m_framesGranted = frames
    } else {
      obj.clearStatus(CAN_STEALTH_AND_STEALTHED)
      this.m_stealthAllowedFrame = FOREVER
      this.m_framesGranted = 0
      const draw = obj.getDrawable()
      if (draw) draw.setEffectiveOpacity(1)
    }

    const contain = obj.getContain()
    if (contain && contain.isRiderChangeContain()) {
      const rider = contain.friend_getRider()
      if (rider) {
        const riderStealth = rider.getStealth()
        if (riderStealth) riderStealth.receiveGrant(active, frames)
      }
    }
  }

  allowedToStealth(stealthOwner: Object): boolean {
    const self = this.getObject()!
    const data = this.getStealthUpdateModuleData()
    const now = G.TheGameLogic!.getFrame()

    let flags = data.m_stealthLevel
    if (self !== stealthOwner) {
      // Extract the rules from the rider's stealthupdate module data instead
      // of our own, because the rider determines if the container can stealth or not.
      const stealthUpdate = stealthOwner.getStealth()
      if (stealthUpdate) flags = stealthUpdate.getStealthLevel()
    }

    // With regards to slaves that stealth with us, we need to all be stealthed or not at all. If
    // any of the slaves can't stealth, then reveal everyone!
    if (!RTS.GENERALS && self.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS)) {
      const sbInterface = self.getSpawnBehaviorInterface()
      if (sbInterface) {
        if (!sbInterface.areAllSlavesStealthed()) {
          sbInterface.revealSlaves()
          return false
        }
      }
    }

    // Doesn't stealth while aggressive (includes approaching).
    if (flags & STEALTH_NOT_WHILE_ATTACKING && self.getStatusBits().test(OBJECT_STATUS_IS_FIRING_WEAPON)) return false

    // Doesn't stealth while using a special ability (starting with preparation, which takes place after unpacking).
    if (flags & STEALTH_NOT_WHILE_USING_ABILITY && self.getStatusBits().test(OBJECT_STATUS_IS_USING_ABILITY)) return false

    if (flags & STEALTH_ONLY_WITH_BLACK_MARKET && this.m_nextBlackMarketCheckFrame < now) {
      // randomize timer a little incase we have a whole bunch on the same frame.
      this.m_nextBlackMarketCheckFrame = (this.m_nextBlackMarketCheckFrame + data.m_blackMarketCheckFrames + GameLogicRandomValue(0, 10)) >>> 0

      // If we can't find an active black market, then we can't stealth.
      const blackMarket = ref(false)
      self.getControllingPlayer()!.iterateObjects(isBlackMarket, blackMarket)
      if (!blackMarket.value) return false
    }

    if (!stealthOwner.getStatusBits().test(OBJECT_STATUS_CAN_STEALTH)) return false

    // Can't stealth if we just took damage in the last frame or two. In frame 0 only 0xffffffff is that late, which stands for no damage yet.
    if (flags & STEALTH_NOT_WHILE_TAKING_DAMAGE && self.getBodyModule()!.getLastDamageTimestamp() >= (now - 1) >>> 0) {
      if (Pro.repairs || self.getBodyModule()!.getLastDamageInfo()!.in.m_damageType !== DamageType.DAMAGE_HEALING) {
        if (self.getBodyModule()!.getLastDamageTimestamp() !== 0xffffffff) return false
      }
    }

    // We need all required status or else we fail, if we have any requirements
    if (data.m_requiredStatus.any() && !self.getStatusBits().testForAll(data.m_requiredStatus)) return false

    // If we have any forbidden statii, then fail
    if (self.getStatusBits().testForAny(data.m_forbiddenStatus)) return false

    // Do a quick preliminary test to see if we are restricted by firing particular weapons and we fired a shot last frame or this frame.
    if (flags & STEALTH_NOT_WHILE_FIRING_WEAPON && self.getStatusBits().test(OBJECT_STATUS_IS_FIRING_WEAPON)) {
      // Not allowed to stealth while firing ANY weapon!
      if ((flags & STEALTH_NOT_WHILE_FIRING_WEAPON) === STEALTH_NOT_WHILE_FIRING_WEAPON) return false

      // Now do weapon specific checks.
      const lastFrame = (G.TheGameLogic!.getFrame() - 1) >>> 0

      if (flags & STEALTH_NOT_WHILE_FIRING_PRIMARY) {
        const weapon = self.getWeaponInWeaponSlot(WeaponSlotType.PRIMARY_WEAPON)
        if (weapon && weapon.getLastShotFrame() >= lastFrame) return false
      }
      if (flags & STEALTH_NOT_WHILE_FIRING_SECONDARY) {
        const weapon = self.getWeaponInWeaponSlot(WeaponSlotType.SECONDARY_WEAPON)
        if (weapon && weapon.getLastShotFrame() >= lastFrame) return false
      }
      if (flags & STEALTH_NOT_WHILE_FIRING_TERTIARY) {
        const weapon = self.getWeaponInWeaponSlot(WeaponSlotType.TERTIARY_WEAPON)
        if (weapon && weapon.getLastShotFrame() >= lastFrame) return false
      }
    }

    const containedBy = self.getContainedBy()
    if (containedBy) {
      const contain = containedBy.getContain()
      if (!RTS.GENERALS && contain && !contain.isGarrisonable()) return false
    }

    if (flags & STEALTH_NOT_WHILE_RIDERS_ATTACKING) {
      const myContain = self.getContain()
      if (myContain && myContain.isPassengerAllowedToFire()) {
        if (myContain.isAnyRiderAttacking()) return false
      }
    }

    const physics = self.getPhysics()
    if (flags & STEALTH_NOT_WHILE_MOVING && physics !== null && physics.getVelocityMagnitude() > this.getStealthUpdateModuleData().m_stealthSpeed) return false

    // We can't stealth because a script disabled this ability for this object!
    if (self.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_UNSTEALTHED)) return false

    return true
  }

  hintDetectableWhileUnstealthed(): void {
    const self = this.getObject()
    const md = this.getStealthUpdateModuleData()

    if (self && md.m_hintDetectableStates.testForAny(self.getStatusBits())) {
      if (self.getControllingPlayer() === G.ThePlayerList!.getLocalPlayer()) {
        const selfDraw = self.getDrawable()
        if (selfDraw) selfDraw.setSecondMaterialPassOpacity(1)
      }
    }
  }

  getFriendlyOpacity(): number {
    return this.getStealthUpdateModuleData().m_friendlyOpacityMin
  }

  /**
   * How the given unit looks to a given player.
   *
   *               ally                        others
   *   normal      NONE                        NONE
   *   stealthed   VISIBLE_FRIENDLY            INVISIBLE
   *   detected    VISIBLE_FRIENDLY_DETECTED   VISIBLE_DETECTED
   */
  calcStealthedStatusForPlayer(obj: Object, player: Player): StealthLookType {
    if (obj.isEffectivelyDead()) return StealthLookType.STEALTHLOOK_NONE // making sure he turns visible when he dies

    if (obj.getStatusBits().test(OBJECT_STATUS_STEALTHED)) {
      const team = obj.getTeam()
      let r: Relationship = team ? team.getRelationship(player.getDefaultTeam()) : Relationship.NEUTRAL
      // Observer players are friends to everyone!
      if (!player.isPlayerActive()) r = Relationship.ALLIES

      // disguised stuff doesn't work well when combined with the normal "detected" stuff.
      // so special case it here.
      if (this.canDisguise()) {
        if (r !== Relationship.ALLIES && this.isDisguised()) return StealthLookType.STEALTHLOOK_DISGUISED_ENEMY
        else return StealthLookType.STEALTHLOOK_NONE
      }

      if (obj.getStatusBits().test(OBJECT_STATUS_DETECTED)) {
        if (r === Relationship.ALLIES) return StealthLookType.STEALTHLOOK_VISIBLE_FRIENDLY_DETECTED
        else return StealthLookType.STEALTHLOOK_VISIBLE_DETECTED
      } else {
        if (r === Relationship.ALLIES) return StealthLookType.STEALTHLOOK_VISIBLE_FRIENDLY
        else return StealthLookType.STEALTHLOOK_INVISIBLE
      }
    } else {
      return StealthLookType.STEALTHLOOK_NONE
    }
  }

  /** Is it me that can stealth or is it my rider? The effects go on the container in both cases. */
  calcStealthOwner(): Object {
    const data = this.getStealthUpdateModuleData()
    if (data.m_useRiderStealth) {
      const contain = this.getObject()!.getContain()
      if (contain) {
        const riderList = contain.getContainedItemsList()!
        if (riderList.length !== 0) return riderList[0]!
      }
    }
    return this.getObject()!
  }

  calcSleepTime(): UpdateSleepTime {
    return this.m_enabled ? UPDATE_SLEEP_NONE : UPDATE_SLEEP_FOREVER
  }

  override update(): UpdateSleepTime {
    // restore disguise if we need to from a game load
    if (this.m_xferRestoreDisguise === true) {
      let draw = this.getObject()!.getDrawable()
      let wasHidden = false

      // hack! if drawable was hidden (such as if we're inside a container) we must keep that state
      if (draw && draw.isDrawableEffectivelyHidden()) wasHidden = true

      // do the change (we get a new drawable from this)
      this.changeVisualDisguise()

      // restore hidden state in the new drawable
      draw = this.getObject()!.getDrawable()
      if (wasHidden && draw) draw.setDrawableHidden(true)
    }

    const self = this.getObject()!
    const stealthOwner = this.calcStealthOwner()

    // The original leaves it unset for a rider without a StealthUpdate.
    let stealthDelay = 0

    if (self === stealthOwner) {
      const data = this.getStealthUpdateModuleData()
      stealthDelay = data.m_stealthDelay
    } else {
      // Extract the rules from the rider's stealthupdate module data instead
      // of our own, because the rider determines if the container can stealth or not.
      const stealthUpdate = stealthOwner.getStealth()
      if (stealthUpdate) stealthDelay = stealthUpdate.getStealthDelay()
    }

    const now = G.TheGameLogic!.getFrame()

    if (!this.m_enabled) return this.calcSleepTime()

    let draw = self.getDrawable()

    if (draw) {
      const data = this.getStealthUpdateModuleData()
      // Are we disguise transitioning (either gaining or losing disguise look?)
      if (self.isKindOf(KindOfType.KINDOF_MINE)) {
        // special case for mines
        draw.setEffectiveOpacity(0, 0)
      } else if (this.m_disguiseTransitionFrames) {
        this.m_disguiseTransitionFrames--
        let factor: number
        if (this.m_transitioningToDisguise) {
          factor = fround(1 - fround(fround(this.m_disguiseTransitionFrames) / fround(data.m_disguiseTransitionFrames)))
        } else {
          factor = fround(1 - fround(fround(this.m_disguiseTransitionFrames) / fround(data.m_disguiseRevealTransitionFrames)))
        }
        if (factor >= 0.5 && !this.m_disguiseHalfpointReached) {
          // Switch models at the halfway point
          this.changeVisualDisguise()
          // The original goes on with the old drawable, whose memory the new one has got.
          draw = this.getObject()!.getDrawable()!
          this.m_disguiseHalfpointReached = true
        }
        // Opacity ranges from full to none at midpoint and full again at the end
        const opacity = Math.abs(fround(1 - fround(factor * 2)))
        const overrideOpacity = opacity < 1 ? 0 : 1
        draw.setEffectiveOpacity(opacity, overrideOpacity)
        if (!this.m_disguiseTransitionFrames && !this.m_transitioningToDisguise) {
          // We're finished removing disguise so turn off stealth update.
          this.m_enabled = false
          self.clearStatus(STEALTHED)
          self.clearStatus(DETECTED)
          return this.calcSleepTime()
        }
      } else {
        draw.setEffectiveOpacity(fround(0.5 + fround(Sin(this.m_pulsePhase) * 0.5)))
        // between one half and full opacity
        this.m_pulsePhase = fround(this.m_pulsePhase + this.m_pulsePhaseRate)
      }
    }

    const revealDistance = this.getRevealDistanceFromTarget()
    if (revealDistance > 0) {
      const ai = self.getAI()
      if (ai) {
        const target = ai.getCurrentVictim()
        if (target) {
          const distSqrd = G.ThePartitionManager!.getDistanceSquared(self, target, DistanceCalculationType.FROM_CENTER_2D)
          if (distSqrd <= fround(revealDistance * revealDistance)) {
            // We're close enough to reveal ourselves
            this.markAsDetected()
            return this.calcSleepTime()
          }
        }
      }
    }

    // If the object is unable to Stealth, don't bother trying.
    if (RTS.GENERALS && !self.getStatusBits().test(OBJECT_STATUS_CAN_STEALTH)) return this.calcSleepTime()

    // Deal with temporary stealth.
    if (this.m_framesGranted > 0) {
      this.m_framesGranted--

      // If the last AI command given was by the player... then LOSE the stealth now!
      const ai = self.getAI()
      if (ai) {
        if (ai.getLastCommandSource() === CommandSourceType.CMD_FROM_PLAYER) this.receiveGrant(false)
      }
      // Disable it now that it has officially expired.
      if (this.m_framesGranted === 0) this.receiveGrant(false)
    }

    if (Pro.repairs && self.isDisabled() && !self.isDisabledByType(DisabledType.DISABLED_HELD)) {
      // He neither hides nor comes out by himself, but he can be found. With no crew nobody hides the vehicle.
      if (self.isDisabledByType(DisabledType.DISABLED_UNMANNED)) self.clearStatus(STEALTHED)
    } else if (this.allowedToStealth(stealthOwner)) {
      // If I can stealth, don't attempt to Stealth until the timer is zero.
      if (this.m_stealthAllowedFrame > now) return this.calcSleepTime()

      // If we haven't stealthed yet( still destealthed ), play stealthOn here
      if (!self.getStatusBits().test(OBJECT_STATUS_STEALTHED)) {
        const soundEvent = self.getTemplate()!.getSoundStealthOn()!.clone()
        soundEvent.setObjectID(self.getID())
        G.TheAudio!.addAudioEvent(soundEvent)
      }

      // The timer is zero, so if we aren't stealthed, do so now!
      self.setStatus(STEALTHED)
    } else {
      this.m_stealthAllowedFrame = (now + stealthDelay) >>> 0

      // if you are destealthing on your own free will, play sound for all to hear
      if (self.getStatusBits().test(OBJECT_STATUS_STEALTHED)) {
        const soundEvent = self.getTemplate()!.getSoundStealthOn()!.clone()
        soundEvent.setObjectID(self.getID())
        G.TheAudio!.addAudioEvent(soundEvent)
      }

      self.clearStatus(STEALTHED)

      this.hintDetectableWhileUnstealthed()
    }

    let detectedStatusChangedThisFrame = false
    if (this.m_detectionExpiresFrame > now) {
      // if this is the first time being detected, play stealth off sound
      if (!self.getStatusBits().test(OBJECT_STATUS_DETECTED)) {
        detectedStatusChangedThisFrame = true
        const soundEvent = self.getTemplate()!.getSoundStealthOff()!.clone()
        soundEvent.setObjectID(self.getID())
        G.TheAudio!.addAudioEvent(soundEvent)
      }

      self.setStatus(DETECTED)
    } else {
      // if this is the first time your clearing the detected status, play the stealth on sound
      if (self.getStatusBits().test(OBJECT_STATUS_DETECTED)) {
        detectedStatusChangedThisFrame = true
        // Only play sound effect if the selected object is controllable.
        if (self.isLocallyControlled()) {
          const soundEvent = self.getTemplate()!.getSoundStealthOn()!.clone()
          soundEvent.setObjectID(self.getID())
          G.TheAudio!.addAudioEvent(soundEvent)
        }
      }

      self.clearStatus(DETECTED)
    }

    if (detectedStatusChangedThisFrame) {
      // do the trick where we tell our container to recals his apparent controlling player
      // since I may have just become either detected or undetected
      if (self.isContained()) {
        const container = self.getContainedBy()
        if (container) {
          const contain = container.getContain()
          if (contain && contain.isGarrisonable()) contain.recalcApparentControllingPlayer()
        }
      }
    }

    if (draw) {
      const stealthLook = this.calcStealthedStatusForPlayer(self, G.ThePlayerList!.getLocalPlayer()!)
      draw.setStealthLook(stealthLook)
    }

    return this.calcSleepTime()
  }

  /** Without a number of frames, or with 0, the delay of the INI file counts. */
  markAsDetected(numFrames = 0): void {
    const self = this.getObject()!
    const stealthOwner = this.calcStealthOwner()

    // The original leaves both unset for a rider without a StealthUpdate.
    let stealthDelay = 0
    let orderIdlesToAttack = false
    if (self === stealthOwner) {
      const data = this.getStealthUpdateModuleData()
      // Use the standard module data information (because we stealth ourself)
      stealthDelay = data.m_stealthDelay
      orderIdlesToAttack = data.m_orderIdleEnemiesToAttackMeUponReveal
    } else {
      // Extract the rules from the rider's stealthupdate module data instead
      // of our own, because the rider determines if the container can stealth or not.
      const stealthUpdate = stealthOwner.getStealth()
      if (stealthUpdate) {
        stealthDelay = stealthUpdate.getStealthDelay()
        orderIdlesToAttack = stealthUpdate.getOrderIdleEnemiesToAttackMeUponReveal()
      }
    }

    const thisPlayer = self.getControllingPlayer()!

    // If we are disguised, remove the disguise permanently!
    if (this.isDisguised()) this.disguiseAsObject(null)

    const now = G.TheGameLogic!.getFrame()
    if (!numFrames) {
      this.m_detectionExpiresFrame = (now + stealthDelay) >>> 0
    } else if (this.m_detectionExpiresFrame < (now + numFrames) >>> 0) {
      this.m_detectionExpiresFrame = (now + numFrames) >>> 0
    }

    if (orderIdlesToAttack) {
      // This can't be a partitionmanager thing, because we need to know which objects can see
      // us. Therefore, walk the play list, and for each player that considers us an enemy,
      // check if any of their units can see us.
      const numPlayers = G.ThePlayerList!.getPlayerCount()
      for (let n = 0; n < numPlayers; ++n) {
        const player = G.ThePlayerList!.getNthPlayer(n)
        if (!player) continue

        if (player.getRelationship(thisPlayer.getDefaultTeam()) !== Relationship.ENEMIES) continue

        player.iterateObjects(setWakeupIfInRange, self)
      }
    }
  }

  disguiseAsObject(target: Object | null): void {
    const self = this.getObject()!
    const data = this.getStealthUpdateModuleData()
    if (target && target.getControllingPlayer()) {
      const stealth = target.getStealth()
      if (stealth && stealth.getDisguisedTemplate()) {
        this.m_disguiseAsTemplate = stealth.getDisguisedTemplate()
        this.m_disguiseAsPlayerIndex = stealth.getDisguisedPlayerIndex()
      } else {
        this.m_disguiseAsTemplate = target.getTemplate()
        this.m_disguiseAsPlayerIndex = target.getControllingPlayer()!.getPlayerIndex()
      }

      this.m_enabled = true
      this.m_transitioningToDisguise = true // Means we are gaining disguise over time.
      this.m_disguiseTransitionFrames = data.m_disguiseTransitionFrames
      this.m_disguiseHalfpointReached = false

      // Wake up so I can process!
      this.setWakeFrame(this.getObject(), UPDATE_SLEEP_NONE)
    } else if (this.m_disguised) {
      this.m_disguiseAsTemplate = null
      this.m_disguiseAsPlayerIndex = 0
      this.m_disguiseTransitionFrames = data.m_disguiseRevealTransitionFrames
      this.m_transitioningToDisguise = false // Means we are losing the disguise over time.
      this.m_disguiseHalfpointReached = false
    }

    const draw = self.getDrawable()
    if (draw && draw.isSelected()) G.TheControlBar!.markUIDirty()
  }

  changeVisualDisguise(): void {
    const self = this.getObject()!
    const data = this.getStealthUpdateModuleData()

    let draw = self.getDrawable()
    // We need to maintain our selection across the un/disguise, so pull selected out here.
    const selected = draw!.isSelected()

    if (this.m_disguiseAsTemplate) {
      const player = G.ThePlayerList!.getNthPlayer(this.m_disguiseAsPlayerIndex)

      const flags = draw!.getModelConditionFlags().clone()

      // Get rid of the old instance!
      G.TheGameClient!.destroyDrawable(draw)

      draw = G.TheThingFactory!.newDrawable(this.m_disguiseAsTemplate)
      if (draw) {
        G.TheGameLogic!.bindObjectAndDrawable(self, draw)
        draw.setPosition(self.getPosition())
        draw.setOrientation(self.getOrientation())
        draw.setModelConditionFlags(flags)
        draw.updateDrawable()
        self.getPhysics()!.resetDynamicPhysics()
        if (selected) G.TheInGameUI!.selectDrawable(draw)
        const clientPlayer = G.ThePlayerList!.getLocalPlayer()!
        if (self.getControllingPlayer()!.getRelationship(clientPlayer.getDefaultTeam()) !== Relationship.ALLIES && clientPlayer.isPlayerActive()) {
          // Neutrals and enemies will see this disguised unit as the team it's disguised as.
          if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(player!.getPlayerNightColor())
          else draw.setIndicatorColor(player!.getPlayerColor())
        } else {
          // If it's on our team or our ally's team, then show it's true colors.
          if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(self.getNightIndicatorColor())
          else draw.setIndicatorColor(self.getIndicatorColor())
        }
      }

      // Play a disguise sound!
      const sound = self.getTemplate()!.getPerUnitSound('DisguiseStarted')!.clone()
      sound.setObjectID(self.getID())
      G.TheAudio!.addAudioEvent(sound)

      FXList.doFXPos(data.m_disguiseFX, self.getPosition())

      this.m_disguised = true
      if (!RTS.GENERALS) {
        self.setStatus(DISGUISED)
        self.setModelConditionState(ModelConditionFlagType.MODELCONDITION_DISGUISED)
      }

      // Did the player ever build a "disguisable" unit and never used the disguise ability?
      self.getControllingPlayer()!.getAcademyStats()!.recordVehicleDisguised()
    } else if (this.m_disguiseAsPlayerIndex !== -1) {
      this.m_disguiseAsPlayerIndex = -1
      const flags = draw!.getModelConditionFlags().clone()

      // Get rid of the old instance!
      G.TheGameClient!.destroyDrawable(draw)

      const tTemplate = self.getTemplate()

      // The original forgets to take the new one, which has got the memory of the old one.
      draw = G.TheThingFactory!.newDrawable(tTemplate)
      if (draw) {
        G.TheGameLogic!.bindObjectAndDrawable(self, draw)
        draw.setPosition(self.getPosition())
        draw.setOrientation(self.getOrientation())
        draw.setModelConditionFlags(flags)
        draw.updateDrawable()
        self.getPhysics()!.resetDynamicPhysics()
        if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(self.getNightIndicatorColor())
        else draw.setIndicatorColor(self.getIndicatorColor())
        if (selected) G.TheInGameUI!.selectDrawable(draw)

        // The draw module keeps which parts show for the upgrades of the bomb truck. They are lost with the old drawable.
        self.forceRefreshSubObjectUpgradeStatus()
      }

      let successfulReveal = false
      const ai = self.getAI()
      if (ai) {
        const currTarget = ai.getCurrentVictim()
        if (currTarget) successfulReveal = true
      }

      // Play a reveal sound!
      const sound = new AudioEventRTS()
      if (successfulReveal) sound.set(self.getTemplate()!.getPerUnitSound('DisguiseRevealedSuccess')!)
      else sound.set(self.getTemplate()!.getPerUnitSound('DisguiseRevealedFailure')!)
      sound.setObjectID(self.getID())
      G.TheAudio!.addAudioEvent(sound)

      FXList.doFXPos(data.m_disguiseRevealFX, self.getPosition())
      this.m_disguised = false
      if (!RTS.GENERALS) {
        self.clearStatus(DISGUISED)
        self.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_DISGUISED)
      }
    }

    // Reset the radar (determines color on add)
    G.TheRadar!.removeObject(self)
    G.TheRadar!.addObject(self)

    // couldn't possibly need to restore a disguise now :)
    this.m_xferRestoreDisguise = false
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 1 : 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUnsignedInt(refTo(this, 'm_stealthAllowedFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_detectionExpiresFrame'))
    xfer.xferBool(refTo(this, 'm_enabled'))
    xfer.xferReal(refTo(this, 'm_pulsePhaseRate'))
    xfer.xferReal(refTo(this, 'm_pulsePhase'))
    xfer.xferInt(refTo(this, 'm_disguiseAsPlayerIndex'))

    const name = ref(this.m_disguiseAsTemplate ? this.m_disguiseAsTemplate.getName() : '')
    xfer.xferAsciiString(name)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.m_disguiseAsTemplate = null
      if (name.value !== '') {
        this.m_disguiseAsTemplate = G.TheThingFactory!.findTemplate(name.value)
        if (this.m_disguiseAsTemplate === null) throw new Error('SC_INVALID_DATA')
      }
    }

    xfer.xferUnsignedInt(refTo(this, 'm_disguiseTransitionFrames'))
    xfer.xferBool(refTo(this, 'm_disguiseHalfpointReached'))
    xfer.xferBool(refTo(this, 'm_transitioningToDisguise'))
    xfer.xferBool(refTo(this, 'm_disguised'))

    if (version.value >= 2) xfer.xferUnsignedInt(refTo(this, 'm_framesGranted'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    // The disguise comes back when the game runs again: changeVisualDisguise() destroys our drawable,
    // and while a game is loaded other things may be pointing at it.
    if (this.isDisguised()) this.m_xferRestoreDisguise = true
  }
}
