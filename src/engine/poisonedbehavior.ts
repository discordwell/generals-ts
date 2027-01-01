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

// Translated to TypeScript and changed: PoisonedBehavior.h and PoisonedBehavior.cpp.

import {
  type BodyDamageType, DISABLEDMASK_ALL, DamageInfo, type DamageModuleInterface, DamageType, DeathType, type DisabledMaskType, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, ObjectID, type Real, StaticNameKey, type Thing, TintStatus, type UnsignedInt, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, XferType, ref, refTo, Pro,
} from './all.ts'

const { UPDATE_SLEEP_FOREVER } = UpdateSleepTime

const moduleNameKey = new StaticNameKey('PoisonedBehavior')

const dataFieldParse: readonly FieldParse<PoisonedBehaviorModuleData>[] = [
  ['PoisonDamageInterval', INI.parseDurationUnsignedInt, null, 'm_poisonDamageIntervalData'],
  ['PoisonDuration', INI.parseDurationUnsignedInt, null, 'm_poisonDurationData'],
  [null, null, null, 0],
]

export class PoisonedBehaviorModuleData extends UpdateModuleData {
  /** How often I retake poison damage dealt me */
  m_poisonDamageIntervalData: UnsignedInt = 0
  /** And how long after the last poison dose I am poisoned */
  m_poisonDurationData: UnsignedInt = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Reacts to poison damage by continuously damaging us further in an update. */
export class PoisonedBehavior extends UpdateModule implements DamageModuleInterface {
  m_poisonDamageFrame: UnsignedInt = 0
  m_poisonOverallStopFrame: UnsignedInt = 0
  m_poisonDamageAmount: Real = 0
  m_deathType: DeathType = DeathType.DEATH_POISONED
  /** Not in the original: a closed fault. Who dies of the poison later gives his killer nothing for it. */
  m_poisonSource: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP_FOREVER)
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new PoisonedBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getPoisonedBehaviorModuleData(): PoisonedBehaviorModuleData { return this.getModuleData() as PoisonedBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new PoisonedBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, PoisonedBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  // BehaviorModule
  override getDamage(): DamageModuleInterface | null { return this }

  /** Damage has been dealt, this is an opportunity to react to that damage */
  onDamage(damageInfo: DamageInfo | null): void {
    if (damageInfo!.in.m_damageType === DamageType.DAMAGE_POISON) this.startPoisonedEffects(damageInfo)
  }

  onHealing(_damageInfo: DamageInfo | null): void {
    this.stopPoisonedEffects()

    this.setWakeFrame(this.getObject(), UPDATE_SLEEP_FOREVER)
  }

  onBodyDamageStateChange(_damageInfo: DamageInfo | null, _oldState: BodyDamageType, _newState: BodyDamageType): void {}

  /** Disabled conditions to process (we should still poison disabled things) */
  override getDisabledTypesToProcess(): DisabledMaskType { return DISABLEDMASK_ALL }

  override update(): UpdateSleepTime {
    const d = this.getPoisonedBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()

    // we aren't poisoned, so nevermind
    if (this.m_poisonOverallStopFrame === 0) return UPDATE_SLEEP_FOREVER

    if (this.m_poisonDamageFrame !== 0 && now >= this.m_poisonDamageFrame) {
      // If it is time to do damage, then do it and reset the damage timer
      const damage = new DamageInfo()
      damage.in.m_amount = this.m_poisonDamageAmount
      damage.in.m_sourceID = this.m_poisonSource
      damage.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE // Not poison, as that will infect us again
      damage.in.m_damageFXOverride = DamageType.DAMAGE_POISON // but this will ensure that the right effect is played
      damage.in.m_deathType = this.m_deathType
      this.getObject()!.attemptDamage(damage)

      this.m_poisonDamageFrame = (now + d.m_poisonDamageIntervalData) >>> 0
    }

    // If we are now at zero we need to turn off our special effects...
    // unless the poison killed us, then we continue to be a pulsating toxic pus ball
    if (this.m_poisonOverallStopFrame !== 0 && now >= this.m_poisonOverallStopFrame && !this.getObject()!.isEffectivelyDead()) this.stopPoisonedEffects()

    return this.calcSleepTime()
  }

  calcSleepTime(): UpdateSleepTime {
    // UPDATE_SLEEP requires a count-of-frames, not an absolute-frame, so subtract 'now'
    const now = G.TheGameLogic!.getFrame()
    if (this.m_poisonOverallStopFrame === 0 || this.m_poisonOverallStopFrame === now) return UPDATE_SLEEP_FOREVER
    return this.frameToSleepTime(this.m_poisonDamageFrame, this.m_poisonOverallStopFrame)
  }

  startPoisonedEffects(damageInfo: DamageInfo | null): void {
    const d = this.getPoisonedBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()

    // We are going to take the damage dealt by the original poisoner every so often for a while.
    this.m_poisonDamageAmount = damageInfo!.out.m_actualDamageDealt

    this.m_poisonOverallStopFrame = (now + d.m_poisonDurationData) >>> 0

    // If we are getting re-poisoned, don't reset the damage counter if running, but do set it if unset
    if (this.m_poisonDamageFrame !== 0) this.m_poisonDamageFrame = Math.min(this.m_poisonDamageFrame, (now + d.m_poisonDamageIntervalData) >>> 0)
    else this.m_poisonDamageFrame = (now + d.m_poisonDamageIntervalData) >>> 0

    this.m_deathType = damageInfo!.in.m_deathType
    if (Pro.repairs) this.m_poisonSource = damageInfo!.in.m_sourceID

    const myDrawable = this.getObject()!.getDrawable()
    if (myDrawable) myDrawable.setTintStatus(TintStatus.TINT_STATUS_POISONED)

    this.setWakeFrame(this.getObject(), this.calcSleepTime())
  }

  stopPoisonedEffects(): void {
    this.m_poisonDamageFrame = 0
    this.m_poisonOverallStopFrame = 0
    this.m_poisonDamageAmount = 0
    this.m_poisonSource = ObjectID.INVALID_ID

    const myDrawable = this.getObject()!.getDrawable()
    if (myDrawable) myDrawable.clearTintStatus(TintStatus.TINT_STATUS_POISONED)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = Pro.repairs ? 3 : 2
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // poisoned damage frame
    xfer!.xferUnsignedInt(refTo(this, 'm_poisonDamageFrame'))

    // poison overall stop frame
    xfer!.xferUnsignedInt(refTo(this, 'm_poisonOverallStopFrame'))

    // poison damage amount
    xfer!.xferReal(refTo(this, 'm_poisonDamageAmount'))

    if (version.value >= 2) xfer!.xferUser_Ref(refTo(this, 'm_deathType'), XferType.Enum)
    if (version.value >= 3) xfer!.xferObjectID(refTo(this, 'm_poisonSource'))
  }

  /** Load post process */
  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
