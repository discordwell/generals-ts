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

// Translated to TypeScript and changed: Damage.cpp and Damage.h. The flags of the kinds of death stand in deathtypeflags.ts, the names of the kinds of damage in enums.ts.
// Whoever asks getDamageTypeFlag(flags, dt) in the C++ asks flags.test(dt) here.

import {
  Coord3D, DamageType, DamageTypeFlags, DeathType, G, ObjectID, ObjectStatusTypes, Snapshot, type ThingTemplate, type Xfer, XferMode, XferType, ref, refTo, RTS,
} from './all.ts'

/**
 * Empty until GameEngine::init is done. A module data that takes it as its default while the INI files are read gets no kind of damage, and only one from a map.ini gets all.
 * In the reference it is full from the start.
 */
export const DAMAGE_TYPE_FLAGS_ALL = new DamageTypeFlags()

export function SET_ALL_DAMAGE_TYPE_BITS(m: DamageTypeFlags): void {
  m.clear()
  m.flip()
}

export function initDamageTypeFlags(): void {
  SET_ALL_DAMAGE_TYPE_BITS(DAMAGE_TYPE_FLAGS_ALL)
}

/** Instead of checking against a single damage type, gather the question here so we can have more than one */
export function IsSubdualDamage(type: DamageType): boolean {
  if (RTS.GENERALS) return false
  switch (type) {
    case DamageType.DAMAGE_SUBDUAL_MISSILE:
    case DamageType.DAMAGE_SUBDUAL_VEHICLE:
    case DamageType.DAMAGE_SUBDUAL_BUILDING:
    case DamageType.DAMAGE_SUBDUAL_UNRESISTABLE:
      return true
  }

  return false
}

/** Does this type of damage go to internalChangeHealth? */
export function IsHealthDamagingDamage(type: DamageType): boolean {
  switch (type) {
    case DamageType.DAMAGE_STATUS:
    case DamageType.DAMAGE_SUBDUAL_MISSILE:
    case DamageType.DAMAGE_SUBDUAL_VEHICLE:
    case DamageType.DAMAGE_SUBDUAL_BUILDING:
    case DamageType.DAMAGE_SUBDUAL_UNRESISTABLE:
    case DamageType.DAMAGE_KILLPILOT:
    case DamageType.DAMAGE_KILL_GARRISONED:
      return false
  }

  return true
}

/** Our own: what goes on and harms tick by tick, and what is no harm. Poison comes as UNRESISTABLE (PoisonedBehavior). */
const NO_BLOWS: readonly DamageType[] = [
  DamageType.DAMAGE_RADIATION, DamageType.DAMAGE_FLAME, DamageType.DAMAGE_MICROWAVE, DamageType.DAMAGE_POISON, DamageType.DAMAGE_UNRESISTABLE, DamageType.DAMAGE_WATER, DamageType.DAMAGE_HEALING, DamageType.DAMAGE_PENALTY,
]
/** Whether he feels it at once: our own men start at a blow (docs/own-models.md). */
export const isBlow = (type: DamageType): boolean => IsHealthDamagingDamage(type) && !NO_BLOWS.includes(type)

/** Damage info inputs */
export class DamageInfoInput extends Snapshot {
  /** source of the damage */
  m_sourceID: ObjectID = ObjectID.INVALID_ID
  /** source of the damage (the template). */
  m_sourceTemplate: ThingTemplate | null = null
  /** Player mask of m_sourceID. */
  m_sourcePlayerMask: number = 0
  /** type of damage */
  m_damageType: DamageType = DamageType.DAMAGE_EXPLOSION
  /** If status damage, what type */
  m_damageStatusType: ObjectStatusTypes = ObjectStatusTypes.OBJECT_STATUS_NONE
  /** If not marked as the default of Unresistable, the damage type to use in doDamageFX instead of the real damage type */
  m_damageFXOverride: DamageType = DamageType.DAMAGE_UNRESISTABLE
  /** if this kills us, death type to be used */
  m_deathType: DeathType = DeathType.DEATH_NORMAL
  /** # value of how much damage to inflict */
  m_amount: number = 0
  /** will always cause object to die regardless of damage. */
  m_kill: boolean = false

  // These are used for damage causing shockwave, forcing units affected to be pushed around
  /** This represents the incoming damage vector */
  m_shockWaveVector: Coord3D = new Coord3D()
  /** This represents the amount of shockwave created by the damage. 0 = no shockwave, 1.0 = shockwave equal to damage. */
  m_shockWaveAmount: number = 0
  /** This represents the effect radius of the shockwave. */
  m_shockWaveRadius: number = 0
  /** This represents the taper off effect of the shockwave at the tip of the radius. 0.0 means shockwave is 0% at the radius edge. */
  m_shockWaveTaperOff: number = 0

  /** operator= */
  set(that: DamageInfoInput): this {
    this.m_sourceID = that.m_sourceID
    this.m_sourceTemplate = that.m_sourceTemplate
    this.m_sourcePlayerMask = that.m_sourcePlayerMask
    this.m_damageType = that.m_damageType
    this.m_damageStatusType = that.m_damageStatusType
    this.m_damageFXOverride = that.m_damageFXOverride
    this.m_deathType = that.m_deathType
    this.m_amount = that.m_amount
    this.m_kill = that.m_kill
    this.m_shockWaveVector.set(that.m_shockWaveVector)
    this.m_shockWaveAmount = that.m_shockWaveAmount
    this.m_shockWaveRadius = that.m_shockWaveRadius
    this.m_shockWaveTaperOff = that.m_shockWaveTaperOff
    return this
  }

  override crc(xfer: Xfer | null): void {}

  /** Version 2: damage FX override. */
  override xfer(xfer: Xfer): void {
    const currentVersion = RTS.GENERALS ? 1 : 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    xfer.xferObjectID(refTo(this, 'm_sourceID'))
    xfer.xferUser_Ref(refTo(this, 'm_sourcePlayerMask'), XferType.UnsignedShort)
    xfer.xferUser_Ref(refTo(this, 'm_damageType'), XferType.Enum)
    if (version.value >= 2) xfer.xferUser_Ref(refTo(this, 'm_damageFXOverride'), XferType.Enum)
    xfer.xferUser_Ref(refTo(this, 'm_deathType'), XferType.Enum)
    xfer.xferReal(refTo(this, 'm_amount'))

    // kill no matter what (old versions default to false). A fault of the C++: it asks for the current version, so it always reads.
    if (RTS.GENERALS) return
    xfer.xferBool(refTo(this, 'm_kill'))

    xfer.xferUser_Ref(refTo(this, 'm_damageStatusType'), XferType.Enum)

    xfer.xferCoord3D(this.m_shockWaveVector)
    xfer.xferReal(refTo(this, 'm_shockWaveAmount'))
    xfer.xferReal(refTo(this, 'm_shockWaveRadius'))
    xfer.xferReal(refTo(this, 'm_shockWaveTaperOff'))

    if (version.value >= 3) {
      const thingString = ref(this.m_sourceTemplate ? this.m_sourceTemplate.getName() : '')
      xfer.xferAsciiString(thingString)
      if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_sourceTemplate = G.TheThingFactory!.findTemplate(thingString.value)
    }
  }

  override loadPostProcess(): void {}
}

/** Damage info outputs */
export class DamageInfoOutput extends Snapshot {
  /** the damage we tried to apply to object (after multipliers and such). Visual effects want this one. */
  m_actualDamageDealt: number = 0
  /** the value of m_actualDamageDealt, but clipped to the max health remaining of the obj. */
  m_actualDamageClipped: number = 0
  /** if true, no damage was done at all (generally due to being InactiveBody) */
  m_noEffect: boolean = false

  /** operator= */
  set(that: DamageInfoOutput): this {
    this.m_actualDamageDealt = that.m_actualDamageDealt
    this.m_actualDamageClipped = that.m_actualDamageClipped
    this.m_noEffect = that.m_noEffect
    return this
  }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferReal(refTo(this, 'm_actualDamageDealt'))
    xfer.xferReal(refTo(this, 'm_actualDamageClipped'))
    xfer.xferBool(refTo(this, 'm_noEffect'))
  }

  override loadPostProcess(): void {}
}

/** DamageInfo is a descriptor of damage we're trying to inflict: what the caller has to provide, and what came of it. */
export class DamageInfo extends Snapshot {
  in: DamageInfoInput = new DamageInfoInput()
  out: DamageInfoOutput = new DamageInfoOutput()

  /** operator= */
  set(that: DamageInfo): this {
    this.in.set(that.in)
    this.out.set(that.out)
    return this
  }

  override crc(xfer: Xfer | null): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)

    xfer.xferSnapshot(this.in)
    xfer.xferSnapshot(this.out)
  }

  override loadPostProcess(): void {}
}
