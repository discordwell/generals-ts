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

//! Translated to Rust and changed: ConvertToCarBombCrateCollide.cpp and its head: a terrorist gets into a car, and it is a bomb.

use crate::*;
use bitflags::WeaponSetFlags;
use damage::ExperienceTrackerMembers;
use enums::*;
use fields::fields;
use object::*;
use powers::*;
use weapons::ObjectWeapons;

fields! {
    #[derive(Clone)]
    pub struct ConvertToCarBombCrateCollide : CrateCollide, version 1 {

    }
}
class!(ConvertToCarBombCrateCollide = classes::CONVERT_TO_CAR_BOMB_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

const CARBOMB: WeaponSetType = WeaponSetType::WEAPONSET_CARBOMB;

impl ConvertToCarBombCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface =
        CrateCollideInterface { isValidToExecute: Self::isValidToExecute, executeCrateBehavior: Self::executeCrateBehavior, kind: |_, _| CrateKind::CAR_BOMB };

    fn isValidToExecute(w: &W, this: Idx<BehaviorModule>, other: Obj) -> bool {
        // Can't make carbombs out of planes and boats!
        if !CrateCollide::isValidToExecute(w, this, other)
            || w[other].isEffectivelyDead()
            || Object::isKindOf(w, other, KindOfType::KINDOF_AIRCRAFT)
            || Object::isKindOf(w, other, KindOfType::KINDOF_BOAT)
            // oops, sorry, I'll convert the next one.
            || w[other].testStatus(ObjectStatusTypes::OBJECT_STATUS_IS_CARBOMB)
        {
            return false;
        }
        // Check to see if this other object has a carbomb weapon set that isn't in use. The best match may be a different weaponset.
        let set = Object::getTemplate(w, other).findWeaponTemplateSet(WeaponSetFlags::bit(CARBOMB.0));
        set.is_some_and(|set| Object::getTemplate(w, other).m_weaponTemplateSets[set as usize].m_types.test(CARBOMB))
            && !w[other].m_curWeaponSetFlags.test(CARBOMB)
    }

    fn executeCrateBehavior(w: &mut Now, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let me = w.me().idx();
        if !CrateCollide::isGoalOf(w, me, other) {
            return false;
        }
        // Whoops, it was mined. Cancel if it or us is now dead.
        if Object::checkAndDetonateBoobyTrap(w, other, Some(me)) && (w[other].isEffectivelyDead() || w[me].isEffectivelyDead()) {
            return false;
        }
        Object::setWeaponSetFlag(w, other, CARBOMB, true);
        let fx = data::<ConvertToCarBombCrateCollideModuleData>(w, this).m_fxList;
        effectOn(w, fx, other);
        if let Some(player) = Object::getPlayerIndex(w, me) {
            let team = defaultTeam(w, player);
            Object::defect(w, other, team, 0)
        }
        // In order to make things easier for the designers, we are going to transfer the terrorist name to the car... so the designer can control the car with their scripts.
        ScriptEngine_transferObjectName(w, me, other);
        // This is kinda special... we will endow our new ride with our vision and shroud range, since we are driving
        CrateCollide::lendSight(w, other);
        w[other].setStatus(ObjectStatusTypes::OBJECT_STATUS_IS_CARBOMB, true);
        let level = w[me].m_experienceTracker.m_currentLevel;
        ExperienceTracker::setVeterancyLevel(w, other, level);
        true
    }
}
