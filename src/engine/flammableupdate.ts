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

// Translated to TypeScript and changed: FlammableUpdate.cpp and FlammableUpdate.h.

import {
  AudioEventRTS, type BodyDamageType, DamageInfo, type DamageModuleInterface, DamageType, DeathType, type FieldParse, type FireSpreadUpdate, FlammabilityStatusType, G, INI, LOGICFRAMES_PER_SECOND,
  MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, StaticNameKey, type Thing, UPDATE_SLEEP,
  UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, XferType, ref, refTo, Pro, ObjectID,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('FlammableUpdate')
const key_FireSpreadUpdate = new StaticNameKey('FireSpreadUpdate')

const AFLAME = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_AFLAME)
const BURNED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_BURNED)

const dataFieldParse: readonly FieldParse<FlammableUpdateModuleData>[] = [
  ['BurnedDelay', INI.parseDurationUnsignedInt, null, 'm_burnedDelay'],
  ['AflameDuration', INI.parseDurationUnsignedInt, null, 'm_aflameDuration'],
  ['AflameDamageDelay', INI.parseDurationUnsignedInt, null, 'm_aflameDamageDelay'],
  ['AflameDamageAmount', INI.parseInt, null, 'm_aflameDamageAmount'],
  ['BurningSoundName', INI.parseAsciiString, null, 'm_burningSoundName'],
  ['FlameDamageLimit', INI.parseReal, null, 'm_flameDamageLimitData'],
  ['FlameDamageExpiration', INI.parseDurationUnsignedInt, null, 'm_flameDamageExpirationDelay'],
  [null, null, null, 0],
]

export class FlammableUpdateModuleData extends UpdateModuleData {
  /** How long before I am ::Burned.  0 means never */
  m_burnedDelay = 0
  /** How long I stay ::Aflame.  Independent of Burned. When aflame wears out is when I check to be normal or burned, so my model can change to burned while I am still aflame. */
  m_aflameDuration = 0
  /** While ::Aflame, I take damage this often.  If 0, never. */
  m_aflameDamageDelay = 0
  m_aflameDamageAmount = 0
  m_burningSoundName = ''
  m_flameDamageLimitData = 20
  m_flameDamageExpirationDelay = LOGICFRAMES_PER_SECOND * 2

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Update that manages Aflame and Burned statuses and their effects */
export class FlammableUpdate extends UpdateModule implements DamageModuleInterface {
  m_status: FlammabilityStatusType = FlammabilityStatusType.FS_NORMAL
  m_aflameEndFrame = 0
  m_burnedEndFrame = 0
  m_damageEndFrame = 0
  m_audioHandle = 0
  declare m_flameDamageLimit: number
  m_lastFlameDamageDealt = 0
  /** Not in the original: a closed fault. Who burns to death gives nothing to whoever has set him on fire. */
  m_flameSource: ObjectID = ObjectID.INVALID_ID

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_flameDamageLimit = this.getFlammableUpdateModuleData().m_flameDamageLimitData

    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    this.stopBurningSound()
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FlammableUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFlammableUpdateModuleData(): FlammableUpdateModuleData { return this.getModuleData() as FlammableUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FlammableUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, FlammableUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }
  override getDamage(): DamageModuleInterface | null { return this }

  /** Damage has been dealt, this is an opportunity to react to that damage */
  onDamage(damageInfo: DamageInfo): void {
    if (damageInfo.in.m_damageType === DamageType.DAMAGE_FLAME || damageInfo.in.m_damageType === DamageType.DAMAGE_PARTICLE_BEAM) {
      const now = G.TheGameLogic!.getFrame()
      if ((now - this.getFlammableUpdateModuleData().m_flameDamageExpirationDelay) >>> 0 > this.m_lastFlameDamageDealt) {
        // If it has been a long time since our last flame damage, reset the threshold
        this.m_flameDamageLimit = this.getFlammableUpdateModuleData().m_flameDamageLimitData
      }
      this.m_lastFlameDamageDealt = now
      if (Pro.repairs) this.m_flameSource = damageInfo.in.m_sourceID

      const me = this.getObject()!
      if (!me.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_AFLAME) && !me.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_BURNED)) {
        // If I'm not on fire, and I haven't burned up, see if I should try to catch fire.
        this.m_flameDamageLimit = fround(this.m_flameDamageLimit - damageInfo.out.m_actualDamageDealt)
        if (this.m_flameDamageLimit <= 0) this.tryToIgnite()
      }
    }
  }
  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  override update(): UpdateSleepTime {
    const me = this.getObject()!

    const now = G.TheGameLogic!.getFrame()
    const data = this.getFlammableUpdateModuleData()

    if (this.m_damageEndFrame !== 0 && now >= this.m_damageEndFrame) {
      this.m_damageEndFrame = (now + data.m_aflameDamageDelay) >>> 0
      this.doAflameDamage()
    }

    if (this.m_burnedEndFrame !== 0 && now >= this.m_burnedEndFrame) {
      // So this status is set, but I am still aflame on an independent timer.
      me.setStatus(BURNED)
      me.setModelConditionState(ModelConditionFlagType.MODELCONDITION_SMOLDERING)
    }

    if (this.m_aflameEndFrame !== 0 && now >= this.m_aflameEndFrame) {
      // This is the important one.  I am no longer on fire.
      // If I am burned, then I will never catch fire again. Otherwise I am free to burn again.
      if (me.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_BURNED)) this.m_status = FlammabilityStatusType.FS_BURNED
      else this.m_status = FlammabilityStatusType.FS_NORMAL
      this.stopBurningSound()
      me.clearStatus(AFLAME)
      me.getBodyModule()!.setAflame(false)
      me.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_AFLAME)
    }

    return this.calcSleepTime()
  }

  calcSleepTime(): UpdateSleepTime {
    const now = G.TheGameLogic!.getFrame()
    if (this.m_status === FlammabilityStatusType.FS_AFLAME && this.m_aflameEndFrame !== 0 && this.m_aflameEndFrame > now) {
      let soonest = this.m_aflameEndFrame
      if (this.m_burnedEndFrame !== 0 && this.m_burnedEndFrame < soonest && this.m_burnedEndFrame > now) soonest = this.m_burnedEndFrame
      if (this.m_damageEndFrame !== 0 && this.m_damageEndFrame < soonest && this.m_damageEndFrame > now) soonest = this.m_damageEndFrame
      // UPDATE_SLEEP requires a count-of-frames, not an absolute-frame, so subtract 'now'
      return UPDATE_SLEEP((soonest - now) | 0)
    } else return UpdateSleepTime.UPDATE_SLEEP_FOREVER
  }

  /** FireSpreadUpdate uses this too.  It is up to me to decide if I am burnable */
  tryToIgnite(): void {
    if (this.m_status === FlammabilityStatusType.FS_NORMAL) {
      const me = this.getObject()!
      me.setStatus(AFLAME)
      me.getBodyModule()!.setAflame(true)
      me.setModelConditionState(ModelConditionFlagType.MODELCONDITION_AFLAME)
      this.startBurningSound()

      const fu = this.getObject()!.findUpdateModule(key_FireSpreadUpdate.key()) as FireSpreadUpdate | null
      if (fu !== null) fu.startFireSpreading()

      this.m_status = FlammabilityStatusType.FS_AFLAME

      const data = this.getFlammableUpdateModuleData()
      const now = G.TheGameLogic!.getFrame()
      this.m_aflameEndFrame = (now + data.m_aflameDuration) >>> 0
      this.m_burnedEndFrame = data.m_burnedDelay ? (now + data.m_burnedDelay) >>> 0 : 0
      this.m_damageEndFrame = data.m_aflameDamageDelay ? (now + data.m_aflameDamageDelay) >>> 0 : 0

      this.setWakeFrame(this.getObject(), this.calcSleepTime())
    }
  }

  doAflameDamage(): void {
    const data = this.getFlammableUpdateModuleData()

    const info = new DamageInfo()
    info.in.m_amount = fround(data.m_aflameDamageAmount)
    // The reference takes INVALID_ID until the first flame damage that I take, so also for the first damage after a neighbour has lit me.
    info.in.m_sourceID = this.m_flameSource || this.getObject()!.getID()
    info.in.m_damageType = DamageType.DAMAGE_FLAME
    info.in.m_deathType = DeathType.DEATH_BURNED

    this.getObject()!.attemptDamage(info)
  }

  startBurningSound(): void {
    const data = this.getFlammableUpdateModuleData()

    const audio = AudioEventRTS.of_ObjectID(data.m_burningSoundName, this.getObject()!.getID())
    this.m_audioHandle = G.TheAudio!.addAudioEvent(audio)
  }

  stopBurningSound(): void {
    if (this.m_audioHandle) {
      G.TheAudio!.removeAudioEvent(this.m_audioHandle)
      this.m_audioHandle = 0
    }
  }

  /** Since we need to cheat sometimes and light something directly, ask if this would light */
  wouldIgnite(): boolean {
    if (this.m_status === FlammabilityStatusType.FS_NORMAL) return true

    return false
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = Pro.repairs ? 2 : 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferUser_Ref(refTo(this, 'm_status'), XferType.Enum)
    xfer.xferUnsignedInt(refTo(this, 'm_aflameEndFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_burnedEndFrame'))
    xfer.xferUnsignedInt(refTo(this, 'm_damageEndFrame'))
    xfer.xferReal(refTo(this, 'm_flameDamageLimit'))
    xfer.xferUnsignedInt(refTo(this, 'm_lastFlameDamageDealt'))
    if (version.value >= 2) xfer.xferObjectID(refTo(this, 'm_flameSource'))
  }
}
