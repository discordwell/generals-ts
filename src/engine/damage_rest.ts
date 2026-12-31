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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Damage.h. Take this line away when the file is translated.

import { Coord3D, DamageType, DamageTypeFlags, DeathType, ObjectID, ObjectStatusTypes, Snapshot, ThingTemplate, Xfer, blank, untranslated } from './all.ts'

export const DAMAGE_TYPE_FLAGS_NONE = new DamageTypeFlags()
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
  switch (type) {
    case DamageType.DAMAGE_SUBDUAL_MISSILE:
    case DamageType.DAMAGE_SUBDUAL_VEHICLE:
    case DamageType.DAMAGE_SUBDUAL_BUILDING:
    case DamageType.DAMAGE_SUBDUAL_UNRESISTABLE:
      return true
  }

  return false
}

export class DamageInfoInput extends Snapshot {
  m_sourceID: ObjectID = 0 as ObjectID
  m_sourceTemplate: ThingTemplate | null = null
  m_sourcePlayerMask: number = 0
  m_damageType: DamageType = 0 as DamageType
  m_damageStatusType: ObjectStatusTypes = 0 as ObjectStatusTypes
  m_damageFXOverride: DamageType = 0 as DamageType
  m_deathType: DeathType = 0 as DeathType
  m_amount: number = 0
  m_kill: boolean = false
  m_shockWaveVector: Coord3D = blank(() => new Coord3D())
  m_shockWaveAmount: number = 0
  m_shockWaveRadius: number = 0
  m_shockWaveTaperOff: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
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
  override crc(xfer: Xfer | null): void { return untranslated('DamageInfoInput::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DamageInfoInput::xfer') }
  override loadPostProcess(): void { return untranslated('DamageInfoInput::loadPostProcess') }
}

export class DamageInfoOutput extends Snapshot {
  m_actualDamageDealt: number = 0
  m_actualDamageClipped: number = 0
  m_noEffect: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  /** operator= */
  set(that: DamageInfoOutput): this {
    this.m_actualDamageDealt = that.m_actualDamageDealt
    this.m_actualDamageClipped = that.m_actualDamageClipped
    this.m_noEffect = that.m_noEffect
    return this
  }
  override crc(xfer: Xfer | null): void { return untranslated('DamageInfoOutput::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DamageInfoOutput::xfer') }
  override loadPostProcess(): void { return untranslated('DamageInfoOutput::loadPostProcess') }
}

export class DamageInfo extends Snapshot {
  in: DamageInfoInput = blank(() => new DamageInfoInput())
  out: DamageInfoOutput = blank(() => new DamageInfoOutput())
  /** operator= */
  set(that: DamageInfo): this {
    this.in.set(that.in)
    this.out.set(that.out)
    return this
  }
  override crc(xfer: Xfer | null): void { return untranslated('DamageInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('DamageInfo::xfer') }
  override loadPostProcess(): void { return untranslated('DamageInfo::loadPostProcess') }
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
