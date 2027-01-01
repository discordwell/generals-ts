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

//! Translated to Rust and changed: VeterancyCrateCollide.cpp and VeterancyCrateCollide.h: a crate that gives a level of experience to all within n distance, and the pilot who gets into a tank and brings his rank.

use crate::*;
use damage::ExperienceTrackerMembers;
use enums::{DistanceCalculationType, LocomotorSurfaceType};
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct VeterancyCrateCollide : CrateCollide, version 1 {

    }
}
class!(VeterancyCrateCollide = classes::VETERANCY_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl VeterancyCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface =
        CrateCollideInterface { isValidToExecute: Self::isValidToExecute, executeCrateBehavior: Self::executeCrateBehavior, kind: |_, _| CrateKind::ANY };

    fn getLevelsToGain(w: &W, this: Idx<BehaviorModule>, me: Obj) -> i32 {
        // this requires that "regular" is 0, vet is 1, etc.
        if data::<VeterancyCrateCollideModuleData>(w, this).m_addsOwnerVeterancy { w[me].m_experienceTracker.m_currentLevel.0 } else { 1 }
    }
    fn isValidToExecute(w: &W, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let Some(me) = w.owner::<_, Object>(this) else { return false };
        if !CrateCollide::isValidToExecute(w, this, other) || w[other].isEffectivelyDead() || Object::isSignificantlyAboveTerrain(w, other) {
            return false;
        }
        // If the other unit can't gain experience, then we can't help promote it!
        let levelsToGain = Self::getLevelsToGain(w, this, me);
        if levelsToGain <= 0 || !Object::getTemplate(w, other).m_isTrainable || !ExperienceTracker::canGainExpForLevel(w, other, levelsToGain) {
            return false;
        }
        // This is a pilot and we are checking to make sure the pilot is entering a vehicle on the same team. If it's not, then don't allow it.. this is particularly the case for pilots attempting to
        // enter civilian vehicles. And he can't upgrade a helicopter or plane, but we will think we can for a moment while it is on the ground from being built.
        !data::<VeterancyCrateCollideModuleData>(w, this).m_isPilot
            || Object::getControllingPlayer(w, other) == Object::getControllingPlayer(w, me) && !isUsingAirborneLocomotor(w, other)
    }
    fn executeCrateBehavior(w: &mut Now, this: Idx<BehaviorModule>, other: Obj) -> bool {
        let (me, md) = (w.me().idx(), data::<VeterancyCrateCollideModuleData>(w, this));
        // Make sure the pilot is actually *TRYING* to enter the object, unlike other crates
        if w[me].m_ai.is_none() || !CrateCollide::isGoalOf(w, me, other) {
            return false;
        }
        let (levelsToGain, range) = (Self::getLevelsToGain(w, this, me), md.m_rangeOfEffect as Real);
        if range == 0.0 {
            // do just the collider
            ExperienceTracker::gainExpForLevel(w, other, levelsToGain, !md.m_isPilot);
        } else {
            let player = Object::getControllingPlayer(w, other);
            let isHis = |it: Obj| Object::getControllingPlayer(w, it) == player && w[it].isOffMap() == w[other].isOffMap();
            for (potentialObject, _) in iterateObjectsInRange(w, Around::Thing(other), range, DistanceCalculationType::FROM_CENTER_2D, isHis) {
                // This function will give just enough exp for the Object to gain a level, if it can
                ExperienceTracker::gainExpForLevel(w, potentialObject, levelsToGain, !md.m_isPilot);
            }
        }
        // In order to make things easier for the designers, we are going to transfer the terrorist name to the car... so the designer can control the car with their scripts.
        if md.m_isPilot {
            ScriptEngine_transferObjectName(w, me, other)
        }
        true
    }
}
/// Object::isUsingAirborneLocomotor, for anybody: by the files and which one he uses, since his locomotors themselves are his own.
pub fn isUsingAirborneLocomotor(w: &W, this: Obj) -> bool {
    let air = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;
    let locomotor = w[this].m_ai.and_then(|ai| {
        let set = data::<AIUpdateModuleData>(w, ai).getLocomotorSet(w[ai].m_curLocomotorSet)?;
        set.get(w[ai].m_curLocomotor? as usize)
    });
    locomotor.is_some_and(|locomotor| rules(w).TheLocomotorStore[*locomotor].m_surfaces & air != 0)
}
