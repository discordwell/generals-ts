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

// Translated to TypeScript and changed: BitFlags.h, BitFlagsIO.h, and the lists of names (s_bitNameList) of BitFlags.cpp, KindOf.cpp, DisabledTypes.cpp, ObjectStatusTypes.cpp,
// SpecialPower.cpp, WeaponSet.cpp and Damage.cpp.

import { compareNoCase } from './asciistring.ts'
import { ref, type Ref } from './ref.ts'

/** What is asked of INI and Xfer. */
interface Tokens {
  getNextToken(): string
  getNextTokenOrNull(): string | null
}
interface Xfer {
  getXferMode(): number
  xferVersion(versionData: Ref<number>, currentVersion: number): void
  xferInt(intData: Ref<number>): void
  xferAsciiString(asciiStringData: Ref<string>): void
  xferUser(data: Int32Array, dataSize: number): void
}
const XferMode = { XFER_SAVE: 1, XFER_LOAD: 2, XFER_CRC: 3 } as const

const kInit = 0

function bitCount(w: number): number {
  w -= (w >>> 1) & 0x55555555
  w = (w & 0x33333333) + ((w >>> 2) & 0x33333333)
  return Math.imul((w + (w >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24
}

/**
 * What the C++ has twice under one name: `set_BitFlags(that)` is `set(const BitFlags&)`, which adds the bits of the other, and `clear_BitFlags(that)` is
 * `clear(const BitFlags&)`, which takes them away. The operator `=` is therefore `assign`.
 */
export class BitFlags {
  declare readonly NUMBITS: number
  declare readonly s_bitNameList: readonly string[]
  // Thirty bits each, up to 150: a number with more is an object of its own in some browsers. They are fields and not an array, since hardly anything is asked more often.
  private m_0 = 0
  private m_1 = 0
  private m_2 = 0
  private m_3 = 0
  private m_4 = 0

  constructor(NUMBITS: number, s_bitNameList: readonly string[]) {
    this.NUMBITS = NUMBITS
    this.s_bitNameList = s_bitNameList
  }

  /** A copy as the C++ has them in memory: 64 bits a word in the reference, so always an even number of these. */
  get m_bits(): Int32Array {
    const { m_0, m_1, m_2, m_3, m_4 } = this
    return Int32Array.of(m_0 | (m_1 << 30), (m_1 >> 2) | (m_2 << 28), (m_2 >> 4) | (m_3 << 26), (m_3 >> 6) | (m_4 << 24)).subarray(0, ((this.NUMBITS + 63) >> 6) * 2)
  }

  /** Equal flags have equal sums. */
  sum(): number { return Math.imul(Math.imul(Math.imul(Math.imul(this.m_0, 31) + this.m_1, 31) + this.m_2, 31) + this.m_3, 31) + this.m_4 | 0 }

  clone(): this {
    return new (this.constructor as new () => this)().assign(this)
  }

  /** operator= */
  assign(that: this): this {
    this.m_0 = that.m_0
    this.m_1 = that.m_1
    this.m_2 = that.m_2
    this.m_3 = that.m_3
    this.m_4 = that.m_4
    return this
  }

  equals(that: this): boolean {
    return this.m_0 === that.m_0 && this.m_1 === that.m_1 && this.m_2 === that.m_2 && this.m_3 === that.m_3 && this.m_4 === that.m_4
  }

  /** As std::bitset does. */
  private check(i: number): void {
    if (i < 0 || i >= this.NUMBITS) throw new Error('out_of_range')
  }

  set(i: number, val: number | boolean = 1): void {
    this.check(i)
    const bit = 1 << i % 30
    switch ((i / 30) | 0) {
      case 0: this.m_0 = val ? this.m_0 | bit : this.m_0 & ~bit; break
      case 1: this.m_1 = val ? this.m_1 | bit : this.m_1 & ~bit; break
      case 2: this.m_2 = val ? this.m_2 | bit : this.m_2 & ~bit; break
      case 3: this.m_3 = val ? this.m_3 | bit : this.m_3 & ~bit; break
      case 4: this.m_4 = val ? this.m_4 | bit : this.m_4 & ~bit; break
    }
  }

  test(i: number): boolean {
    this.check(i)
    const bit = 1 << i % 30
    switch ((i / 30) | 0) {
      case 0: return (this.m_0 & bit) !== 0
      case 1: return (this.m_1 & bit) !== 0
      case 2: return (this.m_2 & bit) !== 0
      case 3: return (this.m_3 & bit) !== 0
      default: return (this.m_4 & bit) !== 0
    }
  }

  /** Are bits set in both? */
  testForAny(that: this): boolean {
    return ((this.m_0 & that.m_0) | (this.m_1 & that.m_1) | (this.m_2 & that.m_2) | (this.m_3 & that.m_3) | (this.m_4 & that.m_4)) !== 0
  }

  /** Are all bits of the other set here too? */
  testForAll(that: this): boolean {
    return ((~this.m_0 & that.m_0) | (~this.m_1 & that.m_1) | (~this.m_2 & that.m_2) | (~this.m_3 & that.m_3) | (~this.m_4 & that.m_4)) === 0
  }

  testForNone(that: this): boolean {
    return !this.testForAny(that)
  }

  size(): number {
    return this.NUMBITS
  }

  count(): number {
    return bitCount(this.m_0) + bitCount(this.m_1) + bitCount(this.m_2) + bitCount(this.m_3) + bitCount(this.m_4)
  }

  any(): boolean {
    return (this.m_0 | this.m_1 | this.m_2 | this.m_3 | this.m_4) !== 0
  }

  flip(): void {
    for (let i = 0; i < this.NUMBITS; i++) this.set(i, !this.test(i))
  }

  clear(): void {
    this.m_0 = this.m_1 = this.m_2 = this.m_3 = this.m_4 = 0
  }

  countIntersection(that: this): number {
    return bitCount(this.m_0 & that.m_0) + bitCount(this.m_1 & that.m_1) + bitCount(this.m_2 & that.m_2) + bitCount(this.m_3 & that.m_3) + bitCount(this.m_4 & that.m_4)
  }

  countInverseIntersection(that: this): number {
    return bitCount(~this.m_0 & that.m_0) + bitCount(~this.m_1 & that.m_1) + bitCount(~this.m_2 & that.m_2) + bitCount(~this.m_3 & that.m_3) + bitCount(~this.m_4 & that.m_4)
  }

  anyIntersectionWith(that: this): boolean {
    return this.testForAny(that)
  }

  clear_BitFlags(clr: this): void {
    this.m_0 &= ~clr.m_0
    this.m_1 &= ~clr.m_1
    this.m_2 &= ~clr.m_2
    this.m_3 &= ~clr.m_3
    this.m_4 &= ~clr.m_4
  }

  set_BitFlags(set: this): void {
    this.m_0 |= set.m_0
    this.m_1 |= set.m_1
    this.m_2 |= set.m_2
    this.m_3 |= set.m_3
    this.m_4 |= set.m_4
  }

  clearAndSet(clr: this, set: this): void {
    this.clear_BitFlags(clr)
    this.set_BitFlags(set)
  }

  testSetAndClear(mustBeSet: this, mustBeClear: this): boolean {
    return !this.testForAny(mustBeClear) && this.testForAll(mustBeSet)
  }

  getBitNameIfSet(i: number): string | null {
    return this.test(i) ? (this.s_bitNameList[i] ?? null) : null
  }

  setBitByName(token: string): boolean {
    const i = indexOfName(this.s_bitNameList, token)
    if (i >= 0) this.set(i)
    return i >= 0
  }

  buildDescription(str: Ref<string>): void {
    for (let i = 0; i < this.size(); ++i) {
      const bitName = this.getBitNameIfSet(i)
      if (bitName !== null) str.value += `${bitName},\n`
    }
  }

  /** `str` gets the tokens as they were read. */
  parse(ini: Tokens, str: Ref<string> | null): void {
    if (str) str.value = ''
    let foundNormal = false
    let foundAddOrSub = false
    for (let token = ini.getNextTokenOrNull(); token !== null; token = ini.getNextTokenOrNull()) {
      if (str) str.value += (str.value && ' ') + token
      if (compareNoCase(token, 'NONE') === 0) {
        if (foundNormal || foundAddOrSub) throw new Error('INI_INVALID_NAME_LIST: you may not mix normal and +- ops in bitstring lists')
        this.clear()
        break
      }
      if (token[0] === '+' || token[0] === '-') {
        if (foundNormal) throw new Error('INI_INVALID_NAME_LIST: you may not mix normal and +- ops in bitstring lists')
        this.set(scanIndexList(token.slice(1), this.s_bitNameList), token[0] === '+')
        foundAddOrSub = true
      } else {
        if (foundAddOrSub) throw new Error('INI_INVALID_NAME_LIST: you may not mix normal and +- ops in bitstring lists')
        if (!foundNormal) this.clear()
        this.set(scanIndexList(token, this.s_bitNameList), 1)
        foundNormal = true
      }
    }
  }

  xfer(xfer: Xfer): void {
    const currentVersion = 1
    xfer.xferVersion(ref<number>(currentVersion), currentVersion)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      xfer.xferInt(ref(this.count()))
      for (let i = 0; i < this.size(); ++i) {
        const bitName = this.getBitNameIfSet(i)
        if (bitName !== null) xfer.xferAsciiString(ref(bitName))
      }
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      this.clear()
      const c = ref(0)
      xfer.xferInt(c)
      const string = ref('')
      for (let i = 0; i < c.value; ++i) {
        xfer.xferAsciiString(string)
        if (!this.setBitByName(string.value)) throw new Error(`XFER_READ_ERROR: invalid bit name ${string.value}`)
      }
    } else if (xfer.getXferMode() === XferMode.XFER_CRC) {
      // sizeof( this ) in the C++ is the size of a pointer: 8 in the reference, which has 64 bits, and 4 in the original. So only the first 64 bits count.
      xfer.xferUser(this.m_bits, 8)
    } else throw new Error('XFER_MODE_UNKNOWN')
  }
}

function indexOfName(names: readonly string[], token: string): number {
  return names.findIndex(name => compareNoCase(name, token) === 0)
}

/** INI::scanIndexList */
function scanIndexList(token: string, names: readonly string[]): number {
  const i = indexOfName(names, token)
  if (i < 0) throw new Error(`INI_INVALID_DATA: ${token}`)
  return i
}

/** `typedef BitFlags<NUMBITS> X;` is `class X extends BitFlagsOf(NUMBITS, names) {}`, and then `new X(X.kInit, bit, bit)`. */
export function BitFlagsOf(NUMBITS: number, s_bitNameList: readonly string[] = []) {
  return class extends BitFlags {
    static readonly kInit = kInit

    constructor(_k: typeof kInit = kInit, ...indices: number[]) {
      super(NUMBITS, s_bitNameList)
      for (const i of indices) this.set(i)
    }

    static getBitNames(): readonly string[] {
      return s_bitNameList
    }

    static getNameFromSingleBit(i: number): string | null {
      return (i >= 0 && i < NUMBITS && s_bitNameList[i]) || null
    }

    static getSingleBitFromName(token: string): number {
      return indexOfName(s_bitNameList, token)
    }

    static parseFromINI(ini: Tokens, _instance: unknown, store: Ref<BitFlags>, _userData?: unknown): void {
      store.value.parse(ini, null)
    }

    /** Stores the index of the one bit. */
    static parseSingleBitFromINI(ini: Tokens, _instance: unknown, store: Ref<number>, _userData?: unknown): void {
      store.value = scanIndexList(ini.getNextToken(), s_bitNameList)
    }
  }
}

const ModelConditionFlags_s_bitNameList =
  'TOPPLED FRONTCRUSHED BACKCRUSHED DAMAGED REALLYDAMAGED RUBBLE SPECIAL_DAMAGED NIGHT SNOW PARACHUTING GARRISONED ENEMYNEAR WEAPONSET_VETERAN WEAPONSET_ELITE ' +
  'WEAPONSET_HERO WEAPONSET_CRATEUPGRADE_ONE WEAPONSET_CRATEUPGRADE_TWO WEAPONSET_PLAYER_UPGRADE DOOR_1_OPENING DOOR_1_CLOSING DOOR_1_WAITING_OPEN DOOR_1_WAITING_TO_CLOSE ' +
  'DOOR_2_OPENING DOOR_2_CLOSING DOOR_2_WAITING_OPEN DOOR_2_WAITING_TO_CLOSE DOOR_3_OPENING DOOR_3_CLOSING DOOR_3_WAITING_OPEN DOOR_3_WAITING_TO_CLOSE DOOR_4_OPENING ' +
  'DOOR_4_CLOSING DOOR_4_WAITING_OPEN DOOR_4_WAITING_TO_CLOSE ATTACKING PREATTACK_A FIRING_A BETWEEN_FIRING_SHOTS_A RELOADING_A PREATTACK_B FIRING_B BETWEEN_FIRING_SHOTS_B ' +
  'RELOADING_B PREATTACK_C FIRING_C BETWEEN_FIRING_SHOTS_C RELOADING_C TURRET_ROTATE POST_COLLAPSE MOVING DYING AWAITING_CONSTRUCTION PARTIALLY_CONSTRUCTED ' +
  'ACTIVELY_BEING_CONSTRUCTED PRONE FREEFALL ACTIVELY_CONSTRUCTING CONSTRUCTION_COMPLETE RADAR_EXTENDING RADAR_UPGRADED PANICKING AFLAME SMOLDERING BURNED DOCKING ' +
  'DOCKING_BEGINNING DOCKING_ACTIVE DOCKING_ENDING CARRYING FLOODED LOADED JETAFTERBURNER JETEXHAUST PACKING UNPACKING DEPLOYED OVER_WATER POWER_PLANT_UPGRADED CLIMBING ' +
  'SOLD RAPPELLING ARMED POWER_PLANT_UPGRADING SPECIAL_CHEERING CONTINUOUS_FIRE_SLOW CONTINUOUS_FIRE_MEAN CONTINUOUS_FIRE_FAST RAISING_FLAG CAPTURED EXPLODED_FLAILING ' +
  'EXPLODED_BOUNCING SPLATTED USING_WEAPON_A USING_WEAPON_B USING_WEAPON_C PREORDER CENTER_TO_LEFT LEFT_TO_CENTER CENTER_TO_RIGHT RIGHT_TO_CENTER RIDER1 RIDER2 RIDER3 ' +
  'RIDER4 RIDER5 RIDER6 RIDER7 RIDER8 STUNNED_FLAILING STUNNED SECOND_LIFE JAMMED ARMORSET_CRATEUPGRADE_ONE ARMORSET_CRATEUPGRADE_TWO USER_1 USER_2 DISGUISED'
export class ModelConditionFlags extends BitFlagsOf(117, ModelConditionFlags_s_bitNameList.split(' ')) {
  declare private readonly tag: 'ModelConditionFlags'
}

const ArmorSetFlags_s_bitNameList =
  'VETERAN ELITE HERO PLAYER_UPGRADE WEAK_VERSUS_BASEDEFENSES SECOND_LIFE CRATE_UPGRADE_ONE CRATE_UPGRADE_TWO'
export class ArmorSetFlags extends BitFlagsOf(8, ArmorSetFlags_s_bitNameList.split(' ')) {
  declare private readonly tag: 'ArmorSetFlags'
}

const WeaponSetFlags_s_bitNameList =
  'VETERAN ELITE HERO PLAYER_UPGRADE CRATEUPGRADE_ONE CRATEUPGRADE_TWO VEHICLE_HIJACK CARBOMB MINE_CLEARING_DETAIL WEAPON_RIDER1 WEAPON_RIDER2 WEAPON_RIDER3 WEAPON_RIDER4 ' +
  'WEAPON_RIDER5 WEAPON_RIDER6 WEAPON_RIDER7 WEAPON_RIDER8'
export class WeaponSetFlags extends BitFlagsOf(17, WeaponSetFlags_s_bitNameList.split(' ')) {
  declare private readonly tag: 'WeaponSetFlags'
}

const DamageTypeFlags_s_bitNameList =
  'EXPLOSION CRUSH ARMOR_PIERCING SMALL_ARMS GATTLING RADIATION FLAME LASER SNIPER POISON HEALING UNRESISTABLE WATER DEPLOY SURRENDER HACK KILL_PILOT PENALTY FALLING MELEE ' +
  'DISARM HAZARD_CLEANUP PARTICLE_BEAM TOPPLING INFANTRY_MISSILE AURORA_BOMB LAND_MINE JET_MISSILES STEALTHJET_MISSILES MOLOTOV_COCKTAIL COMANCHE_VULCAN SUBDUAL_MISSILE ' +
  'SUBDUAL_VEHICLE SUBDUAL_BUILDING SUBDUAL_UNRESISTABLE MICROWAVE KILL_GARRISONED STATUS'
export class DamageTypeFlags extends BitFlagsOf(38, DamageTypeFlags_s_bitNameList.split(' ')) {
  declare private readonly tag: 'DamageTypeFlags'
}

const KindOfMaskType_s_bitNameList =
  'OBSTACLE SELECTABLE IMMOBILE CAN_ATTACK STICK_TO_TERRAIN_SLOPE CAN_CAST_REFLECTIONS SHRUBBERY STRUCTURE INFANTRY VEHICLE AIRCRAFT HUGE_VEHICLE DOZER HARVESTER ' +
  'COMMANDCENTER LINEBUILD SALVAGER WEAPON_SALVAGER TRANSPORT BRIDGE LANDMARK_BRIDGE BRIDGE_TOWER PROJECTILE PRELOAD NO_GARRISON WAVEGUIDE WAVE_EFFECT NO_COLLIDE REPAIR_PAD ' +
  'HEAL_PAD STEALTH_GARRISON CASH_GENERATOR DRAWABLE_ONLY MP_COUNT_FOR_VICTORY REBUILD_HOLE SCORE SCORE_CREATE SCORE_DESTROY NO_HEAL_ICON CAN_RAPPEL PARACHUTABLE ' +
  'CAN_BE_REPULSED MOB_NEXUS IGNORED_IN_GUI CRATE CAPTURABLE CLEARED_BY_BUILD SMALL_MISSILE ALWAYS_VISIBLE UNATTACKABLE MINE CLEANUP_HAZARD PORTABLE_STRUCTURE ' +
  'ALWAYS_SELECTABLE ATTACK_NEEDS_LINE_OF_SIGHT WALK_ON_TOP_OF_WALL DEFENSIVE_WALL FS_POWER FS_FACTORY FS_BASE_DEFENSE FS_TECHNOLOGY AIRCRAFT_PATH_AROUND LOW_OVERLAPPABLE ' +
  'FORCEATTACKABLE AUTO_RALLYPOINT TECH_BUILDING POWERED PRODUCED_AT_HELIPAD DRONE CAN_SEE_THROUGH_STRUCTURE BALLISTIC_MISSILE CLICK_THROUGH SUPPLY_SOURCE_ON_PREVIEW ' +
  'PARACHUTE GARRISONABLE_UNTIL_DESTROYED BOAT IMMUNE_TO_CAPTURE HULK SHOW_PORTRAIT_WHEN_CONTROLLED SPAWNS_ARE_THE_WEAPONS CANNOT_BUILD_NEAR_SUPPLIES SUPPLY_SOURCE ' +
  'REVEAL_TO_ALL DISGUISER INERT HERO IGNORES_SELECT_ALL DONT_AUTO_CRUSH_INFANTRY CLIFF_JUMPER FS_SUPPLY_DROPZONE FS_SUPERWEAPON FS_BLACK_MARKET FS_SUPPLY_CENTER ' +
  'FS_STRATEGY_CENTER MONEY_HACKER ARMOR_SALVAGER REVEALS_ENEMY_PATHS BOOBY_TRAP FS_FAKE FS_INTERNET_CENTER BLAST_CRATER PROP OPTIMIZED_TREE FS_ADVANCED_TECH FS_BARRACKS ' +
  'FS_WARFACTORY FS_AIRFIELD AIRCRAFT_CARRIER NO_SELECT REJECT_UNMANNED CANNOT_RETALIATE TECH_BASE_DEFENSE EMP_HARDENED DEMOTRAP CONSERVATIVE_BUILDING IGNORE_DOCKING_BONES'
export class KindOfMaskType extends BitFlagsOf(116, KindOfMaskType_s_bitNameList.split(' ')) {
  declare private readonly tag: 'KindOfMaskType'
}

const DisabledMaskType_s_bitNameList =
  'DEFAULT DISABLED_HACKED DISABLED_EMP DISABLED_HELD DISABLED_PARALYZED DISABLED_UNMANNED DISABLED_UNDERPOWERED DISABLED_FREEFALL DISABLED_AWESTRUCK DISABLED_BRAINWASHED ' +
  'DISABLED_SUBDUED DISABLED_SCRIPT_DISABLED DISABLED_SCRIPT_UNDERPOWERED'
export class DisabledMaskType extends BitFlagsOf(13, DisabledMaskType_s_bitNameList.split(' ')) {
  declare private readonly tag: 'DisabledMaskType'
}

const ObjectStatusMaskType_s_bitNameList =
  'NONE DESTROYED CAN_ATTACK UNDER_CONSTRUCTION UNSELECTABLE NO_COLLISIONS NO_ATTACK AIRBORNE_TARGET PARACHUTING REPULSOR HIJACKED AFLAME BURNED WET IS_FIRING_WEAPON ' +
  'IS_BRAKING STEALTHED DETECTED CAN_STEALTH SOLD UNDERGOING_REPAIR RECONSTRUCTING MASKED IS_ATTACKING USING_ABILITY IS_AIMING_WEAPON NO_ATTACK_FROM_AI IGNORING_STEALTH ' +
  'IS_CARBOMB DECK_HEIGHT_OFFSET STATUS_RIDER1 STATUS_RIDER2 STATUS_RIDER3 STATUS_RIDER4 STATUS_RIDER5 STATUS_RIDER6 STATUS_RIDER7 STATUS_RIDER8 FAERIE_FIRE KILLING_SELF ' +
  'REASSIGN_PARKING BOOBY_TRAPPED IMMOBILE DISGUISED DEPLOYED'
export class ObjectStatusMaskType extends BitFlagsOf(45, ObjectStatusMaskType_s_bitNameList.split(' ')) {
  declare private readonly tag: 'ObjectStatusMaskType'
}

const SpecialPowerMaskType_s_bitNameList =
  'SPECIAL_INVALID SPECIAL_DAISY_CUTTER SPECIAL_PARADROP_AMERICA SPECIAL_CARPET_BOMB SPECIAL_CLUSTER_MINES SPECIAL_EMP_PULSE SPECIAL_NAPALM_STRIKE SPECIAL_CASH_HACK ' +
  'SPECIAL_NEUTRON_MISSILE SPECIAL_SPY_SATELLITE SPECIAL_DEFECTOR SPECIAL_TERROR_CELL SPECIAL_AMBUSH SPECIAL_BLACK_MARKET_NUKE SPECIAL_ANTHRAX_BOMB SPECIAL_SCUD_STORM ' +
  'SPECIAL_DEMORALIZE_OBSOLETE SPECIAL_CRATE_DROP SPECIAL_A10_THUNDERBOLT_STRIKE SPECIAL_DETONATE_DIRTY_NUKE SPECIAL_ARTILLERY_BARRAGE ' +
  'SPECIAL_MISSILE_DEFENDER_LASER_GUIDED_MISSILES SPECIAL_REMOTE_CHARGES SPECIAL_TIMED_CHARGES SPECIAL_HELIX_NAPALM_BOMB SPECIAL_HACKER_DISABLE_BUILDING ' +
  'SPECIAL_TANKHUNTER_TNT_ATTACK SPECIAL_BLACKLOTUS_CAPTURE_BUILDING SPECIAL_BLACKLOTUS_DISABLE_VEHICLE_HACK SPECIAL_BLACKLOTUS_STEAL_CASH_HACK ' +
  'SPECIAL_INFANTRY_CAPTURE_BUILDING SPECIAL_RADAR_VAN_SCAN SPECIAL_SPY_DRONE SPECIAL_DISGUISE_AS_VEHICLE SPECIAL_BOOBY_TRAP SPECIAL_REPAIR_VEHICLES ' +
  'SPECIAL_PARTICLE_UPLINK_CANNON SPECIAL_CASH_BOUNTY SPECIAL_CHANGE_BATTLE_PLANS SPECIAL_CIA_INTELLIGENCE SPECIAL_CLEANUP_AREA SPECIAL_LAUNCH_BAIKONUR_ROCKET ' +
  'SPECIAL_SPECTRE_GUNSHIP SPECIAL_GPS_SCRAMBLER SPECIAL_FRENZY SPECIAL_SNEAK_ATTACK SPECIAL_CHINA_CARPET_BOMB EARLY_SPECIAL_CHINA_CARPET_BOMB SPECIAL_LEAFLET_DROP ' +
  'EARLY_SPECIAL_LEAFLET_DROP EARLY_SPECIAL_FRENZY SPECIAL_COMMUNICATIONS_DOWNLOAD EARLY_SPECIAL_REPAIR_VEHICLES SPECIAL_TANK_PARADROP SUPW_SPECIAL_PARTICLE_UPLINK_CANNON ' +
  'AIRF_SPECIAL_DAISY_CUTTER NUKE_SPECIAL_CLUSTER_MINES NUKE_SPECIAL_NEUTRON_MISSILE AIRF_SPECIAL_A10_THUNDERBOLT_STRIKE AIRF_SPECIAL_SPECTRE_GUNSHIP ' +
  'INFA_SPECIAL_PARADROP_AMERICA SLTH_SPECIAL_GPS_SCRAMBLER AIRF_SPECIAL_CARPET_BOMB SUPR_SPECIAL_CRUISE_MISSILE LAZR_SPECIAL_PARTICLE_UPLINK_CANNON ' +
  'SUPW_SPECIAL_NEUTRON_MISSILE SPECIAL_BATTLESHIP_BOMBARDMENT'
export class SpecialPowerMaskType extends BitFlagsOf(67, SpecialPowerMaskType_s_bitNameList.split(' ')) {
  declare private readonly tag: 'SpecialPowerMaskType'
}

/** There are no names for the bits of upgrades. The reference has room for 512 of them, and Electronic Arts' code for 128, after which it ends in out_of_range. */
export class UpgradeMaskType extends BitFlagsOf(128) {
  declare private readonly tag: 'UpgradeMaskType'
}
