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

// Translated to TypeScript and changed: FiringTracker.cpp and FiringTracker.h.

import {
  AudioHandleSpecialValues, DISABLEDMASK_ALL, type DisabledMaskType, G, type INI, LOGICFRAMES_PER_SECOND, ModelConditionFlagType, ModelConditionFlags, type Module, ModuleData, type NameKeyType,
  type Object, ObjectID, ObjectStatusTypes, SleepyUpdatePhase, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateSleepTime, type Weapon, WeaponBonusConditionType, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('FiringTracker')

/** Of speedUp and coolDown. */
const clr = new ModelConditionFlags()
const set = new ModelConditionFlags()

export class FiringTrackerModuleData extends ModuleData {}

/** Keeps track of shots fired and people targeted for weapons that want a history of such a thing */
export class FiringTracker extends UpdateModule {
  /** How many times I have shot at the same thing */
  m_consecutiveShots: number = 0
  /** The thing I have shot so many times */
  m_victimID: ObjectID = ObjectID.INVALID_ID
  /** This is the frame I should cool down at, and is pushed back every time a shot is fired */
  m_frameToStartCooldown: number = 0
  /** Even more than AutoReload, this means it will pre-emptively reload instead of event triggering a delay after the last shot */
  m_frameToForceReload: number = 0
  /** if sound is looping, frame to stop looping it (or zero if not looping) */
  m_frameToStopLoopingSound: number = 0
  m_audioHandle: number = AudioHandleSpecialValues.AHSV_NoSound

  constructor(thing: Thing | null, modData: ModuleData | null) {
    super(thing, modData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    // no need to protect this.
    G.TheAudio!.removeAudioEvent(this.m_audioHandle)
    this.m_audioHandle = AudioHandleSpecialValues.AHSV_NoSound
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FiringTracker(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFiringTrackerModuleData(): FiringTrackerModuleData { return this.getModuleData() as FiringTrackerModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FiringTrackerModuleData()
    if (ini) ini.initFromINIMultiProc(data, FiringTrackerModuleData.buildFieldParse)
    return data
  }

  /** get the last victim ID that was shot at */
  getLastShotVictim(): ObjectID { return this.m_victimID }

  /** this is never disabled, since we want disabled things to continue to slowly "spin down"... (srj) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_ALL }

  /** The firingtracker needs to have its update run after all "normal" user update modules, so it redefines this. */
  override getUpdatePhase(): SleepyUpdatePhase { return SleepyUpdatePhase.PHASE_FINAL }

  getNumConsecutiveShotsAtVictim(victim: Object | null): number {
    if (victim === null) return 0 // safety, this function is for asking about shots at a victim

    if (victim.getID() !== this.m_victimID) return 0 // nope, not shooting at him

    return this.m_consecutiveShots // this is how any times I have shot at this hoser right now
  }

  /** Owner just fired this weapon at this Object */
  shotFired(weaponFired: Weapon | null, victimID: ObjectID): void {
    const now = G.TheGameLogic!.getFrame()
    const me = this.getObject()!
    const victim = G.TheGameLogic!.findObjectByID(victimID) // May be null for ground shot

    if (victim && victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_FAERIE_FIRE)) {
      if (!me.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_TARGET_FAERIE_FIRE)) {
        // We shoot faster at guys marked thusly
        me.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_TARGET_FAERIE_FIRE)
      }
    } else {
      // A ground shot or the lack of the status on the target will clear this
      if (me.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_TARGET_FAERIE_FIRE)) {
        me.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_TARGET_FAERIE_FIRE)
      }
    }

    if (victimID === this.m_victimID) {
      // Shooting at the same guy
      ++this.m_consecutiveShots
    } else if (now < this.m_frameToStartCooldown) {
      // Switching targets within the coast time is valid, and we will not spin down
      ++this.m_consecutiveShots
      this.m_victimID = victimID
    } else {
      // Start the count over for the new guy
      this.m_consecutiveShots = 1
      this.m_victimID = victimID
    }

    // Push back the time that we should force a reload with each shot
    const autoReloadDelay = weaponFired!.getAutoReloadWhenIdleFrames()
    if (autoReloadDelay > 0) this.m_frameToForceReload = (now + autoReloadDelay) >>> 0

    const coast = weaponFired!.getContinuousFireCoastFrames()
    if (coast) this.m_frameToStartCooldown = (weaponFired!.getPossibleNextShotFrame() + coast) >>> 0
    else this.m_frameToStartCooldown = 0

    const shotsNeededOne = weaponFired!.getContinuousFireOneShotsNeeded()
    const shotsNeededTwo = weaponFired!.getContinuousFireTwoShotsNeeded()

    if (me.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)) {
      // Can either go up or down from here.
      if (this.m_consecutiveShots < shotsNeededOne) this.coolDown()
      else if (this.m_consecutiveShots > shotsNeededTwo) this.speedUp()
    } else if (me.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)) {
      // Only place I can go here from here is all the way down
      if (this.m_consecutiveShots < shotsNeededTwo) {
        this.coolDown()
      }
    } else {
      // Check to go up
      if (this.m_consecutiveShots > shotsNeededOne) this.speedUp()
    }

    const fireSoundLoopTime = weaponFired!.getFireSoundLoopTime()
    if (fireSoundLoopTime !== 0) {
      // If the sound has stopped playing, then we need to re-add it.
      if (this.m_frameToStopLoopingSound === 0 || !G.TheAudio!.isCurrentlyPlaying(this.m_audioHandle)) {
        const audio = weaponFired!.getFireSound().clone()
        audio.setObjectID(this.getObject()!.getID())
        this.m_audioHandle = G.TheAudio!.addAudioEvent(audio)
      }
      this.m_frameToStopLoopingSound = (now + fireSoundLoopTime) >>> 0
    } else {
      const fireAndForgetSound = weaponFired!.getFireSound().clone()
      fireAndForgetSound.setObjectID(this.getObject()!.getID())
      G.TheAudio!.addAudioEvent(fireAndForgetSound)
      this.m_frameToStopLoopingSound = 0
    }

    this.setWakeFrame(me, this.calcTimeToSleep())
  }

  /** See if spin down is needed because we haven't shot in a while */
  override update(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()

    // I have been idle long enough that I should reload, so I do not hang around with a near empty clip forever.
    if (this.m_frameToForceReload !== 0 && now >= this.m_frameToForceReload) {
      this.getObject()!.reloadAllAmmo(true)
      this.m_frameToForceReload = 0
    }

    // If it has been too long since I fired.  I have to start over.
    // (don't call if we don't need to cool down... it's expensive!)

    if (this.m_frameToStopLoopingSound !== 0) {
      if (now >= this.m_frameToStopLoopingSound) {
        G.TheAudio!.removeAudioEvent(this.m_audioHandle)
        this.m_audioHandle = AudioHandleSpecialValues.AHSV_NoSound
        this.m_frameToStopLoopingSound = 0
      }
    }

    if (this.m_frameToStartCooldown !== 0 && now > this.m_frameToStartCooldown) {
      this.m_frameToStartCooldown = (now + LOGICFRAMES_PER_SECOND) >>> 0
      this.coolDown() // if this is the coolest call to cooldown, it will set m_frameToStartCooldown to zero
      return UPDATE_SLEEP(LOGICFRAMES_PER_SECOND)
    }

    const sleepTime = this.calcTimeToSleep()

    return sleepTime
  }

  /** Figure out the longest amount of time we can sleep as unneeded */
  calcTimeToSleep(): UpdateSleepTime {
    // If all the timers are off, then we aren't needed at all
    if (this.m_frameToStopLoopingSound === 0 && this.m_frameToStartCooldown === 0 && this.m_frameToForceReload === 0) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    // Otherwise, we need to wake up to service the shortest timer
    const now = G.TheGameLogic!.getFrame()
    let sleepTime: number = UpdateSleepTime.UPDATE_SLEEP_FOREVER
    if (this.m_frameToStopLoopingSound !== 0) {
      if (this.m_frameToStopLoopingSound <= now) sleepTime = UpdateSleepTime.UPDATE_SLEEP_NONE
      else if (this.m_frameToStopLoopingSound - now < sleepTime) sleepTime = this.m_frameToStopLoopingSound - now
    }
    if (this.m_frameToStartCooldown !== 0) {
      if (this.m_frameToStartCooldown <= now) sleepTime = UpdateSleepTime.UPDATE_SLEEP_NONE
      else if (this.m_frameToStartCooldown - now < sleepTime) sleepTime = this.m_frameToStartCooldown - now
    }
    if (this.m_frameToForceReload !== 0) {
      if (this.m_frameToForceReload <= now) sleepTime = UpdateSleepTime.UPDATE_SLEEP_NONE
      else if (this.m_frameToForceReload - now < sleepTime) sleepTime = this.m_frameToForceReload - now
    }

    return UPDATE_SLEEP(sleepTime)
  }

  /** I've qualified for an increase in my Object flag status */
  speedUp(): void {
    clr.clear()
    set.clear()
    const self = this.getObject()!

    if (self.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)) {
      // nothing
    } else if (self.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)) {
      const soundToPlay = self.getTemplate()!.getPerUnitSound('VoiceRapidFire')!.clone()
      soundToPlay.setObjectID(self.getID())
      G.TheAudio!.addAudioEvent(soundToPlay)

      // These flags are exclusive, not cumulative
      self.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)
      set.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_FAST)

      // These flags are exclusive, not cumulative
      self.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_MEAN)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_SLOW)
    } else {
      self.setWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)
      set.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_MEAN)

      // These flags are exclusive, not cumulative
      self.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_FAST)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_SLOW)
    }

    self.clearAndSetModelConditionFlags(clr, set)
  }

  /** I need to slow down because it has been too long since I fired. */
  coolDown(): void {
    clr.clear()
    set.clear()

    if (
      this.getObject()!.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST) ||
      this.getObject()!.testWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)
    ) {
      // Straight to zero from wherever it is
      set.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_SLOW)

      this.getObject()!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)
      this.getObject()!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_FAST)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_MEAN)
    } else {
      // we stop, now
      this.getObject()!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_FAST)
      this.getObject()!.clearWeaponBonusCondition(WeaponBonusConditionType.WEAPONBONUSCONDITION_CONTINUOUS_FIRE_MEAN)
      // Just chillin, nothing to change
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_FAST)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_MEAN)
      clr.set(ModelConditionFlagType.MODELCONDITION_CONTINUOUS_FIRE_SLOW)

      this.m_frameToStartCooldown = 0
    }

    this.getObject()!.clearAndSetModelConditionFlags(clr, set)

    // Start everything over
    this.m_consecutiveShots = 0
    this.m_victimID = ObjectID.INVALID_ID
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  /** m_frameToForceReload and m_frameToStopLoopingSound are not saved. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // object helper base class
    super.xfer(xfer)

    // consecutive shots
    xfer!.xferInt(refTo(this, 'm_consecutiveShots'))

    // victim id
    xfer!.xferObjectID(refTo(this, 'm_victimID'))

    // frame to start cooldown
    xfer!.xferUnsignedInt(refTo(this, 'm_frameToStartCooldown'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
