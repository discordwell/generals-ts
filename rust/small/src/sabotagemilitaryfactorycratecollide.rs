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

//! Translated to Rust and changed: SabotageMilitaryFactoryCrateCollide.cpp and SabotageMilitaryFactoryCrateCollide.h: a saboteur gets into a barracks, a war factory or an airfield, and nothing goes there for a while.

use crate::*;
use enums::KindOfType;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SabotageMilitaryFactoryCrateCollide : CrateCollide, version 1 {

    }
}
class!(SabotageMilitaryFactoryCrateCollide = classes::SABOTAGE_MILITARY_FACTORY_CRATE_COLLIDE, private, is CrateCollide CollideModule BehaviorModule);

impl SabotageMilitaryFactoryCrateCollide {
    pub const MODULE: ModuleClass = ModuleClass { collide: Some(&Self::CRATE), ..ModuleClass::of::<Self>() };
    const CRATE: CrateCollideInterface = CrateCollideInterface {
        isValidToExecute: |w, this, other| {
            !Object::isKindOf(w, other, KindOfType::KINDOF_AIRCRAFT_CARRIER)
                && CrateCollide::mayBeSabotaged(
                    w,
                    this,
                    other,
                    &[KindOfType::KINDOF_FS_BARRACKS, KindOfType::KINDOF_FS_WARFACTORY, KindOfType::KINDOF_FS_AIRFIELD],
                )
        },
        executeCrateBehavior: |w, this, other| {
            if !CrateCollide::beginSabotage(w, other, Some("m_sabotageShutDownBuilding")) {
                return false;
            }
            CrateCollide::saySabotaged(w, other);
            CrateCollide::disableHacked(w, other, data::<SabotageMilitaryFactoryCrateCollideModuleData>(w, this).m_sabotageFrames);
            true
        },
        kind: |_, _| CrateKind::SABOTAGE,
    };
}
