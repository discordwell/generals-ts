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

//! Translated to Rust and changed: SalvageCrateCollide.cpp and SalvageCrateCollide.h: the scrap that a wreck leaves. It can give a Weaponset bonus, a level, or money. Salvagers create it by killing marked units, and only WeaponSalvagers can get the WeaponSet bonus.

use crate::*;
use damage::{ActiveBodyMembers, ExperienceTrackerMembers};
use enums::*;
use fields::fields;
use object::*;
use players::*;
use weapons::ObjectWeapons;

fields! {
    #[derive(Clone)]
    pub struct SalvageCrateCollide : CrateCollide, version 1 {

    }
}
class!(SalvageCrateCollide = classes::SALVAGE_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

const ONE: WeaponSetType = WeaponSetType::WEAPONSET_CRATEUPGRADE_ONE;
const TWO: WeaponSetType = WeaponSetType::WEAPONSET_CRATEUPGRADE_TWO;

impl SalvageCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        // Only salvage units can pick up a Salvage crate
        isValidToExecute: |w, this, other| CrateCollide::isValidToExecute(w, this, other) && Object::isKindOf(w, other, KindOfType::KINDOF_SALVAGER),
        executeCrateBehavior: Self::executeCrateBehavior,
        kind: |_, _| CrateKind::SALVAGE,
    };

    fn executeCrateBehavior(w: &mut Now, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let md = data::<SalvageCrateCollideModuleData>(w, this);
        // No percent chance on this one, if you can get it, you get it.
        if Self::eligibleForArmorSet(w, other) {
            Self::doArmorSet(w, other);
            miscSound(w, "m_crateSalvage", other)
        } else if Self::eligibleForWeaponSet(w, other) && happens(w, md.m_weaponChance) {
            Self::doWeaponSet(w, other);
            miscSound(w, "m_crateSalvage", other)
        } else if Self::eligibleForLevel(w, other) && happens(w, md.m_levelChance) {
            ExperienceTracker::gainExpForLevel(w, other, 1, true);
        } else {
            // just assume the testMoneyChance
            Self::doMoney(w, md, other);
            miscSound(w, "m_crateMoney", other)
        }
        academyOf(w, other, |it| it.m_salvageCollected += 1);
        true
    }
    /// A kindof marks eligibility, and you must not be fully upgraded
    fn eligibleForWeaponSet(w: &W, other: Obj) -> bool {
        Object::isKindOf(w, other, KindOfType::KINDOF_WEAPON_SALVAGER) && !w[other].m_curWeaponSetFlags.test(TWO)
    }
    fn eligibleForArmorSet(w: &W, other: Obj) -> bool {
        let isFull = || Object::getActiveBody(w, other).is_some_and(|body| w[body].m_curArmorSetFlags.test(ArmorSetType::ARMORSET_CRATE_UPGRADE_TWO));
        Object::isKindOf(w, other, KindOfType::KINDOF_ARMOR_SALVAGER) && !isFull()
    }
    fn eligibleForLevel(w: &W, other: Obj) -> bool {
        w[other].m_experienceTracker.m_currentLevel != VeterancyLevel::LEVEL_HEROIC && ExperienceTracker::isTrainable(w, other)
    }
    fn doWeaponSet(w: &mut Now, other: Obj) {
        if w[other].m_curWeaponSetFlags.test(ONE) {
            Object::setWeaponSetFlag(w, other, ONE, false);
            Object::setWeaponSetFlag(w, other, TWO, true)
        } else {
            Object::setWeaponSetFlag(w, other, ONE, true)
        }
    }
    fn doArmorSet(w: &mut Now, other: Obj) {
        let Some(body) = Object::getActiveBody(w, other) else { return };
        let (one, two) = (ModelConditionFlagType::MODELCONDITION_ARMORSET_CRATEUPGRADE_ONE, ModelConditionFlagType::MODELCONDITION_ARMORSET_CRATEUPGRADE_TWO);
        if w[body].m_curArmorSetFlags.test(ArmorSetType::ARMORSET_CRATE_UPGRADE_ONE) {
            ActiveBody::setArmorSetFlag(w, other, body, ArmorSetType::ARMORSET_CRATE_UPGRADE_ONE, false);
            ActiveBody::setArmorSetFlag(w, other, body, ArmorSetType::ARMORSET_CRATE_UPGRADE_TWO, true);
            w[other].m_modelCondition.set(one, false);
            w[other].m_modelCondition.set(two, true)
        } else {
            ActiveBody::setArmorSetFlag(w, other, body, ArmorSetType::ARMORSET_CRATE_UPGRADE_ONE, true);
            w[other].m_modelCondition.set(one, true)
        }
    }
    fn doMoney(w: &mut Now, md: &SalvageCrateCollideModuleData, other: Obj) {
        // Random value doesn't like to get a constant range
        let money = if md.m_minimumMoney != md.m_maximumMoney { w.int(md.m_minimumMoney, md.m_maximumMoney) } else { md.m_minimumMoney };
        if let Some(player) = Object::getControllingPlayer(w, other).filter(|_| money > 0) {
            Money::deposit(w, player, money as u32);
            ScoreKeeper::addMoneyEarned(w, player, money);
            // Display cash income floating over the crate.  Position is me, everything else is them.
            let (me, color) = (w.me().idx(), cashColor(w, player));
            cashText(w, "GUI:AddCash", money as u32, me, 10.0, color)
        }
    }
}
/// don't waste a random number for a 100%
fn happens(w: &mut Now, chance: Real) -> bool {
    chance == 1.0 || w.real(0.0, 1.0) < chance
}
