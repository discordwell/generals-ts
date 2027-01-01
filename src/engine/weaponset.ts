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

// Translated to TypeScript and changed: WeaponSet.cpp, WeaponSet.h, WeaponSetFlags.h and WeaponSetType.h. The list of names of WeaponSetFlags stands in bitflags.ts,
// TheWeaponSetTypeToModelConditionTypeMap in object.ts.

import {
  AbleToAttackType, CanAttackResult, CLEAR_KINDOFMASK, CommandSourceType, Coord3D, DamageType, DamageTypeFlags, type FieldParse, G, INI, isForcedAttack, KINDOFMASK_ANY_SET, KINDOFMASK_NONE,
  KindOfMaskType, KindOfType, ModelConditionFlags, ModelConditionFlagType, Object, ObjectScriptStatusBit, ObjectStatusTypes, ref, refTo, Relationship, Snapshot, TheCommandSourceMaskNames,
  TheWeaponSlotTypeNames, ThingTemplate, Weapon, WeaponAntiMaskType, WeaponChoiceCriteria, WeaponLockType, WeaponSetConditionType, WeaponSetFlags, WeaponSetType, WeaponSlotType, WeaponStatus,
  WeaponTemplate, Xfer, XferMode, XferType, RTS, Pro, isTruce,
} from './all.ts'

const { PRIMARY_WEAPON, WEAPONSLOT_COUNT } = WeaponSlotType

export class WeaponTemplateSet {
  /** needed for save/load */
  m_thingTemplate: ThingTemplate | null = null
  m_types = new WeaponSetFlags()
  m_template: (WeaponTemplate | null)[] = [null, null, null]
  m_autoChooseMask: number[] = [0, 0, 0]
  m_preferredAgainst: KindOfMaskType[] = [new KindOfMaskType(), new KindOfMaskType(), new KindOfMaskType()]
  m_isReloadTimeShared = false
  /** A weapon set so similar that it is safe to hold locks across */
  m_isWeaponLockSharedAcrossSets = false

  constructor() {
    this.clear()
  }

  /** What the C++ does when it copies a list of these. */
  clone(): WeaponTemplateSet {
    const set = new WeaponTemplateSet()
    set.m_thingTemplate = this.m_thingTemplate
    set.m_types = this.m_types.clone()
    set.m_template = [...this.m_template]
    set.m_autoChooseMask = [...this.m_autoChooseMask]
    set.m_preferredAgainst = this.m_preferredAgainst.map(mask => mask.clone())
    set.m_isReloadTimeShared = this.m_isReloadTimeShared
    set.m_isWeaponLockSharedAcrossSets = this.m_isWeaponLockSharedAcrossSets
    return set
  }

  friend_getThingTemplate(): ThingTemplate | null { return this.m_thingTemplate }
  friend_getWeaponSetFlags(): WeaponSetFlags { return this.m_types }

  clear(): void {
    this.m_isReloadTimeShared = false
    this.m_isWeaponLockSharedAcrossSets = false
    this.m_types.clear()
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      this.m_template[i] = null
      this.m_autoChooseMask[i] = 0xffffffff // by default, allow autochoosing from any CommandSource
      CLEAR_KINDOFMASK(this.m_preferredAgainst[i]) // by default, weapon isn't preferred against anything in particular
    }
  }

  hasAnyWeapons(): boolean {
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      if (this.m_template[i]) return true
    }
    return false
  }

  static parseWeapon(ini: INI, self: WeaponTemplateSet): void {
    const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
    INI.parseWeaponTemplate(ini, self, refTo(self.m_template, wslot), null)
  }

  static parseAutoChoose(ini: INI, self: WeaponTemplateSet): void {
    const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
    INI.parseBitString32(ini, self, refTo(self.m_autoChooseMask, wslot), TheCommandSourceMaskNames)
  }

  static parsePreferredAgainst(ini: INI, self: WeaponTemplateSet): void {
    const wslot = INI.scanIndexList(ini.getNextToken(), TheWeaponSlotTypeNames)
    KindOfMaskType.parseFromINI(ini, self, refTo(self.m_preferredAgainst, wslot), null)
  }

  parseWeaponTemplateSet(ini: INI, tt: ThingTemplate | null): void {
    ini.initFromINI(this, weaponTemplateSetFieldParse)
    this.m_thingTemplate = tt
  }

  testWeaponSetFlag(wst: WeaponSetType): boolean { return this.m_types.test(wst) }
  isSharedReloadTime(): boolean { return this.m_isReloadTimeShared }
  isWeaponLockSharedAcrossSets(): boolean { return this.m_isWeaponLockSharedAcrossSets }

  getNth(n: WeaponSlotType): WeaponTemplate | null { return this.m_template[n] }
  getNthCommandSourceMask(n: WeaponSlotType): number { return this.m_autoChooseMask[n] }
  getNthPreferredAgainstMask(n: WeaponSlotType): KindOfMaskType { return this.m_preferredAgainst[n] }

  getConditionsYesCount(): number { return 1 }
  getNthConditionsYes(i: number): WeaponSetFlags { return this.m_types }
}

const weaponTemplateSetFieldParse: readonly FieldParse<WeaponTemplateSet>[] = [
  ['Conditions', WeaponSetFlags.parseFromINI, null, 'm_types'],
  ['Weapon', WeaponTemplateSet.parseWeapon, null, 0],
  ['AutoChooseSources', WeaponTemplateSet.parseAutoChoose, null, 0],
  ['PreferredAgainst', WeaponTemplateSet.parsePreferredAgainst, null, 0],
  ['ShareWeaponReloadTime', INI.parseBool, null, 'm_isReloadTimeShared'],
  ['WeaponLockSharedAcrossSets', INI.parseBool, null, 'm_isWeaponLockSharedAcrossSets'],
  [null, null, null, 0],
]

const Nothing = [ModelConditionFlagType.MODELCONDITION_INVALID, ModelConditionFlagType.MODELCONDITION_INVALID, ModelConditionFlagType.MODELCONDITION_INVALID]
const Firing = [ModelConditionFlagType.MODELCONDITION_FIRING_A, ModelConditionFlagType.MODELCONDITION_FIRING_B, ModelConditionFlagType.MODELCONDITION_FIRING_C]
const Betweening = [ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_A, ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_B, ModelConditionFlagType.MODELCONDITION_BETWEEN_FIRING_SHOTS_C]
const Reloading = [ModelConditionFlagType.MODELCONDITION_RELOADING_A, ModelConditionFlagType.MODELCONDITION_RELOADING_B, ModelConditionFlagType.MODELCONDITION_RELOADING_C]
const PreAttack = [ModelConditionFlagType.MODELCONDITION_PREATTACK_A, ModelConditionFlagType.MODELCONDITION_PREATTACK_B, ModelConditionFlagType.MODELCONDITION_PREATTACK_C]
const Using = [ModelConditionFlagType.MODELCONDITION_USING_WEAPON_A, ModelConditionFlagType.MODELCONDITION_USING_WEAPON_B, ModelConditionFlagType.MODELCONDITION_USING_WEAPON_C]
const Lookup = [Nothing, Firing, Betweening, Reloading, PreAttack]

/** The results of getModelConditionForWeaponSlot, by condition and slot. */
const modelConditionForWeaponSlot = Lookup.map((conditions, a) => conditions.map((f, wslot) => {
  const flags = new ModelConditionFlags()
  if (f !== ModelConditionFlagType.MODELCONDITION_INVALID) flags.set(f)
  if (a !== WeaponSetConditionType.WSF_NONE) flags.set(Using[wslot])
  return flags
}))

export function getVictimAntiMask(victim: Object): number {
  if (victim.isKindOf(KindOfType.KINDOF_SMALL_MISSILE)) {
    // All missiles are also projectiles!
    return WeaponAntiMaskType.WEAPON_ANTI_SMALL_MISSILE
  } else if (victim.isKindOf(KindOfType.KINDOF_BALLISTIC_MISSILE)) {
    return WeaponAntiMaskType.WEAPON_ANTI_BALLISTIC_MISSILE
  } else if (victim.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
    return WeaponAntiMaskType.WEAPON_ANTI_PROJECTILE
  } else if (victim.isKindOf(KindOfType.KINDOF_MINE) || victim.isKindOf(KindOfType.KINDOF_DEMOTRAP)) {
    return WeaponAntiMaskType.WEAPON_ANTI_MINE | WeaponAntiMaskType.WEAPON_ANTI_GROUND
  } else if (victim.isAirborneTarget()) {
    if (victim.isKindOf(KindOfType.KINDOF_VEHICLE)) return WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_VEHICLE
    else if (victim.isKindOf(KindOfType.KINDOF_INFANTRY)) return WeaponAntiMaskType.WEAPON_ANTI_AIRBORNE_INFANTRY
    else if (victim.isKindOf(KindOfType.KINDOF_PARACHUTE)) return WeaponAntiMaskType.WEAPON_ANTI_PARACHUTE
    return 0
  } else {
    return WeaponAntiMaskType.WEAPON_ANTI_GROUND
  }
}

const s_targetPos = new Coord3D()
const s_goalPos = new Coord3D()

export class WeaponSet extends Snapshot {
  m_curWeaponTemplateSet: WeaponTemplateSet | null = null
  m_weapons: (Weapon | null)[] = [null, null, null]
  m_curWeapon: WeaponSlotType = PRIMARY_WEAPON
  m_curWeaponLockedStatus: WeaponLockType = WeaponLockType.NOT_LOCKED
  m_filledWeaponSlotMask = 0
  /** anti mask of all current weapons */
  m_totalAntiMask = 0
  /** damagetype mask of all current weapons */
  m_totalDamageTypeMask = new DamageTypeFlags()
  m_hasPitchLimit = false
  m_hasDamageWeapon = false

  override destroy(): void {
    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) this.m_weapons[i]?.destroy()
    super.destroy()
  }

  override crc(xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      const ttName = ref('')
      const wsFlags = new WeaponSetFlags()

      xfer.xferAsciiString(ttName)
      wsFlags.xfer(xfer)

      if (ttName.value === '') {
        this.m_curWeaponTemplateSet = null
      } else {
        // The reference takes the template's final override here, Electronic Arts' code the template itself.
        const tt = G.TheThingFactory!.findTemplate(ttName.value)
        if (tt === null) throw new Error('INI_INVALID_DATA')

        this.m_curWeaponTemplateSet = tt.findWeaponTemplateSet(wsFlags)
        if (this.m_curWeaponTemplateSet === null) throw new Error('INI_INVALID_DATA')
      }
    } else if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      const ttName = ref('') // leave 'em empty in case we're null
      const wsFlags = new WeaponSetFlags()
      if (this.m_curWeaponTemplateSet !== null) {
        const tt = this.m_curWeaponTemplateSet.friend_getThingTemplate()
        if (tt === null) throw new Error('INI_INVALID_DATA')

        ttName.value = tt.getName()
        wsFlags.assign(this.m_curWeaponTemplateSet.friend_getWeaponSetFlags())
      }
      xfer.xferAsciiString(ttName)
      wsFlags.xfer(xfer)
    }

    for (let i = 0; i < WEAPONSLOT_COUNT; ++i) {
      const hasWeaponInSlot = ref(this.m_weapons[i] !== null)
      xfer.xferBool(hasWeaponInSlot)
      if (hasWeaponInSlot.value) {
        if (xfer.getXferMode() === XferMode.XFER_LOAD && this.m_weapons[i] === null) {
          let wt = this.m_curWeaponTemplateSet!.getNth(i as WeaponSlotType)
          if (wt === null) wt = this.m_curWeaponTemplateSet!.getNth(PRIMARY_WEAPON)
          this.m_weapons[i] = G.TheWeaponStore!.allocateNewWeapon(wt, i as WeaponSlotType)
        }
        xfer.xferSnapshot(this.m_weapons[i])
      } else if (Pro.repairs && xfer.getXferMode() === XferMode.XFER_LOAD) {
        // A closed fault: a dozer begins with what clears mines, and has it again after loading when he had put it away.
        this.m_weapons[i]?.destroy()
        this.m_weapons[i] = null
      }
    }
    xfer.xferUser_Ref(refTo(this, 'm_curWeapon'), XferType.Enum)
    xfer.xferUser_Ref(refTo(this, 'm_curWeaponLockedStatus'), XferType.Enum)
    xfer.xferUnsignedInt(refTo(this, 'm_filledWeaponSlotMask'))
    xfer.xferInt(refTo(this, 'm_totalAntiMask'))
    if (RTS.GENERALS) {
      const mask = ref(this.m_totalDamageTypeMask.m_bits[0] >>> 0)
      xfer.xferUnsignedInt(mask)
      this.m_totalDamageTypeMask.clear()
      for (let i = 0; i < 32; ++i) if (mask.value & (1 << i)) this.m_totalDamageTypeMask.set(i)
    }
    // Twice in the C++ too, so m_hasPitchLimit is not saved.
    xfer.xferBool(refTo(this, 'm_hasDamageWeapon'))
    xfer.xferBool(refTo(this, 'm_hasDamageWeapon'))

    if (!RTS.GENERALS) this.m_totalDamageTypeMask.xfer(xfer)
  }

  override loadPostProcess(): void {}

  updateWeaponSet(obj: Object): void {
    const set = obj.getTemplate()!.findWeaponTemplateSet(obj.getWeaponSetFlags())
    if (set && set !== this.m_curWeaponTemplateSet) {
      if (!set.isWeaponLockSharedAcrossSets()) {
        this.releaseWeaponLock(WeaponLockType.LOCKED_PERMANENTLY) // release all locks. sorry!
        this.m_curWeapon = PRIMARY_WEAPON
      }
      this.m_filledWeaponSlotMask = 0
      this.m_totalAntiMask = 0
      this.m_totalDamageTypeMask.clear()
      this.m_hasPitchLimit = false
      this.m_hasDamageWeapon = false
      for (let i = WEAPONSLOT_COUNT - 1; i >= PRIMARY_WEAPON; --i) {
        const deleted = this.m_weapons[i]
        deleted?.destroy()
        this.m_weapons[i] = null

        if (set.getNth(i as WeaponSlotType)) {
          let weapon = G.TheWeaponStore!.allocateNewWeapon(set.getNth(i as WeaponSlotType), i as WeaponSlotType)!
          // The memory pool puts the new weapon where the deleted one was, and AIAttackState compares addresses: a unit that attacks with a locked weapon goes on.
          if (deleted) weapon = globalThis.Object.assign(deleted, weapon)
          this.m_weapons[i] = weapon
          weapon.loadAmmoNow(obj) // start 'em all with full clips.
          this.m_filledWeaponSlotMask |= 1 << i
          this.m_totalAntiMask |= weapon.getAntiMask()
          this.m_totalDamageTypeMask.set(weapon.getDamageType())
          if (weapon.isPitchLimited()) this.m_hasPitchLimit = true
          if (weapon.isDamageWeapon()) this.m_hasDamageWeapon = true

          // no, do NOT set m_curWeapon here; always start with the cur weapon being primary, even if there is no primary
          // weapon. this is by design, to allow us to have units that have only "spell" weapons and no
          // "normal" weapons. (srj)
        }
      }
      this.m_curWeaponTemplateSet = set
    }
  }

  /** Nobody may change the result: it is the same object each time. */
  static getModelConditionForWeaponSlot(wslot: WeaponSlotType, a: WeaponSetConditionType): ModelConditionFlags {
    return modelConditionForWeaponSlot[a][wslot]
  }

  weaponSetOnWeaponBonusChange(source: Object | null): void {
    if (RTS.GENERALS) return
    if (Pro.repairs && source!.isReloadTimeShared()) {
      // A closed fault: the weapons share the reload of the one that has fired, and each of the others puts its own in the place of that.
      let last: Weapon | null = null
      for (const weapon of this.m_weapons) if (weapon && (!last || weapon.getLastReloadStartedFrame() > last.getLastReloadStartedFrame())) last = weapon
      last?.onWeaponBonusChange(source)
      return
    }
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon) weapon.onWeaponBonusChange(source)
    }
  }

  isAnyWithinTargetPitch(obj: Object | null, victim: Object | null): boolean {
    if (!this.m_hasPitchLimit) return true

    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon && weapon.isWithinTargetPitch(obj, victim)) return true
    }
    return false
  }

  /**
   * Determines if the unit has any weapon that could conceivably harm the victim. this does not take range, ammo, etc. into account, but immutable weapon properties,
   * such as "can you target airborne victims".
   */
  getAbleToAttackSpecificObject(attackType: AbleToAttackType, source: Object | null, victim: Object | null, commandSource: CommandSourceType, specificSlot: WeaponSlotType | -1 = -1): CanAttackResult {
    // basic sanity checks.
    if (!source || !victim || source.isEffectivelyDead() || victim.isEffectivelyDead() || source.isDestroyed() || victim.isDestroyed() || victim === source) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    if (Pro.truce !== 0 && isTruce(source.getControllingPlayer(), victim.getControllingPlayer())) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    const sameOwnerForceAttack = source.getControllingPlayer() === victim.getControllingPlayer() && isForcedAttack(attackType)

    // an "OBJECT_STATUS_MASKED" object is not really a valid target for attacking, this masked
    // status is an "override" that can be applied to objects that are otherwise totally valid targets
    if (victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_MASKED)) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    // And this is the KINDOF version, for things that aren't really game objects, but need to have "life"
    // so they can have lifetimeupdates and vision
    if (victim.isKindOf(KindOfType.KINDOF_UNATTACKABLE)) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    // this object is not currently auto-acquireable
    if (victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK_FROM_AI) && commandSource === CommandSourceType.CMD_FROM_AI) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    let allowStealthToPreventAttacks = true
    if (source.testStatus(ObjectStatusTypes.OBJECT_STATUS_IGNORING_STEALTH) || sameOwnerForceAttack) allowStealthToPreventAttacks = false
    if (isForcedAttack(attackType) && victim.isKindOf(KindOfType.KINDOF_DISGUISER)) {
      // force-attack allows you to attack disguised things, which also happen to be stealthed.
      // since we normally disallow attacking stealthed things (even via force-fire), we check
      // for disguised and explicitly ignore stealth in that case
      if (RTS.GENERALS ? victim.getStealth()?.isDisguised() : victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)) allowStealthToPreventAttacks = false
    }

    // If an object is stealthed and hasn't been detected yet, then it is not a valid target to fire on.
    if (allowStealthToPreventAttacks && victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) {
      if (!victim.isKindOf(KindOfType.KINDOF_DISGUISER)) {
        return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
      } else {
        // Exception case -- don't return false if we are a bomb truck disguised as an enemy vehicle.
        const update = victim.getStealth()
        if (update && update.isDisguised()) {
          const ourPlayer = source.getControllingPlayer()
          const otherPlayer = G.ThePlayerList!.getNthPlayer(update.getDisguisedPlayerIndex())
          if (ourPlayer && otherPlayer) {
            if (ourPlayer.getRelationship(otherPlayer.getDefaultTeam()) !== Relationship.ENEMIES) {
              // Our stealthed & undetected object is disguised as a unit not perceived to be our enemy.
              return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
            }
          }
        }
      }
    }

    // At least one of the following must be true:
    // -- victim is our enemy
    // -- victim is a non-allied Mine
    // -- attack mode is force attack
    // if none of the above is true, we can't attack. sorry!
    const r = source.getRelationship(victim)
    if (r !== Relationship.ENEMIES && !isForcedAttack(attackType) && !(victim.isKindOf(KindOfType.KINDOF_MINE) && r !== Relationship.ALLIES)) {
      // Only reject this if the command is from a player. If scripts or AI order attacks, they don't
      // care about relationships (and fixes broken scripts).
      if (commandSource === CommandSourceType.CMD_FROM_PLAYER && (!victim.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_TARGETABLE) || r === Relationship.ALLIES)) {
        // Unless the object has a map property that sets it to be targetable (and not allied), then give up.
        return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
      }
    }

    // if the victim is contained within an enclosing container, it cannot be attacked directly
    const victimsContainer = victim.getContainedBy()
    if (victimsContainer !== null && victimsContainer.getContain()!.isEnclosingContainerFor(victim)) return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE

    // check if the container has an apparent controller, that controller must be an enemy
    // (unless this is a force-attack)
    if (!isForcedAttack(attackType)) {
      const victimContain = victim.getContain()
      if (victimContain) {
        const victimApparentController = victimContain.getApparentControllingPlayer(source.getControllingPlayer())
        if (victimApparentController && source.getTeam()!.getRelationship(victimApparentController.getDefaultTeam()) !== Relationship.ENEMIES) {
          // As above.
          if (commandSource === CommandSourceType.CMD_FROM_PLAYER && (!victim.testScriptStatusBit(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_TARGETABLE) || r === Relationship.ALLIES)) {
            return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
          }
        }
      }
    }

    // Check if the shot itself is valid!
    return this.getAbleToUseWeaponAgainstTarget(attackType, source, victim, victim.getPosition(), commandSource, specificSlot)
  }

  /**
   * This is formerly the 2nd half of getAbleToAttackSpecificObject. This function is responsible for determining if our object is physically capable of attacking the target
   * and it supports both victim or position.
   */
  getAbleToUseWeaponAgainstTarget(attackType: AbleToAttackType, source: Object, victim: Object | null, pos: Coord3D | null, commandSource: CommandSourceType, specificSlot: WeaponSlotType | -1 = -1): CanAttackResult {
    // First determine if we are attacking an object or the ground and get the appropriate weapon anti mask.
    let targetAntiMask: number
    if (victim) {
      // Attacking a specific object -- get the victim's anti weapon mask!
      targetAntiMask = getVictimAntiMask(victim)

      // Make sure that the pos matches the victim!
      pos = victim.getPosition()
    } else {
      // Attacking the ground so this is obvious.
      targetAntiMask = WeaponAntiMaskType.WEAPON_ANTI_GROUND
    }

    // Objects that cannot move must be within range of target. KINDOF_SPAWNS_ARE_THE_WEAPONS stands for stinger soldiers, who would not turn if they were immobile.
    // contained soldiers are a lot like turrets in this sense: they should only attempt to acquire targets within range, even if their container is mobile.
    // For all others the range only tells whether the unit must move before firing.
    let withinAttackRange = false
    const containedBy = source.getContainedBy()
    let hasAWeaponInRange = false
    let hasAWeapon = false
    // The C++ looks at the current weapon in each round, and not at that of the slot.
    for (let slot = 0; slot < WEAPONSLOT_COUNT - 1; ++slot) {
      const weaponToTestForRange = this.m_weapons[this.m_curWeapon]
      if (weaponToTestForRange) {
        hasAWeapon = true
        if ((this.m_totalAntiMask & targetAntiMask) === 0) continue // we don't care to check for this weapon

        const contain = containedBy ? containedBy.getContain() : null
        // non enclosing garrison containers do not use firepoints. Lorenzen, 6/11/03
        if (contain && contain.isGarrisonable() && contain.isEnclosingContainerFor(source)) {
          // For contained things, we need to fake-move objects to the best garrison point in order
          // to get precise range checks.
          const targetPos = s_targetPos.set(pos!)
          const goalPos = s_goalPos
          if (contain.calcBestGarrisonPosition(goalPos, targetPos)) {
            withinAttackRange = weaponToTestForRange.isSourceObjectWithGoalPositionWithinAttackRange(source, goalPos, victim, targetPos)
          }
        } else if (victim) withinAttackRange = weaponToTestForRange.isWithinAttackRange(source, victim)
        else withinAttackRange = weaponToTestForRange.isWithinAttackRange_Object_Coord3D(source, pos)
        if (withinAttackRange) {
          hasAWeaponInRange = true
          break
        }
      }
    }

    if (source.isKindOf(KindOfType.KINDOF_IMMOBILE) || source.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS) || containedBy) {
      if (hasAWeapon && !hasAWeaponInRange && attackType !== AbleToAttackType.ATTACK_TUNNEL_NETWORK_GUARD) return CanAttackResult.ATTACKRESULT_INVALID_SHOT
    }

    let okResult: CanAttackResult = withinAttackRange ? CanAttackResult.ATTACKRESULT_POSSIBLE : CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING

    // ----- things we examine about SOURCE to determine legality of attack

    if (this.hasAnyDamageWeapon()) {
      if ((this.m_totalAntiMask & targetAntiMask) === 0) return CanAttackResult.ATTACKRESULT_INVALID_SHOT

      // If we don't have a victim, we are force attacking a position. Because
      // of the weapon mask check preceding this, the attack is possible!
      if (!victim) return okResult

      if (!this.isAnyWithinTargetPitch(source, victim)) return CanAttackResult.ATTACKRESULT_INVALID_SHOT

      let first: number
      let last: number
      if (this.isCurWeaponLocked()) {
        first = this.m_curWeapon
        last = this.m_curWeapon
      } else if (specificSlot !== -1) {
        first = specificSlot
        last = specificSlot
      } else {
        first = WEAPONSLOT_COUNT - 1
        last = PRIMARY_WEAPON
      }

      // Check each weapon, until we find one that can do damage (or fail)
      for (let i = first; i >= last; --i) {
        const weapon = this.m_weapons[i]
        if (weapon && weapon.estimateWeaponDamage(source, victim) !== 0) {
          // Kris: Aug 22, 2003
          // Surgical fix so Jarmen Kell doesn't get a targeting cursor on enemy vehicles unless he is in snipe mode.
          if (!RTS.GENERALS && weapon.getDamageType() === DamageType.DAMAGE_KILLPILOT && source.isKindOf(KindOfType.KINDOF_HERO) && this.m_curWeapon === PRIMARY_WEAPON && specificSlot === -1) continue

          return okResult
        }
      }
    }

    // Do a check to see if we have an occupied container (garrisoned building, transport that allows passengers to fire).
    const contain = source.getContain()
    if (contain && contain.isPassengerAllowedToFire()) {
      // Loop through each member and if just one of them can attack the specific target, then
      // we are good to go!
      const items = contain.getContainedItemsList()
      if (items) {
        for (const garrisonedMember of items) {
          if (garrisonedMember!.isAbleToAttack()) {
            const result = garrisonedMember!.getAbleToUseWeaponAgainstTarget(attackType, victim, pos, commandSource)
            if (result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) return result
          }
        }
      }
    }

    // Do a check to see if we have a hive object that has slaved objects.
    const spawnInterface = source.getSpawnBehaviorInterface()
    if (spawnInterface && spawnInterface.getCanAnySlavesUseWeaponAgainstTarget(attackType, victim, pos, commandSource) === CanAttackResult.ATTACKRESULT_POSSIBLE) {
      // srj sez: this bit is intended to fix the situation where you have a stinger site
      // selected and get the "attack if I move" cursor against an enemy. since the stinger site can't
      // move or fire, you shouldn't really EVER get this cursor for it.
      if (source.isKindOf(KindOfType.KINDOF_IMMOBILE) && source.isKindOf(KindOfType.KINDOF_SPAWNS_ARE_THE_WEAPONS) && okResult === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
        okResult = CanAttackResult.ATTACKRESULT_POSSIBLE
      }

      return okResult
    }

    // Oh well... guess not!
    return CanAttackResult.ATTACKRESULT_INVALID_SHOT
  }

  /**
   * Selects the best weapon for the given target, and sets it as the current weapon. A weapon that is not ready to fire right this moment should never be chosen if there is
   * another weapon that could be fired: readiness trumps criteria. The AI is recomputing this choice every frame.
   */
  chooseBestWeaponForTarget(obj: Object, victim: Object | null, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType): boolean {
    if (RTS.GENERALS && victim === null) return false
    if (this.isCurWeaponLocked()) return true // I have been forced into choosing a specific weapon, so it is right until someone says otherwise

    if (victim === null) {
      // Weapon lock is checked first for specific attack- ground powers.  Otherwise, we will reproduce the old behavior
      // and make only Primary attack the ground.
      this.m_curWeapon = PRIMARY_WEAPON
      return true
    }

    let found = false // A Ready weapon has been found
    let foundBackup = false // An unready, but valid weapon has been found

    let longestRange = 0
    let bestDamage = 0
    let longestRangeBackup = 0
    let bestDamageBackup = 0

    let currentDecision: WeaponSlotType = PRIMARY_WEAPON
    let currentDecisionBackup: WeaponSlotType = PRIMARY_WEAPON

    // go backwards, so that in the event of ties, the primary weapon is preferred
    for (let i = WEAPONSLOT_COUNT - 1; i >= PRIMARY_WEAPON; --i) {
      // First: eliminate the weapons that cannot be used.

      // no weapon in this slot.
      const weapon = this.m_weapons[i]
      if (!weapon) continue

      // weapon not allowed to be specified via this command source.
      const okSrcs = this.m_curWeaponTemplateSet!.getNthCommandSourceMask(i as WeaponSlotType)
      if ((okSrcs & (1 << cmdSource)) === 0) {
        // The C++ forgot the shift: this 4 is the bit of CMD_FROM_AI.
        if (RTS.GENERALS || !(okSrcs & CommandSourceType.CMD_DEFAULT_SWITCH_WEAPON)) continue
      }

      if (RTS.GENERALS && !weapon.isWithinAttackRange(obj, victim)) continue

      // weapon out of ammo.
      if (weapon.getStatus() === WeaponStatus.OUT_OF_AMMO && !weapon.getAutoReloadsClip()) continue

      // weapon not allowed to target this kind of thing.
      if (!(weapon.getAntiMask() & getVictimAntiMask(victim))) continue

      if (!weapon.isWithinTargetPitch(obj, victim)) continue

      let damage = weapon.estimateWeaponDamage(obj, victim)
      let attackRange = weapon.getAttackRange(obj)
      let weaponIsReady = weapon.getStatus() === WeaponStatus.READY_TO_FIRE

      const ai = obj.getAI()
      if (ai && ai.isWeaponSlotOnTurretAndAimingAtTarget(i as WeaponSlotType, victim)) weaponIsReady = false

      // weapon would do no damage against this target.
      // exception: 'unresistable' weapons are allowed to do zero damage.
      if (damage <= 0 && weapon.getDamageType() !== DamageType.DAMAGE_UNRESISTABLE) continue

      // if a weapon matches the magic "preferred" bits, it's ALWAYS preferred over other weapons, regardless
      // of actual damage/range. we accomplish this cheesily, by magnifying the damage/range, and by declaring
      // the weapon "ready" in a more liberal manner.
      const preferredAgainst = this.m_curWeaponTemplateSet!.getNthPreferredAgainstMask(i as WeaponSlotType)
      if (KINDOFMASK_ANY_SET(preferredAgainst) && victim.isKindOfMulti(preferredAgainst, KINDOFMASK_NONE)) {
        const HUGE_DAMAGE = 1e10 // wow, that's a lot of damage.
        const HUGE_RANGE = 1e10
        damage = HUGE_DAMAGE
        attackRange = HUGE_RANGE
        // preferred weapons are also kept if they are merely reloading. (if out of ammo, we can punt.)
        weaponIsReady = weapon.getStatus() !== WeaponStatus.OUT_OF_AMMO
      }

      switch (criteria) {
        case WeaponChoiceCriteria.PREFER_MOST_DAMAGE:
          if (!weaponIsReady) {
            // If this weapon is not ready, the best it can do is qualify as the Best Backup choice
            if (damage >= bestDamageBackup) {
              bestDamageBackup = damage
              currentDecisionBackup = i as WeaponSlotType
              foundBackup = true
            }
          } else {
            if (damage >= bestDamage) {
              bestDamage = damage
              currentDecision = i as WeaponSlotType
              found = true
            }
          }
          break
        case WeaponChoiceCriteria.PREFER_LONGEST_RANGE:
          if (!weaponIsReady) {
            if (attackRange > longestRangeBackup) {
              longestRangeBackup = attackRange
              currentDecisionBackup = i as WeaponSlotType
              foundBackup = true
            }
          } else {
            if (attackRange > longestRange) {
              longestRange = attackRange
              currentDecision = i as WeaponSlotType
              found = true
            }
          }
          break
      }
    }

    if (found) {
      // If we found a good best one, then just use it
      this.m_curWeapon = currentDecision
    } else if (foundBackup) {
      // No ready weapon was found, so return the most suitable unready one.
      this.m_curWeapon = currentDecisionBackup
      found = true
    } else {
      // No weapon at all was found, so we go back to primary.
      this.m_curWeapon = PRIMARY_WEAPON
    }

    return found
  }

  reloadAllAmmo(obj: Object | null, now: boolean): void {
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon !== null) {
        if (now) weapon.loadAmmoNow(obj)
        else weapon.reloadAmmo(obj)
      }
    }
  }

  /** Not in the C++: was the last shot not this weapon's? */
  hasShotWithAnother(weapon: Weapon): boolean { return this.m_weapons.some(other => other !== null && other !== weapon && other.getLastShotFrame() > weapon.getLastShotFrame()) }

  /** Not in the C++: a weapon whose files say so has all of them reloaded when it has rested, as in the original, and any other one only itself. */
  reloadRestedAmmo(obj: Object): void {
    const now = G.TheGameLogic!.getFrame()
    const hasRested = (weapon: Weapon, frames: number): boolean => frames > 0 && now >= weapon.getLastShotFrame() + frames
    if (this.m_weapons.some(weapon => weapon && hasRested(weapon, weapon.getAutoReloadWhenIdleFrames()))) this.reloadAllAmmo(obj, true)
    else for (const weapon of this.m_weapons) if (weapon && hasRested(weapon, weapon.getRestFrames(obj))) weapon.loadAmmoNow(obj)
  }
  /** Not in the C++: the next frame in which one of the weapons has rested for so long that it is reloaded, 0 when none has to be. Each rests for itself, while another one shoots. */
  getNextRest(obj: Object): number {
    const now = G.TheGameLogic!.getFrame()
    let next = 0
    for (const weapon of this.m_weapons) {
      const frames = weapon ? weapon.getAutoReloadWhenIdleFrames() || weapon.getRestFrames(obj) : 0, end = frames > 0 ? weapon!.getLastShotFrame() + frames : 0
      if (end > now && (next === 0 || end < next)) next = end
    }
    return next
  }

  isOutOfAmmo(): boolean {
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon === null) continue
      if (weapon.getStatus() !== WeaponStatus.OUT_OF_AMMO) return false
    }
    return true
  }

  hasAnyWeapon(): boolean { return this.m_filledWeaponSlotMask !== 0 }
  hasAnyDamageWeapon(): boolean { return this.m_hasDamageWeapon }
  hasWeaponToDealDamageType(typeToDeal: DamageType): boolean { return this.m_totalDamageTypeMask.test(typeToDeal) }
  isCurWeaponLocked(): boolean { return this.m_curWeaponLockedStatus !== WeaponLockType.NOT_LOCKED }
  getCurWeapon(): Weapon | null { return this.m_weapons[this.m_curWeapon] }
  getCurWeaponSlot(): WeaponSlotType { return this.m_curWeapon }

  findAmmoPipShowingWeapon(): Weapon | null {
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon && weapon.isShowsAmmoPips()) return weapon
    }
    return null
  }

  findWaypointFollowingCapableWeapon(): Weapon | null {
    for (let i = WEAPONSLOT_COUNT - 1; i >= PRIMARY_WEAPON; i--) {
      const weapon = this.m_weapons[i]
      if (weapon && weapon.isCapableOfFollowingWaypoint()) return weapon
    }
    return null
  }

  getNthCommandSourceMask(n: WeaponSlotType): number { return this.m_curWeaponTemplateSet ? this.m_curWeaponTemplateSet.getNthCommandSourceMask(n) : 0 }

  /** A special type of command demands that you use this (normally unchooseable) weapon until told otherwise. */
  setWeaponLock(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean {
    if (lockType === WeaponLockType.NOT_LOCKED) return false

    // Only the reference asks this: Electronic Arts' code reads behind the array.
    if (weaponSlot >>> 0 >= WEAPONSLOT_COUNT) return false

    // Verify the asked for weapon exists , choose it, and then lock it as choosen until unlocked
    if (this.m_weapons[weaponSlot] !== null) {
      if (lockType === WeaponLockType.LOCKED_PERMANENTLY) {
        this.m_curWeapon = weaponSlot
        this.m_curWeaponLockedStatus = lockType
      } else if (lockType === WeaponLockType.LOCKED_TEMPORARILY && this.m_curWeaponLockedStatus !== WeaponLockType.LOCKED_PERMANENTLY) {
        this.m_curWeapon = weaponSlot
        this.m_curWeaponLockedStatus = lockType
      }

      return true
    }

    return false
  }

  /**
   * Either we have successfully fired a full clip of our special attack, or we have switched weaponsets entirely, or any Player issued command besides special attack
   * has been given.
   */
  releaseWeaponLock(lockType: WeaponLockType): void {
    if (this.m_curWeaponLockedStatus === WeaponLockType.NOT_LOCKED) return // Nothing to do

    if (lockType === WeaponLockType.LOCKED_PERMANENTLY) {
      // all locks released.
      this.m_curWeaponLockedStatus = WeaponLockType.NOT_LOCKED
    } else if (lockType === WeaponLockType.LOCKED_TEMPORARILY) {
      // only unlocked if the current lock is temporary.
      if (this.m_curWeaponLockedStatus === WeaponLockType.LOCKED_TEMPORARILY) this.m_curWeaponLockedStatus = WeaponLockType.NOT_LOCKED
    }
  }

  getWeaponInWeaponSlot(wslot: WeaponSlotType): Weapon | null { return this.m_weapons[wslot] }

  /**
   * When an AIAttackState is over, it needs to clean up any weapons that might be in leech range mode
   * or else those weapons will have unlimited range!
   */
  clearLeechRangeModeForAllWeapons(): void {
    for (let i = 0; i < WEAPONSLOT_COUNT; i++) {
      const weapon = this.m_weapons[i]
      if (weapon) weapon.setLeechRangeActive(false)
    }
  }

  isSharedReloadTime(): boolean {
    if (this.m_curWeaponTemplateSet) return this.m_curWeaponTemplateSet.isSharedReloadTime()
    return false
  }
}
