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

//! Translated to Rust and changed: WeaponSet.h: the weapons that somebody has, and which of them he uses now. What it does is in the crate `weapons`. The weapons have rows of their own.

use crate::*;
use bitflags::DamageTypeFlags;
use enums::*;
use fields::fields;

fields! {
    #[derive(Clone)]
    pub struct WeaponSet, state {
        /// Which one of its template's
        m_curWeaponTemplateSet: Option<u8>, state;
        m_weapons: [Option<Idx<Weapon>>; WEAPONSLOT_COUNT], state;
        m_curWeapon: WeaponSlotType = WeaponSlotType::PRIMARY_WEAPON, state;
        m_curWeaponLockedStatus: WeaponLockType, state;
        m_filledWeaponSlotMask: u32, state;
        /// anti mask of all current weapons
        m_totalAntiMask: u32, state;
        /// damagetype mask of all current weapons
        m_totalDamageTypeMask: DamageTypeFlags, state;
        m_hasPitchLimit: bool, state;
        m_hasDamageWeapon: bool, state;
    }
}

impl Object {
    /// WeaponSet::m_curWeaponTemplateSet
    pub fn getWeaponTemplateSet<'a>(w: &W<'a>, this: Obj) -> Option<&'a WeaponTemplateSet> {
        w[this].m_weaponSet.m_curWeaponTemplateSet.map(|set| &Object::getTemplate(w, this).m_weaponTemplateSets[set as usize])
    }
    pub fn isReloadTimeShared(w: &W, this: Obj) -> bool {
        Self::getWeaponTemplateSet(w, this).is_some_and(|set| set.m_isReloadTimeShared)
    }
    /// AIUpdateInterface::isClearingMines: if we are attacking with an anti-mine weapon, we are clearing mines, regardless of our target.
    pub fn isClearingMines(w: &W, this: Obj) -> bool {
        let weapon = w[this].getCurrentWeapon().map(|weapon| &rules(w).TheWeaponStore[w[weapon].m_template]);
        w[this].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_ATTACKING)
            && weapon.is_some_and(|weapon| weapon.m_antiMask & WeaponAntiMaskType::WEAPON_ANTI_MINE.0 as u32 != 0)
    }
    /// WeaponTemplate::getProjectileExhaust by his rank
    pub fn getProjectileExhaust(w: &W, this: Obj, weapon: WeaponTemplateRef) -> ParticleSystemTemplateRef {
        rules(w).TheWeaponStore[weapon].m_projectileExhausts[w[this].m_experienceTracker.m_currentLevel.0 as usize]
    }
    pub fn isAirborneTarget(&self) -> bool {
        self.testStatus(ObjectStatusTypes::OBJECT_STATUS_AIRBORNE_TARGET)
    }
    pub fn testWeaponBonusCondition(&self, wst: WeaponBonusConditionType) -> bool {
        self.m_weaponBonusCondition & (1 << wst.0) != 0
    }
}

impl WeaponSet {
    pub fn getCurWeapon(&self) -> Option<Idx<Weapon>> {
        self.m_weapons[self.m_curWeapon.0 as usize]
    }
    pub fn getWeaponInWeaponSlot(&self, wslot: WeaponSlotType) -> Option<Idx<Weapon>> {
        self.m_weapons[wslot.0 as usize]
    }
    pub fn hasAnyDamageWeapon(&self) -> bool {
        self.m_hasDamageWeapon
    }
    pub fn hasAnyWeapon(&self) -> bool {
        self.m_filledWeaponSlotMask != 0
    }
    pub fn hasWeaponToDealDamageType(&self, typeToDeal: DamageType) -> bool {
        self.m_totalDamageTypeMask.test(typeToDeal)
    }
    pub fn isCurWeaponLocked(&self) -> bool {
        self.m_curWeaponLockedStatus != WeaponLockType::NOT_LOCKED
    }
    /// A special type of command demands that you use this (normally unchooseable) weapon until told otherwise.
    pub fn setWeaponLock(&mut self, weaponSlot: WeaponSlotType, lockType: WeaponLockType) -> bool {
        // Only the reference asks for the slot: Electronic Arts' code reads behind the array. Verify the asked for weapon exists, choose it, and then lock it as choosen until unlocked
        if lockType == WeaponLockType::NOT_LOCKED || self.m_weapons.get(weaponSlot.0 as usize).is_none_or(|weapon| weapon.is_none()) {
            return false;
        }
        if lockType == WeaponLockType::LOCKED_PERMANENTLY || self.m_curWeaponLockedStatus != WeaponLockType::LOCKED_PERMANENTLY {
            (self.m_curWeapon, self.m_curWeaponLockedStatus) = (weaponSlot, lockType)
        }
        true
    }
    /// Either we have successfully fired a full clip of our special attack, or we have switched weaponsets entirely, or any Player issued command besides special attack has been given.
    pub fn releaseWeaponLock(&mut self, lockType: WeaponLockType) {
        // all locks released, or only unlocked if the current lock is temporary.
        if lockType == WeaponLockType::LOCKED_PERMANENTLY || lockType == self.m_curWeaponLockedStatus {
            self.m_curWeaponLockedStatus = WeaponLockType::NOT_LOCKED
        }
    }
}
