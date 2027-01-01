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

//! Translated to Rust and changed: of ObjectWeaponStatusHelper.cpp and ObjectWeaponStatusHelper.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ObjectWeaponStatusHelper : ObjectHelper, version 1 {

    }
}
class!(ObjectWeaponStatusHelper = classes::OBJECT_WEAPON_STATUS_HELPER, private, is ObjectHelper UpdateModule BehaviorModule);

impl ObjectWeaponStatusHelper {
    pub const MODULE: ModuleClass = ModuleClass {
        // unlike other helpers, this one needs to start active.
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_NONE)),
        update: Some(|w, _| {
            // It is only seen, and in macro mode nobody sees it.
            if w.isMacro() {
                return UPDATE_SLEEP_FOREVER;
            }
            Object_adjustModelConditionForWeaponStatus(w);
            // unlike other helpers, this one must run every frame.
            // In a large battle whoever attacks looks after it himself in each frame (AIAttackState::chooseWeapon), and the rest can wait.
            if w.isOptimized() { frames(w, 8) } else { UPDATE_SLEEP_NONE }
        }),
        // Its update has to run after all "normal" update modules of the user.
        phase: Some(world::PHASE_FINAL),
        ..ModuleClass::of::<Self>()
    };
}
