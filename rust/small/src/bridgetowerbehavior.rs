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

//! Translated to Rust and changed: of BridgeTowerBehavior.cpp and BridgeTowerBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BridgeTowerBehavior : BehaviorModule, version 1 {
        /// the bridge we're a part of
        m_bridgeID: ObjectID = ObjectID::INVALID_ID, save;
        /// type of tower (positioning) we are. The C++ does not set it in the constructor.
        m_type: BridgeTowerType = BridgeTowerType::BRIDGE_TOWER_FROM_LEFT, save;
    }
}
class!(BridgeTowerBehavior = classes::BRIDGE_TOWER_BEHAVIOR, private, is BehaviorModule);

impl BridgeTowerBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        onDie: Some(|_, _, _| notYet("BridgeTowerBehavior.onDie")),
        onDamage: Some(|_, _, _| notYet("BridgeTowerBehavior.onDamage")),
        onHealing: Some(|_, _, _| notYet("BridgeTowerBehavior.onHealing")),
        ..ModuleClass::of::<Self>()
    };
}
