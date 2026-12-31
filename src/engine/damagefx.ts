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

// Translated to TypeScript and changed: DamageFX.h, DamageFX.cpp.

import { DamageType, DamageTypeFlags_s_bitNameList, FXList, type FieldParse, G, INI, type NameKeyType, type Object, SubsystemInterface, TheVeterancyNames, VeterancyLevel, ref, stricmp, theTypeTable } from './all.ts'

export class DamageFX_DFX {
  /** if damage done is >= this, use major fx */
  m_amountForMajorFX: number = 0
  m_majorDamageFXList: FXList | null = null
  m_minorDamageFXList: FXList | null = null
  m_damageFXThrottleTime: number = 0

  clear(): void {
    this.m_amountForMajorFX = 0
    this.m_majorDamageFXList = null
    this.m_minorDamageFXList = null
    this.m_damageFXThrottleTime = 0
  }
}

type Names = readonly (string | null)[] | null

/** The four numbers that the C++ writes through references. */
function parseCommonStuff(ini: INI, names: Names): { vetFirst: number, vetLast: number, damageFirst: number, damageLast: number } {
  let vetFirst: number, vetLast: number, damageFirst: number, damageLast: number
  if (names) {
    vetFirst = INI.scanIndexList(ini.getNextToken(), names)
    vetLast = vetFirst
  } else {
    vetFirst = VeterancyLevel.LEVEL_FIRST
    vetLast = VeterancyLevel.LEVEL_LAST
  }

  const damageName = ini.getNextToken()
  if (stricmp(damageName, 'Default') === 0) {
    damageFirst = 0
    damageLast = DamageType.DAMAGE_NUM_TYPES - 1
  } else {
    // For an unknown name the original takes -1 and writes in front of the table. The reference stops, and so does this.
    damageFirst = INI.scanIndexList(damageName, DamageTypeFlags_s_bitNameList)
    damageLast = damageFirst
  }
  return { vetFirst, vetLast, damageFirst, damageLast }
}

/**
 * A DamageFX is an object used to describe how an object reacts to taking a particular type
 * of damage. (Note that "reacts" here implies only audio-video effects, not logic effects,
 * damage modifiers, etc.)
 */
export class DamageFX {
  m_dfx: DamageFX_DFX[][] = Array.from({ length: DamageType.DAMAGE_NUM_TYPES }, () => Array.from({ length: VeterancyLevel.LEVEL_COUNT }, () => new DamageFX_DFX()))

  clear(): void {
    for (let dt = 0; dt < DamageType.DAMAGE_NUM_TYPES; ++dt) {
      for (let v: number = VeterancyLevel.LEVEL_FIRST; v <= VeterancyLevel.LEVEL_LAST; ++v) this.m_dfx[dt]![v]!.clear()
    }
  }

  getDamageFXThrottleTime(t: DamageType, source: Object | null): number {
    return this.m_dfx[t]![source ? source.getVeterancyLevel() : VeterancyLevel.LEVEL_REGULAR]!.m_damageFXThrottleTime
  }

  /**
   * This is the main public access point to the system: when you want to execute the
   * a/v fx used for a specific damage type, call this method. (It is OK for source and/or
   * victim to be null, but you should pass them when available.)
   */
  doDamageFX(t: DamageType, damageAmount: number, source: Object | null, victim: Object | null): void {
    const fx = this.getDamageFXList(t, damageAmount, source)
    // since the victim is receiving the damage, it's the "primary" object.
    // the source is the "secondary" object -- unused by most fx, but could be
    // useful in some cases.
    FXList.doFXObj(fx, victim, source)
  }

  getDamageFXList(t: DamageType, damageAmount: number, source: Object | null): FXList | null {
    // if damage is zero, never do damage fx. this is by design, since "zero" damage can happen
    // with some special weapons, like the battleship, which is a "faux" weapon that never does damage.
    if (damageAmount === 0) return null

    const dfx = this.m_dfx[t]![source ? source.getVeterancyLevel() : VeterancyLevel.LEVEL_REGULAR]!
    return damageAmount >= dfx.m_amountForMajorFX ? dfx.m_majorDamageFXList : dfx.m_minorDamageFXList
  }

  getFieldParse(): readonly FieldParse<DamageFX>[] {
    return myFieldParse
  }

  static parseAmount(ini: INI, self: DamageFX, store: unknown, names: Names): void {
    const { vetFirst, vetLast, damageFirst, damageLast } = parseCommonStuff(ini, names)

    const amt = INI.scanReal(ini.getNextToken())

    for (let dt = damageFirst; dt <= damageLast; ++dt) {
      for (let v = vetFirst; v <= vetLast; ++v) self.m_dfx[dt]![v]!.m_amountForMajorFX = amt
    }
  }

  static parseMajorFXList(ini: INI, self: DamageFX, store: unknown, names: Names): void {
    const { vetFirst, vetLast, damageFirst, damageLast } = parseCommonStuff(ini, names)

    const fx = ref<FXList | null>(null)
    INI.parseFXList(ini, null, fx, null)

    for (let dt = damageFirst; dt <= damageLast; ++dt) {
      for (let v = vetFirst; v <= vetLast; ++v) self.m_dfx[dt]![v]!.m_majorDamageFXList = fx.value
    }
  }

  static parseMinorFXList(ini: INI, self: DamageFX, store: unknown, names: Names): void {
    const { vetFirst, vetLast, damageFirst, damageLast } = parseCommonStuff(ini, names)

    const fx = ref<FXList | null>(null)
    INI.parseFXList(ini, null, fx, null)

    for (let dt = damageFirst; dt <= damageLast; ++dt) {
      for (let v = vetFirst; v <= vetLast; ++v) self.m_dfx[dt]![v]!.m_minorDamageFXList = fx.value
    }
  }

  static parseTime(ini: INI, self: DamageFX, store: unknown, names: Names): void {
    const { vetFirst, vetLast, damageFirst, damageLast } = parseCommonStuff(ini, names)

    const t = ref(0)
    INI.parseDurationUnsignedInt(ini, null, t, null)

    for (let dt = damageFirst; dt <= damageLast; ++dt) {
      for (let v = vetFirst; v <= vetLast; ++v) self.m_dfx[dt]![v]!.m_damageFXThrottleTime = t.value
    }
  }
}

const myFieldParse: readonly FieldParse<DamageFX>[] = [
  ['AmountForMajorFX', DamageFX.parseAmount, null, 0],
  ['MajorFX', DamageFX.parseMajorFXList, null, 0],
  ['MinorFX', DamageFX.parseMinorFXList, null, 0],
  ['ThrottleTime', DamageFX.parseTime, null, 0],
  ['VeterancyAmountForMajorFX', DamageFX.parseAmount, TheVeterancyNames, 0],
  ['VeterancyMajorFX', DamageFX.parseMajorFXList, TheVeterancyNames, 0],
  ['VeterancyMinorFX', DamageFX.parseMinorFXList, TheVeterancyNames, 0],
  ['VeterancyThrottleTime', DamageFX.parseTime, TheVeterancyNames, 0],
  [null, null, null, 0],
]

/**
 * The "store" used to hold all the DamageFXs in existence. This is usually used when creating
 * an Object (actually, a Body module), but can be used at any time after that. (It is explicitly
 * OK to swap an Object's DamageFX out at any given time.)
 */
export class DamageFXStore extends SubsystemInterface {
  m_dfxmap: Map<NameKeyType, DamageFX> = new Map()

  override destroy(): void {
    this.m_dfxmap.clear()
    super.destroy()
  }

  /** Find the DamageFX with the given name. If no such DamageFX exists, return null. */
  findDamageFX(name: string): DamageFX | null {
    const namekey = G.TheNameKeyGenerator!.nameToKey(name)
    return this.m_dfxmap.get(namekey) ?? null
  }

  override init(): void {}
  override reset(): void {}
  override update(): void {}

  static parseDamageFXDefinition(ini: INI): void {
    const c = ini.getNextToken()
    const key = G.TheNameKeyGenerator!.nameToKey(c)
    const m_dfxmap = G.TheDamageFXStore!.m_dfxmap
    let dfx = m_dfxmap.get(key)
    if (dfx === undefined) m_dfxmap.set(key, (dfx = new DamageFX()))
    dfx.clear()
    ini.initFromINI(dfx, dfx.getFieldParse())
  }
}
theTypeTable.DamageFX = DamageFXStore.parseDamageFXDefinition
