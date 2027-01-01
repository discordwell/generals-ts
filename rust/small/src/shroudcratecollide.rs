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

//! Translated to Rust and changed: ShroudCrateCollide.cpp and ShroudCrateCollide.h: a crate that clears the shroud for the pickerupper.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ShroudCrateCollide : CrateCollide, version 1 {

    }
}
class!(ShroudCrateCollide = classes::SHROUD_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl ShroudCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: CrateCollide::isValidToExecute,
        executeCrateBehavior: |w, _, other| {
            if let Some(player) = Object::getPlayerIndex(w, other) {
                PartitionManager_revealMapForPlayer(w, player)
            }
            miscSound(w, "m_crateShroud", other);
            true
        },
        kind: |_, _| CrateKind::ANY,
    };
}
