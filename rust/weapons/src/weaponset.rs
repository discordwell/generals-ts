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

//! Translated to Rust and changed: WeaponSet.cpp, and of Object.cpp what an object does with its weapons: which it has, which of them is best for a victim, whether it can harm him at all, and what is seen of its weapons.

use crate::*;
use bitflags::{DamageTypeFlags, ModelConditionFlags, WeaponSetFlags};
use enums::*;
use math::basetype::RTS;
use members::members;
use object::*;

const PRIMARY_WEAPON: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON;
/// The slots backwards, so that in the event of ties the primary weapon is preferred
const BACKWARDS: [WeaponSlotType; WEAPONSLOT_COUNT] = [WeaponSlotType::TERTIARY_WEAPON, WeaponSlotType::SECONDARY_WEAPON, WeaponSlotType::PRIMARY_WEAPON];

type Flag = ModelConditionFlagType;
/// Lookup of getModelConditionForWeaponSlot, by WeaponSetConditionType from WSF_FIRING on
const LOOKUP: [[Flag; WEAPONSLOT_COUNT]; 5] = [
    [Flag::MODELCONDITION_FIRING_A, Flag::MODELCONDITION_FIRING_B, Flag::MODELCONDITION_FIRING_C],
    [Flag::MODELCONDITION_BETWEEN_FIRING_SHOTS_A, Flag::MODELCONDITION_BETWEEN_FIRING_SHOTS_B, Flag::MODELCONDITION_BETWEEN_FIRING_SHOTS_C],
    [Flag::MODELCONDITION_RELOADING_A, Flag::MODELCONDITION_RELOADING_B, Flag::MODELCONDITION_RELOADING_C],
    [Flag::MODELCONDITION_PREATTACK_A, Flag::MODELCONDITION_PREATTACK_B, Flag::MODELCONDITION_PREATTACK_C],
    [Flag::MODELCONDITION_USING_WEAPON_A, Flag::MODELCONDITION_USING_WEAPON_B, Flag::MODELCONDITION_USING_WEAPON_C],
];
/// Of all conditions of this slot's weapon this one alone
fn setModelConditionForWeaponSlot(flags: &mut ModelConditionFlags, wslot: usize, a: WeaponSetConditionType) {
    LOOKUP.iter().for_each(|row| flags.set(row[wslot], false));
    if a != WeaponSetConditionType::WSF_NONE {
        flags.set(LOOKUP[a.0 as usize - 1][wslot], true);
        flags.set(LOOKUP[4][wslot], true)
    }
}
/// TheWeaponSetTypeToModelConditionTypeMap: what is seen of a set
fn modelConditionOf(wst: WeaponSetType) -> Option<Flag> {
    use WeaponSetType as T;
    Some(match wst {
        T::WEAPONSET_VETERAN => Flag::MODELCONDITION_WEAPONSET_VETERAN,
        T::WEAPONSET_ELITE => Flag::MODELCONDITION_WEAPONSET_ELITE,
        T::WEAPONSET_HERO => Flag::MODELCONDITION_WEAPONSET_HERO,
        T::WEAPONSET_PLAYER_UPGRADE => Flag::MODELCONDITION_WEAPONSET_PLAYER_UPGRADE,
        T::WEAPONSET_CRATEUPGRADE_ONE => Flag::MODELCONDITION_WEAPONSET_CRATEUPGRADE_ONE,
        T::WEAPONSET_CRATEUPGRADE_TWO => Flag::MODELCONDITION_WEAPONSET_CRATEUPGRADE_TWO,
        T::WEAPONSET_RIDER1 => Flag::MODELCONDITION_RIDER1,
        T::WEAPONSET_RIDER2 => Flag::MODELCONDITION_RIDER2,
        T::WEAPONSET_RIDER3 => Flag::MODELCONDITION_RIDER3,
        T::WEAPONSET_RIDER4 => Flag::MODELCONDITION_RIDER4,
        T::WEAPONSET_RIDER5 => Flag::MODELCONDITION_RIDER5,
        T::WEAPONSET_RIDER6 => Flag::MODELCONDITION_RIDER6,
        T::WEAPONSET_RIDER7 => Flag::MODELCONDITION_RIDER7,
        T::WEAPONSET_RIDER8 => Flag::MODELCONDITION_RIDER8,
        _ => return None,
    })
}

/// What is seen of all sets that somebody has: a veteran looks like one from his birth on.
pub fn looksOf(sets: &WeaponSetFlags) -> ModelConditionFlags {
    let all = (0..WeaponSetType::WEAPONSET_COUNT.0).map(WeaponSetType).filter(|set| sets.test(*set));
    ModelConditionFlags::of(all.filter_map(modelConditionOf))
}

/// What a weapon has to be made for to hit this one
pub fn getVictimAntiMask(w: &W, victim: Obj) -> u32 {
    use WeaponAntiMaskType as M;
    let is = |kind: KindOfType| Object::isKindOf(w, victim, kind);
    let mask = if is(KindOfType::KINDOF_SMALL_MISSILE) {
        M::WEAPON_ANTI_SMALL_MISSILE.0 // All missiles are also projectiles!
    } else if is(KindOfType::KINDOF_BALLISTIC_MISSILE) {
        M::WEAPON_ANTI_BALLISTIC_MISSILE.0
    } else if is(KindOfType::KINDOF_PROJECTILE) {
        M::WEAPON_ANTI_PROJECTILE.0
    } else if is(KindOfType::KINDOF_MINE) || is(KindOfType::KINDOF_DEMOTRAP) {
        M::WEAPON_ANTI_MINE.0 | M::WEAPON_ANTI_GROUND.0
    } else if !w[victim].isAirborneTarget() {
        M::WEAPON_ANTI_GROUND.0
    } else if is(KindOfType::KINDOF_VEHICLE) {
        M::WEAPON_ANTI_AIRBORNE_VEHICLE.0
    } else if is(KindOfType::KINDOF_INFANTRY) {
        M::WEAPON_ANTI_AIRBORNE_INFANTRY.0
    } else if is(KindOfType::KINDOF_PARACHUTE) {
        M::WEAPON_ANTI_PARACHUTE.0
    } else {
        0
    };
    mask as u32
}

pub fn isForcedAttack(t: AbleToAttackType) -> bool {
    t == AbleToAttackType::ATTACK_CONTINUED_TARGET_FORCED || t == AbleToAttackType::ATTACK_NEW_TARGET_FORCED
}
pub fn isPossible(result: CanAttackResult) -> bool {
    result == CanAttackResult::ATTACKRESULT_POSSIBLE || result == CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING
}

#[members(Weapons)]
impl Object {
    // ---- which weapons it has

    /// WeaponSet::updateWeaponSet
    pub fn updateWeaponSet(w: &mut Now, this: Obj) {
        let template = Object::getTemplate(w, this);
        let found = template.findWeaponTemplateSet(w[this].m_curWeaponSetFlags);
        let (Some(found), before) = (found, w[this].m_weaponSet.m_curWeaponTemplateSet) else { return };
        if Some(found) == before {
            return;
        }
        let set = &template.m_weaponTemplateSets[found as usize];
        let weaponSet = &mut w[this].m_weaponSet;
        if !set.m_isWeaponLockSharedAcrossSets {
            weaponSet.releaseWeaponLock(WeaponLockType::LOCKED_PERMANENTLY); // release all locks. sorry!
            weaponSet.m_curWeapon = PRIMARY_WEAPON
        }
        Self::makeWeapons(w, this, &set.m_template);
        w[this].m_weaponSet.m_curWeaponTemplateSet = Some(found)
    }
    /// Of updateWeaponSet the weapons themselves: these and no others, loaded.
    pub fn makeWeapons(w: &mut Now, this: Obj, templates: &[WeaponTemplateRef; WEAPONSLOT_COUNT]) {
        let weapons = w[this].m_weaponSet.m_weapons;
        let mut mask = (0, 0, DamageTypeFlags::NONE, false, false);
        for slot in BACKWARDS {
            let (i, weaponTemplate) = (slot.0 as usize, templates[slot.0 as usize]);
            if weaponTemplate.is_none() {
                // Who is promoted for a shot may lose the weapon that has fired it, and is asked about it until the frame is over.
                if let Some(deleted) = w[this].m_weaponSet.m_weapons[i].take() {
                    w.be(deleted).go()
                }
                continue;
            }
            let new = Weapon::new(w, weaponTemplate, slot);
            let isPitchLimited = new.m_pitchLimited;
            // The memory pool of the original puts the new weapon where the deleted one was, and AIAttackState compares addresses: a unit that attacks with a locked weapon goes on.
            let weapon = match weapons[i] {
                Some(deleted) => {
                    w[deleted] = new;
                    deleted
                }
                None => w.add(new, this),
            };
            w[this].m_weaponSet.m_weapons[i] = Some(weapon);
            let mut me = w.be(this);
            let weapon = me.mine(weapon);
            Weapon::loadAmmoNow(&mut me, weapon); // start 'em all with full clips.
            let t = &rules(w).TheWeaponStore[weaponTemplate];
            mask.0 |= 1 << i;
            mask.1 |= t.m_antiMask;
            mask.2.set(t.m_damageType, true);
            mask.3 |= isPitchLimited;
            mask.4 |= Weapon::isDamageWeapon(t)
        }
        let weaponSet = &mut w[this].m_weaponSet;
        (weaponSet.m_filledWeaponSlotMask, weaponSet.m_totalAntiMask, weaponSet.m_totalDamageTypeMask, weaponSet.m_hasPitchLimit, weaponSet.m_hasDamageWeapon) =
            mask
    }
    pub fn setWeaponSetFlag(w: &mut Now, this: Obj, wst: WeaponSetType, set: bool) {
        w[this].m_curWeaponSetFlags.set(wst, set);
        Self::updateWeaponSet(w, this);
        if let Some(condition) = modelConditionOf(wst) {
            w[this].m_modelCondition.set(condition, set)
        }
    }
    /// setWeaponBonusCondition and clearWeaponBonusCondition of whose turn it is
    pub fn changeWeaponBonusCondition(w: &mut W, wst: WeaponBonusConditionType, set: bool) {
        let me = w.me();
        let oldCondition = w[me].m_weaponBonusCondition;
        let newCondition = if set { oldCondition | 1 << wst.0 } else { oldCondition & !(1 << wst.0) };
        w[me].m_weaponBonusCondition = newCondition;
        // Our weapon bonus just changed, so we need to immediately update our weapons
        if oldCondition != newCondition {
            weaponSetOnWeaponBonusChange(w)
        }
    }
    pub fn setWeaponBonusCondition(w: &mut Now, this: Obj, wst: WeaponBonusConditionType, set: bool) {
        Self::changeWeaponBonusCondition(&mut w.be(this), wst, set)
    }
    pub fn reloadAllAmmo(w: &mut W, now: bool) {
        for weapon in w[w.me()].m_weaponSet.m_weapons.into_iter().flatten() {
            let weapon = w.mine(weapon);
            if now { Weapon::loadAmmoNow(w, weapon) } else { Weapon::reloadAmmo(w, weapon) }
        }
    }
    /// Not in the C++, a closed fault: a weapon whose files say so has all of them reloaded when it has rested, as in the original, and any other one only itself.
    pub fn reloadRestedAmmo(w: &mut W) {
        let (now, me) = (w.getFrame(), w.me().idx());
        let rested = |w: &W, weapon: Idx<Weapon>, frames: u32| frames > 0 && now >= w[weapon].m_lastFireFrame + frames;
        let weapons = w[me].m_weaponSet.m_weapons;
        if weapons.iter().flatten().any(|weapon| rested(w, *weapon, Weapon::template(w, *weapon).m_autoReloadWhenIdleFrames)) {
            return Self::reloadAllAmmo(w, true);
        }
        for weapon in weapons.into_iter().flatten() {
            if rested(w, weapon, Weapon::getRestFrames(w, weapon, me)) {
                let weapon = w.mine(weapon);
                Weapon::loadAmmoNow(w, weapon)
            }
        }
    }
    /// Not in the C++: the next frame in which one of the weapons has rested for so long that it is reloaded, 0 when none has to be. Each rests for itself, while another one shoots.
    pub fn getNextRest(w: &W) -> u32 {
        let (now, me) = (w.getFrame(), w.me().idx());
        let rest = |weapon: Idx<Weapon>| match Weapon::template(w, weapon).m_autoReloadWhenIdleFrames {
            0 => Weapon::getRestFrames(w, weapon, me),
            whenIdle => whenIdle,
        };
        let ends = w[me].m_weaponSet.m_weapons.into_iter().flatten().map(|weapon| (rest(weapon), w[weapon].m_lastFireFrame));
        ends.filter(|(rest, last)| *rest > 0 && last + rest > now).map(|(rest, last)| last + rest).min().unwrap_or(0)
    }
    pub fn isOutOfAmmo(w: &W, this: Obj) -> bool {
        w[this].m_weaponSet.m_weapons.into_iter().flatten().all(|weapon| Weapon::getStatus(w, weapon) == WeaponStatus::OUT_OF_AMMO)
    }
    pub fn getLargestWeaponRange(w: &W, this: Obj) -> Real {
        let ranges = w[this].m_weaponSet.m_weapons.into_iter().flatten().map(|weapon| Weapon::getAttackRange(w, weapon, this));
        ranges.fold(-1.0, |most, range| if range > most { range } else { most })
    }
    pub fn findWaypointFollowingCapableWeapon(w: &W, this: Obj) -> Option<Idx<Weapon>> {
        BACKWARDS
            .iter()
            .filter_map(|slot| w[this].m_weaponSet.getWeaponInWeaponSlot(*slot))
            .find(|weapon| Weapon::template(w, *weapon).m_capableOfFollowingWaypoint)
    }
    /// When an AIAttackState is over, it needs to clean up any weapons that might be in leech range mode or else those weapons will have unlimited range!
    pub fn clearLeechRangeModeForAllWeapons(w: &mut W) {
        for weapon in w[w.me()].m_weaponSet.m_weapons.into_iter().flatten() {
            if w[weapon].m_leechWeaponRangeActive {
                let weapon = w.mine(weapon);
                w[weapon].m_leechWeaponRangeActive = false
            }
        }
    }

    // ---- a shot

    /// return whether it has fired
    pub fn fireCurrentWeapon(w: &mut W, target: Target) -> bool {
        let me = w.me();
        let Some(weapon) = w[me].m_weaponSet.getCurWeapon().filter(|weapon| Weapon::getStatus(w, *weapon) == WeaponStatus::READY_TO_FIRE) else { return false };
        let weapon = w.mine(weapon);
        Self::fireOneWeapon(w, weapon, target);
        w[me].m_privateStatus &= !UNDETECTED_DEFECTOR; // My secret is out
        true
    }
    /// One of its weapons, and in macro mode as often as it was due since the last step.
    pub fn fireOneWeapon(w: &mut W, weapon: Mine<Weapon>, target: Target) {
        Self::fireOnce(w, weapon, target);
        let t = Weapon::template(w, weapon.idx());
        if w.isMacro() && (t.m_clipSize > 0 || t.m_minDelayBetweenShots > 0) {
            for _ in 0..16 {
                if Weapon::getStatus(w, weapon.idx()) != WeaponStatus::READY_TO_FIRE {
                    break;
                }
                Self::fireOnce(w, weapon, target)
            }
        }
    }
    /// With what the original does around it: the tracker counts, and a clip that is empty ends a lock.
    fn fireOnce(w: &mut W, weapon: Mine<Weapon>, target: Target) {
        let me = w.me();
        let victimID = target.object().map_or(ObjectID::INVALID_ID, |it| w.getID(it));
        let reloaded = Weapon::fireWeapon(w, weapon, target);
        FiringTracker::shotFired(w, weapon, victimID);
        if reloaded {
            w[me].m_weaponSet.releaseWeaponLock(WeaponLockType::LOCKED_TEMPORARILY) // release any temporary locks.
        }
    }
    pub fn preFireCurrentWeapon(w: &mut W, victim: Option<Obj>) {
        let me = w.me();
        // If we are going to be capable of firing our weapon NEXT frame, set the pre-attack up now. This gets called by AIAttackFireWeaponState::onEnter().. but the update happens next frame.
        if let Some(weapon) = w[me].m_weaponSet.getCurWeapon()
            && w.getFrame() + frames(w, 1) >= w[weapon].m_whenWeCanFireAgain
        {
            let weapon = w.mine(weapon);
            Weapon::preFireWeapon(w, weapon, victim);
            w[me].m_privateStatus &= !UNDETECTED_DEFECTOR // My secret is out
        }
    }
    pub fn getLastShotFiredFrame(w: &W, this: Obj) -> u32 {
        w[this].m_weaponSet.m_weapons.into_iter().flatten().map(|weapon| w[weapon].m_lastFireFrame).max().unwrap_or(0)
    }

    // ---- what is seen of its weapons

    pub fn setFiringConditionForCurrentWeapon(w: &mut W) {
        let me = w.me();
        let me = &mut w[me];
        setModelConditionForWeaponSlot(&mut me.m_modelCondition, me.m_weaponSet.m_curWeapon.0 as usize, WeaponSetConditionType::WSF_FIRING)
    }
    /// A weapon cannot be in charge of maintaining condition flags as it is all event driven. I will maintain my ModelCondition myself if it should change. Firing is set by firing logic, so I don't include it here. It is only the states
    /// that expire on timers that noone watches that I am concerned with.
    pub fn adjustModelConditionForWeaponStatus(w: &mut W) {
        let (now, me) = (w.getFrame(), w.me());
        for i in 0..WEAPONSLOT_COUNT {
            let Some(weapon) = w[me].m_weaponSet.m_weapons[i] else {
                if w[me].m_lastWeaponCondition[i] != WeaponSetConditionType::WSF_NONE {
                    w[me].m_lastWeaponCondition[i] = WeaponSetConditionType::WSF_NONE
                }
                continue;
            };
            // The original asks each weapon here how much is left in it, for its picture, and a weapon that is asked and has loaded notes that it has.
            let status = w[weapon].statusAt(now);
            if status != w[weapon].m_status && status != WeaponStatus::PRE_ATTACK {
                let weapon = w.mine(weapon);
                w[weapon].m_status = status
            }
            let conditionToSet = if i as i32 != w[me].m_weaponSet.m_curWeapon.0 {
                // if this isn't the current weapon, then we never set ANYTHING for it.
                WeaponSetConditionType::WSF_NONE
            } else if w[weapon].m_lastFireFrame == now {
                // yep, this overrides any weapon-status condition!
                WeaponSetConditionType::WSF_FIRING
            } else if !w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING) {
                // srj sez: not 100% sure about this one, but the problem is: say we were attacking, then issue a move command. if we didn't do this here, we might still have a 'firing' pose, because his weapon might be in 'reloading' mode.
                // since we're not attacking, however, we really don't care, so we just force the issue here.
                WeaponSetConditionType::WSF_NONE
            } else {
                match Weapon::getStatus(w, weapon) {
                    WeaponStatus::BETWEEN_FIRING_SHOTS => WeaponSetConditionType::WSF_BETWEEN,
                    WeaponStatus::RELOADING_CLIP => WeaponSetConditionType::WSF_RELOADING,
                    WeaponStatus::PRE_ATTACK => WeaponSetConditionType::WSF_PREATTACK,
                    // special case this: say we are firing in bursts: pow-pow-pow-pause, etc. then we might have a frame where we have reloaded and are ready-to-fire, but haven't fired yet this frame. in that case, use 'between' so we
                    // still have a firing pose, 'cuz if we use 'none' we will 'pop' back to idle for a frame. (srj)
                    // additional note: only do if aiming or firing, since we could also be in this state if we are approaching or pursuing a target! (srj)
                    WeaponStatus::READY_TO_FIRE
                        if w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_AIMING_WEAPON)
                            || w[me].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_FIRING_WEAPON) =>
                    {
                        WeaponSetConditionType::WSF_BETWEEN
                    }
                    _ => WeaponSetConditionType::WSF_NONE,
                }
            };
            if conditionToSet != w[me].m_lastWeaponCondition[i] {
                let me = &mut w[me];
                me.m_lastWeaponCondition[i] = conditionToSet;
                setModelConditionForWeaponSlot(&mut me.m_modelCondition, i, conditionToSet)
            }
        }
    }

    // ---- whom it can harm

    pub fn isAbleToAttack(w: &W, this: Obj) -> bool {
        let me = &w[this];
        let is = |kind: KindOfType| Object::isKindOf(w, this, kind);
        // For things that may or may not be able to normally attack, but are under a status condition. We can't fire if under construction or being sold
        if me.testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_ATTACK)
            || me.testStatus(ObjectStatusTypes::OBJECT_STATUS_UNDER_CONSTRUCTION)
            || me.testStatus(ObjectStatusTypes::OBJECT_STATUS_SOLD)
            || me.isDisabledByType(DisabledType::DISABLED_SUBDUED)
        {
            return false;
        }
        // if we're contained within a transport we cannot attack unless it specifically allows us
        if me.m_containedBy.and_then(|it| w[it].m_contain).is_some_and(|contain| !ContainModuleInterface::isPassengerAllowedToFire(w, contain, Some(this))) {
            return false;
        }
        // We can't fire if we, as a portable structure, are aptly disabled
        if is(KindOfType::KINDOF_PORTABLE_STRUCTURE) || is(KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
            if me.isDisabledByType(DisabledType::DISABLED_HACKED) || me.isDisabledByType(DisabledType::DISABLED_EMP) {
                return false;
            }
            // I must be a stinger soldier or similar: if my stinger site is subdued, so am I
            if is(KindOfType::KINDOF_INFANTRY)
                && w.findObjectByID(me.m_producerID).is_some_and(|slaver| w[slaver].isDisabledByType(DisabledType::DISABLED_SUBDUED))
            {
                return false;
            }
        }
        // We can't fire if all our weapons are disabled! Currently, only turreted weapons can be disabled. ONLY DO THIS CHECK IF OUR UNIT DOESN'T HAVE THE KINDOF_CAN_ATTACK flag... nuke cannons have disabled turrets when not deployed,
        // and need to be able to attack to deploy! Strategy centers can't attack when bombardment isn't active!
        if is(KindOfType::KINDOF_CAN_ATTACK) {
            return true; // for certain buildings
        }
        if let Some(ai) = me.m_ai
            && me.m_weaponSet.hasAnyWeapon()
        {
            let isEnabled = |slot: &WeaponSlotType| {
                me.m_weaponSet.getWeaponInWeaponSlot(*slot).is_some()
                    && AIUpdateInterface::getWhichTurretForWeaponSlot(w, ai, *slot).is_none_or(|tur| AIUpdateInterface::isTurretEnabled(w, ai, tur))
            };
            if !BACKWARDS.iter().any(isEnabled) {
                return false; // We failed to find any active weapons.
            }
        }
        // for garrisonned buildings that can attack sometimes
        if me.testStatus(ObjectStatusTypes::OBJECT_STATUS_CAN_ATTACK) {
            return true;
        }
        // for weaponless transports.  This will make me think I can, but I will check if I literally can by looking at passenger weapons in CanAttack.
        if me.m_contain.is_some_and(|contain| {
            ContainModuleInterface::getContainCount(w, contain) > 0 && ContainModuleInterface::isPassengerAllowedToFire(w, contain, Some(this))
        }) {
            return true;
        }
        // if we have AI and a weapon, assume we know how to use it
        if me.m_ai.is_some() && me.m_weaponSet.hasAnyWeapon() {
            return true;
        }
        SpawnBehavior_canAnySlavesAttack(w, this) || Object::getTemplate(w, this).m_enterGuard
    }

    /// Determines if the unit has any weapon that could conceivably harm the victim. this does not take range, ammo, etc. into account, but immutable weapon properties, such as "can you target airborne victims".
    pub fn getAbleToAttackSpecificObject(
        w: &W,
        this: Obj,
        attackType: AbleToAttackType,
        victim: Option<Obj>,
        commandSource: CommandSourceType,
    ) -> CanAttackResult {
        Self::getAbleToAttackSpecificObjectWith(w, this, attackType, victim, commandSource, None)
    }
    pub fn getAbleToAttackSpecificObjectWith(
        w: &W,
        this: Obj,
        attackType: AbleToAttackType,
        victim: Option<Obj>,
        commandSource: CommandSourceType,
        specificSlot: Option<WeaponSlotType>,
    ) -> CanAttackResult {
        const NOT_POSSIBLE: CanAttackResult = CanAttackResult::ATTACKRESULT_NOT_POSSIBLE;
        // basic sanity checks.
        let Some(victim) = victim else { return NOT_POSSIBLE };
        let (source, him) = (&w[this], &w[victim]);
        if source.isEffectivelyDead() || him.isEffectivelyDead() || source.isDestroyed() || him.isDestroyed() || victim == this {
            return NOT_POSSIBLE;
        }
        if isTruce(w, this, victim) {
            return NOT_POSSIBLE;
        }
        let isForced = isForcedAttack(attackType);
        let sameOwnerForceAttack = isForced && Object::getPlayerIndex(w, this) == Object::getPlayerIndex(w, victim);
        let isDisguiser = Object::isKindOf(w, victim, KindOfType::KINDOF_DISGUISER);
        // an "OBJECT_STATUS_MASKED" object is not really a valid target for attacking, this masked status is an "override" that can be applied to objects that are otherwise totally valid targets
        // And this is the KINDOF version, for things that aren't really game objects, but need to have "life" so they can have lifetimeupdates and vision
        if him.testStatus(ObjectStatusTypes::OBJECT_STATUS_MASKED)
            || Object::isKindOf(w, victim, KindOfType::KINDOF_UNATTACKABLE)
            // this object is not currently auto-acquireable
            || (him.testStatus(ObjectStatusTypes::OBJECT_STATUS_NO_ATTACK_FROM_AI) && commandSource == CommandSourceType::CMD_FROM_AI)
        {
            return NOT_POSSIBLE;
        }
        let mut allowStealthToPreventAttacks = !(source.testStatus(ObjectStatusTypes::OBJECT_STATUS_IGNORING_STEALTH) || sameOwnerForceAttack);
        // force-attack allows you to attack disguised things, which also happen to be stealthed. since we normally disallow attacking stealthed things (even via force-fire), we check for disguised and explicitly ignore stealth in that case
        // The first game does not know the status.
        let seemsToBe = if isDisguiser { StealthUpdate_getDisguisedPlayerIndex(w, victim) } else { None };
        if isForced && isDisguiser && if RTS::GENERALS() { seemsToBe.is_some() } else { him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DISGUISED) } {
            allowStealthToPreventAttacks = false
        }
        // If an object is stealthed and hasn't been detected yet, then it is not a valid target to fire on.
        if allowStealthToPreventAttacks
            && him.testStatus(ObjectStatusTypes::OBJECT_STATUS_STEALTHED)
            && !him.testStatus(ObjectStatusTypes::OBJECT_STATUS_DETECTED)
        {
            if !isDisguiser {
                return NOT_POSSIBLE;
            }
            // Exception case -- don't return false if we are a bomb truck disguised as an enemy vehicle.
            if let (Some(ours), Some(seemsToBe)) = (Object::getPlayerIndex(w, this), seemsToBe)
                && w.the::<PlayerList>().getRelationship(ours, seemsToBe) != Relationship::ENEMIES
            {
                // Our stealthed & undetected object is disguised as a unit not perceived to be our enemy.
                return NOT_POSSIBLE;
            }
        }
        // At least one of the following must be true: victim is our enemy, victim is a non-allied Mine, attack mode is force attack. if none of the above is true, we can't attack. sorry!
        let r = Object::getRelationship(w, this, victim);
        // Only reject this if the command is from a player. If scripts or AI order attacks, they don't care about relationships (and fixes broken scripts).
        // Unless the object has a map property that sets it to be targetable (and not allied), then give up.
        let isScriptTargetable = him.m_scriptStatus as i32 & ObjectScriptStatusBit::OBJECT_STATUS_SCRIPT_TARGETABLE.0 != 0;
        let isForbidden = commandSource == CommandSourceType::CMD_FROM_PLAYER && (!isScriptTargetable || r == Relationship::ALLIES);
        if r != Relationship::ENEMIES && !isForced && !(Object::isKindOf(w, victim, KindOfType::KINDOF_MINE) && r != Relationship::ALLIES) && isForbidden {
            return NOT_POSSIBLE;
        }
        // if the victim is contained within an enclosing container, it cannot be attacked directly
        if him.m_containedBy.and_then(|it| w[it].m_contain).is_some_and(|contain| ContainModuleInterface::isEnclosingContainerFor(w, contain, victim)) {
            return NOT_POSSIBLE;
        }
        // check if the container has an apparent controller, that controller must be an enemy (unless this is a force-attack)
        if !isForced
            && let (Some(contain), Some(ours)) = (him.m_contain, Object::getPlayerIndex(w, this))
            && let Some(apparent) = ContainModuleInterface::getApparentControllingPlayer(w, contain, ours)
            && let Some((team, theirs)) = source.m_team.zip(w[w.the::<PlayerList>().getNthPlayer(apparent)].m_defaultTeam)
            && Team::getRelationship(w, team, theirs) != Relationship::ENEMIES
            && isForbidden
        {
            return NOT_POSSIBLE;
        }
        // Check if the shot itself is valid!
        Self::getAbleToUseWeaponAgainstTarget(w, this, attackType, Target::Object(victim), commandSource, specificSlot)
    }

    /// This is formerly the 2nd half of getAbleToAttackSpecificObject. This function is responsible for determining if our object is physically capable of attacking the target and it supports both victim or position.
    pub fn getAbleToUseWeaponAgainstTarget(
        w: &W,
        this: Obj,
        attackType: AbleToAttackType,
        target: Target,
        commandSource: CommandSourceType,
        specificSlot: Option<WeaponSlotType>,
    ) -> CanAttackResult {
        let source = &w[this];
        let weaponSet = &source.m_weaponSet;
        // First determine if we are attacking an object or the ground and get the appropriate weapon anti mask.
        let targetAntiMask = target.object().map_or(WeaponAntiMaskType::WEAPON_ANTI_GROUND.0 as u32, |victim| getVictimAntiMask(w, victim));
        let pos = target.pos(w);
        // Objects that cannot move must be within range of target. KINDOF_SPAWNS_ARE_THE_WEAPONS stands for stinger soldiers, who would not turn if they were immobile.
        // contained soldiers are a lot like turrets in this sense: they should only attempt to acquire targets within range, even if their container is mobile. For all others the range only tells whether the unit must move before firing.
        // The C++ goes over the slots here and looks at the current weapon in each round.
        let mut withinAttackRange = false;
        if let Some(weapon) = weaponSet.getCurWeapon() {
            if weaponSet.m_totalAntiMask & targetAntiMask != 0 {
                // non enclosing garrison containers do not use firepoints. Lorenzen, 6/11/03
                let garrison = source
                    .m_containedBy
                    .and_then(|it| w[it].m_contain)
                    .filter(|it| ContainModuleInterface::isGarrisonable(w, *it) && ContainModuleInterface::isEnclosingContainerFor(w, *it, this));
                withinAttackRange = match garrison {
                    // For contained things, we need to fake-move objects to the best garrison point in order to get precise range checks.
                    Some(contain) => ContainModuleInterface::calcBestGarrisonPosition(w, contain, &pos)
                        .is_some_and(|goalPos| Weapon::isSourceObjectWithGoalPositionWithinAttackRange(w, weapon, this, &goalPos, target)),
                    None => Weapon::isTargetWithinAttackRange(w, weapon, this, target),
                }
            }
            let isFixed = Object::isKindOf(w, this, KindOfType::KINDOF_IMMOBILE)
                || Object::isKindOf(w, this, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS)
                || source.m_containedBy.is_some();
            if isFixed && !withinAttackRange && attackType != AbleToAttackType::ATTACK_TUNNEL_NETWORK_GUARD {
                return CanAttackResult::ATTACKRESULT_INVALID_SHOT;
            }
        }
        let mut okResult = if withinAttackRange { CanAttackResult::ATTACKRESULT_POSSIBLE } else { CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING };

        // ----- things we examine about SOURCE to determine legality of attack
        if weaponSet.m_hasDamageWeapon {
            if weaponSet.m_totalAntiMask & targetAntiMask == 0 {
                return CanAttackResult::ATTACKRESULT_INVALID_SHOT;
            }
            // If we don't have a victim, we are force attacking a position. Because of the weapon mask check preceding this, the attack is possible!
            let Some(victim) = target.object() else { return okResult };
            if weaponSet.m_hasPitchLimit && !weaponSet.m_weapons.iter().flatten().any(|weapon| Weapon::isWithinTargetPitch(w, *weapon, this, victim)) {
                return CanAttackResult::ATTACKRESULT_INVALID_SHOT;
            }
            // Check each weapon, until we find one that can do damage (or fail)
            let only = if weaponSet.isCurWeaponLocked() { Some(weaponSet.m_curWeapon) } else { specificSlot };
            for slot in BACKWARDS.into_iter().filter(|slot| only.is_none_or(|it| it == *slot)) {
                let Some(weapon) = weaponSet.getWeaponInWeaponSlot(slot) else { continue };
                if Weapon::estimateWeaponDamage(w, weapon, this, victim) == 0.0 {
                    continue;
                }
                // Kris: Aug 22, 2003: Surgical fix so Jarmen Kell doesn't get a targeting cursor on enemy vehicles unless he is in snipe mode.
                if !RTS::GENERALS()
                    && Weapon::template(w, weapon).m_damageType == DamageType::DAMAGE_KILLPILOT
                    && Object::isKindOf(w, this, KindOfType::KINDOF_HERO)
                    && weaponSet.m_curWeapon == PRIMARY_WEAPON
                    && specificSlot.is_none()
                {
                    continue;
                }
                return okResult;
            }
        }
        // Do a check to see if we have an occupied container (garrisoned building, transport that allows passengers to fire). Loop through each member and if just one of them can attack the specific target, then we are good to go!
        if let Some(contain) =
            source.m_contain.filter(|it| ContainModuleInterface::getContainCount(w, *it) > 0 && ContainModuleInterface::isPassengerAllowedToFire(w, *it, None))
        {
            for member in ContainModuleInterface::getContainedItemsList(w, contain).iter().filter(|it| Object::isAbleToAttack(w, **it)) {
                let result = Self::getAbleToUseWeaponAgainstTarget(w, *member, attackType, target, commandSource, None);
                if isPossible(result) {
                    return result;
                }
            }
        }
        // Do a check to see if we have a hive object that has slaved objects.
        if SpawnBehavior_getCanAnySlavesUseWeaponAgainstTarget(w, this, attackType, target.object(), &pos, commandSource)
            == CanAttackResult::ATTACKRESULT_POSSIBLE
        {
            // srj sez: this bit is intended to fix the situation where you have a stinger site selected and get the "attack if I move" cursor against an enemy.
            if Object::isKindOf(w, this, KindOfType::KINDOF_IMMOBILE)
                && Object::isKindOf(w, this, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS)
                && okResult == CanAttackResult::ATTACKRESULT_POSSIBLE_AFTER_MOVING
            {
                okResult = CanAttackResult::ATTACKRESULT_POSSIBLE
            }
            return okResult;
        }
        // Oh well... guess not!
        CanAttackResult::ATTACKRESULT_INVALID_SHOT
    }

    /// Selects the best weapon for the given target, and sets it as the current weapon. A weapon that is not ready to fire right this moment should never be chosen if there is another weapon that could be fired: readiness trumps criteria.
    /// The AI is recomputing this choice every frame.
    pub fn chooseBestWeaponForTarget(w: &mut W, this: Mine<Object>, victim: Option<Obj>, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType) -> bool {
        let me = this.idx();
        if victim.is_none() && RTS::GENERALS() {
            return false;
        }
        if w[this].m_weaponSet.isCurWeaponLocked() {
            return true; // I have been forced into choosing a specific weapon, so it is right until someone says otherwise
        }
        let choose = |w: &mut W, slot: WeaponSlotType| {
            if w[this].m_weaponSet.m_curWeapon != slot {
                w[this].m_weaponSet.m_curWeapon = slot
            }
        };
        let Some(victim) = victim else {
            // Weapon lock is checked first for specific attack- ground powers.  Otherwise, we will reproduce the old behavior and make only Primary attack the ground.
            choose(w, PRIMARY_WEAPON);
            return true;
        };
        let Some(set) = Object::getWeaponTemplateSet(w, me) else {
            choose(w, PRIMARY_WEAPON);
            return false;
        };
        // What the best one has so far, and which it is: of those that are ready, and of the others
        let mut best: [(Real, Option<WeaponSlotType>); 2] = [(0.0, None); 2];
        let antiMask = getVictimAntiMask(w, victim);
        for slot in BACKWARDS {
            // First: eliminate the weapons that cannot be used.
            let (i, Some(weapon)) = (slot.0 as usize, w[this].m_weaponSet.m_weapons[slot.0 as usize]) else { continue };
            let t = Weapon::template(w, weapon);
            // weapon not allowed to be specified via this command source. The C++ forgot the shift: this 4 is the bit of CMD_FROM_AI.
            let okSrcs = set.m_autoChooseMask[i];
            if okSrcs & 1 << cmdSource.0 == 0 && (RTS::GENERALS() || okSrcs & CommandSourceType::CMD_DEFAULT_SWITCH_WEAPON.0 as u32 == 0) {
                continue;
            }
            let status = Weapon::getStatus(w, weapon);
            if (RTS::GENERALS() && !Weapon::isWithinAttackRange(w, weapon, me, victim))
                // weapon out of ammo.
                || (status == WeaponStatus::OUT_OF_AMMO && !t.getAutoReloadsClip())
                // weapon not allowed to target this kind of thing.
                || t.m_antiMask & antiMask == 0
                || !Weapon::isWithinTargetPitch(w, weapon, me, victim)
            {
                continue;
            }
            let mut damage = Weapon::estimateWeaponDamage(w, weapon, me, victim);
            let mut attackRange = Weapon::getAttackRange(w, weapon, me);
            let ai = w[this].m_ai.map(|ai| w.mine(ai));
            let isTurretBusy = ai.is_some_and(|ai| AIUpdateInterface_isWeaponSlotOnTurretAndAimingAtTarget(w, ai, slot, victim));
            let mut weaponIsReady = status == WeaponStatus::READY_TO_FIRE && !isTurretBusy;
            // weapon would do no damage against this target. exception: 'unresistable' weapons are allowed to do zero damage.
            if damage <= 0.0 && t.m_damageType != DamageType::DAMAGE_UNRESISTABLE {
                continue;
            }
            // if a weapon matches the magic "preferred" bits, it's ALWAYS preferred over other weapons, regardless of actual damage/range. we accomplish this cheesily, by magnifying the damage/range, and by declaring the weapon "ready" in a
            // more liberal manner.
            let preferredAgainst = set.m_preferredAgainst[i];
            if preferredAgainst.any() && Object::getTemplate(w, victim).m_kindof.testForAll(preferredAgainst) {
                const HUGE: Real = 1e10; // huge
                (damage, attackRange) = (HUGE, HUGE);
                // preferred weapons are also kept if they are merely reloading. (if out of ammo, we can punt.)
                weaponIsReady = status != WeaponStatus::OUT_OF_AMMO
            }
            // If this weapon is not ready, the best it can do is qualify as the Best Backup choice
            let best = &mut best[!weaponIsReady as usize];
            let (value, isBetter) = match criteria {
                WeaponChoiceCriteria::PREFER_MOST_DAMAGE => (damage, damage >= best.0),
                _ => (attackRange, attackRange > best.0),
            };
            if isBetter {
                *best = (value, Some(slot))
            }
        }
        // If we found a good best one, then just use it. No ready weapon was found, so return the most suitable unready one. No weapon at all was found, so we go back to primary.
        let found = best[0].1.or(best[1].1);
        choose(w, found.unwrap_or(PRIMARY_WEAPON));
        found.is_some()
    }
}

/// ObjectPrivateStatusBits
const UNDETECTED_DEFECTOR: u8 = 2;

/// WeaponSet::weaponSetOnWeaponBonusChange
fn weaponSetOnWeaponBonusChange(w: &mut W) {
    if RTS::GENERALS() {
        return;
    }
    let me = w.me().idx();
    let weapons = w[me].m_weaponSet.m_weapons;
    if w.isOptimized() && Object::isReloadTimeShared(w, me) {
        // A closed fault: the weapons share the reload of the one that has fired, and each of the others puts its own in the place of that.
        let mut last: Option<Idx<Weapon>> = None;
        for weapon in weapons.into_iter().flatten() {
            if last.is_none_or(|it| w[weapon].m_whenLastReloadStarted > w[it].m_whenLastReloadStarted) {
                last = Some(weapon)
            }
        }
        if let Some(weapon) = last {
            let weapon = w.mine(weapon);
            Weapon::onWeaponBonusChange(w, weapon)
        }
        return;
    }
    for weapon in weapons.into_iter().flatten() {
        let weapon = w.mine(weapon);
        Weapon::onWeaponBonusChange(w, weapon)
    }
}

/// ActionManager::getCanAttackObject: whether he can, at once or when he has gone there
pub fn canAttackObject(w: &W, obj: Obj, objectToAttack: Obj, commandSource: CommandSourceType, attackType: AbleToAttackType) -> bool {
    if obj == objectToAttack || w[obj].isEffectivelyDead() || w[objectToAttack].isEffectivelyDead() || !Object::isAbleToAttack(w, obj) {
        return false;
    }
    let can = |it: Obj| Object::getAbleToAttackSpecificObject(w, it, attackType, Some(objectToAttack), commandSource);
    let result = can(obj);
    if result != CanAttackResult::ATTACKRESULT_NOT_POSSIBLE {
        // None of his weapons may have been made for anybody to choose.
        let isValid = || Object::getWeaponTemplateSet(w, obj).is_some_and(|set| set.m_autoChooseMask.iter().any(|sources| *sources != 0));
        return isPossible(result) && (RTS::GENERALS() || commandSource != CommandSourceType::CMD_FROM_PLAYER || isValid());
    }
    if !Object::isKindOf(w, obj, KindOfType::KINDOF_SPAWNS_ARE_THE_WEAPONS) {
        return false;
    }
    let pos = w[objectToAttack].getPosition();
    let one = match SpawnBehavior_getClosestSlave(w, obj, pos) {
        Some(slave) => slave,
        None if RTS::GENERALS() => None,
        None => w[obj].m_contain.and_then(|contain| ContainModuleInterface::getClosestRider(w, contain, pos)),
    };
    one.is_some_and(|one| isPossible(can(one)))
}
