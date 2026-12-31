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

// Translated to TypeScript and changed: BattleBusSlowDeathBehavior.cpp and BattleBusSlowDeathBehavior.h.

import {
  CommandSourceType, Coord3D, type DamageInfo, DamageType, DeathType, DisabledType, FXList, type FieldParse, G, INI, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType,
  ObjectCreationList, SlowDeathBehavior, SlowDeathBehaviorModuleData, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('BattleBusSlowDeathBehavior')

/** Check for colliding with the ground only after this long, to prevent hitting on the way up */
const GROUND_CHECK_DELAY = 10
/** Check for empty hulk every this often instead of every frame */
const EMPTY_HULK_CHECK_DELAY = 15

const dataFieldParse: readonly FieldParse<BattleBusSlowDeathBehaviorModuleData>[] = [
  ['FXStartUndeath', INI.parseFXList, null, 'm_fxStartUndeath'],
  ['OCLStartUndeath', INI.parseObjectCreationList, null, 'm_oclStartUndeath'],

  ['FXHitGround', INI.parseFXList, null, 'm_fxHitGround'],
  ['OCLHitGround', INI.parseObjectCreationList, null, 'm_oclHitGround'],

  ['ThrowForce', INI.parseReal, null, 'm_throwForce'],
  ['PercentDamageToPassengers', INI.parsePercentToReal, null, 'm_percentDamageToPassengers'],
  ['EmptyHulkDestructionDelay', INI.parseDurationUnsignedInt, null, 'm_emptyHulkDestructionDelay'],
  [null, null, null, 0],
]

export class BattleBusSlowDeathBehaviorModuleData extends SlowDeathBehaviorModuleData {
  /** fx list executed on start of throw */
  m_fxStartUndeath: FXList | null = null
  /** ocl list executed on start of throw */
  m_oclStartUndeath: ObjectCreationList | null = null

  /** FXList for when we land */
  m_fxHitGround: FXList | null = null
  /** OCL for when we land */
  m_oclHitGround: ObjectCreationList | null = null

  /** How hard we are thrown in to the air */
  m_throwForce = 1
  /** At the moment we throw up, how hard the people inside are hit */
  m_percentDamageToPassengers = 0
  /** Another reason this is a BattleBus module, and not a generic two stage death.  If non-zero, time empty before we kill ourselves. */
  m_emptyHulkDestructionDelay = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    SlowDeathBehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Death for the Battle Bus.  Can do a fake slow death before the real one if triggered intentionally */
export class BattleBusSlowDeathBehavior extends SlowDeathBehavior {
  /** Flag set by onDie that prevents the alternate processing caused by beginSlowDeath. */
  m_isRealDeath = false
  /** Flag that controls lifetime of alternate processing.  Prevented by RealDeath flag. */
  m_isInFirstDeath = false
  /** Don't check for bouncing until at least here. */
  m_groundCheckFrame = 0
  /** If non zero, kill us with Penalty damage at this frame */
  m_penaltyDeathFrame = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BattleBusSlowDeathBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getBattleBusSlowDeathBehaviorModuleData(): BattleBusSlowDeathBehaviorModuleData { return this.getModuleData() as BattleBusSlowDeathBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BattleBusSlowDeathBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, BattleBusSlowDeathBehaviorModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    this.m_isRealDeath = true // Set beforehand because onDie could result in picking us to beginSlowDeath
    this.m_isInFirstDeath = false // and clear this incase we died while in the alternate death

    super.onDie(damageInfo)
  }

  override beginSlowDeath(damageInfo: DamageInfo | null): void {
    const me = this.getObject()!
    const data = this.getBattleBusSlowDeathBehaviorModuleData()
    if (!this.m_isRealDeath) {
      // We can intercept and do our extra slow death if this is not from a real onDie
      this.m_isInFirstDeath = true
      this.m_groundCheckFrame = (G.TheGameLogic!.getFrame() + GROUND_CHECK_DELAY) >>> 0

      // First do the special effects
      FXList.doFXObj(data.m_fxStartUndeath, me)
      ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(data.m_oclStartUndeath, me, null)

      if (me.getAI()) {
        // Then stop what we were doing
        me.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)
      }

      if (me.getPhysics()) {
        // Then stop physically
        me.getPhysics()!.clearAcceleration()
        me.getPhysics()!.scrubVelocity2D(0)

        // Then get chucked in the air
        const throwForce = new Coord3D(0, 0, data.m_throwForce)
        me.getPhysics()!.applyShock(throwForce)
        me.getPhysics()!.applyRandomRotation()
      }

      // And finally hit those inside for some damage
      if (me.getContain()) me.getContain()!.processDamageToContained(data.m_percentDamageToPassengers)

      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    } else {
      // If a real death, we aren't allowed to do anything
      super.beginSlowDeath(damageInfo)
    }
  }

  override update(): UpdateSleepTime {
    const me = this.getObject()!
    const data = this.getBattleBusSlowDeathBehaviorModuleData()
    if (this.m_isInFirstDeath) {
      // First death means we are doing our throw up in the air conversion

      if (this.m_groundCheckFrame < G.TheGameLogic!.getFrame() && !me.isAboveTerrain()) {
        // We're done since we hit the ground
        this.m_isInFirstDeath = false

        // Do the special FX
        FXList.doFXObj(data.m_fxHitGround, me)
        ObjectCreationList.create_ObjectCreationList_Object_Object_UnsignedInt(data.m_oclHitGround, me, null)
        me.setModelConditionState(ModelConditionFlagType.MODELCONDITION_SECOND_LIFE)

        // And stop us forever
        if (me.getAI()) {
          // Stop doing anything again (could try to move while in air)
          me.getAI()!.aiIdle(CommandSourceType.CMD_FROM_AI)
        }
        if (me.getPhysics()) {
          // And stop physically again
          me.getPhysics()!.clearAcceleration()
          me.getPhysics()!.scrubVelocity2D(0)
        }
        me.setDisabled(DisabledType.DISABLED_HELD)

        // We can only sleep if we don't have to watch out for being empty.
        if (data.m_emptyHulkDestructionDelay === 0) return UpdateSleepTime.UPDATE_SLEEP_FOREVER
        else return UpdateSleepTime.UPDATE_SLEEP_NONE // None, so we check for empty as soon as possible
      }
      return UpdateSleepTime.UPDATE_SLEEP_NONE // None, since we are waiting to be able to check for ground collision
    } else if (this.m_isRealDeath) {
      // If a real death, we aren't allowed to do anything

      return super.update()
    } else {
      // If neither death is active, we must be awake to check for emptiness

      const contain = me.getContain()
      // Safety, no need to be awake if no special case to wait for
      if (contain === null) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

      if (this.m_penaltyDeathFrame !== 0) {
        // We have been timed for death, see if we have re-filled first
        if (contain.getContainCount() > 0) {
          this.m_penaltyDeathFrame = 0
          return UPDATE_SLEEP(EMPTY_HULK_CHECK_DELAY)
        } else if (G.TheGameLogic!.getFrame() > this.m_penaltyDeathFrame) {
          // No salvation, see if the timer is up to be killed.  Penalty prevents effects, Extra 4 prevents this die module from recalling.
          // Can't use Suicided death because a Terrorist actually inflicts Suicide deaths on others.
          me.kill(DamageType.DAMAGE_PENALTY, DeathType.DEATH_EXTRA_4)
          return UpdateSleepTime.UPDATE_SLEEP_FOREVER // Forever, since we are dead and some other death module is in charge
        } else {
          return UPDATE_SLEEP(EMPTY_HULK_CHECK_DELAY)
        }
      } else {
        // We are not marked for death, so see if we should be
        if (contain.getContainCount() === 0) this.m_penaltyDeathFrame = (G.TheGameLogic!.getFrame() + data.m_emptyHulkDestructionDelay) >>> 0
        return UPDATE_SLEEP(EMPTY_HULK_CHECK_DELAY) // Stay awake regardless
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferBool(refTo(this, 'm_isRealDeath'))

    xfer!.xferBool(refTo(this, 'm_isInFirstDeath'))

    xfer!.xferUnsignedInt(refTo(this, 'm_groundCheckFrame'))

    xfer!.xferUnsignedInt(refTo(this, 'm_penaltyDeathFrame'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
