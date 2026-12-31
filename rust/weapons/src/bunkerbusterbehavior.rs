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

//! Translated to Rust and changed: of BunkerBusterBehavior.cpp and BunkerBusterBehavior.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct BunkerBusterBehavior : UpdateModule, version 1 {
        /// Upgrade required to use the upgraded pulse FX
        m_upgradeRequired: UpgradeTemplateRef, state;
        m_victimID: ObjectID = ObjectID::INVALID_ID, state;
    }
}
class!(BunkerBusterBehavior = classes::BUNKER_BUSTER_BEHAVIOR, private, is UpdateModule BehaviorModule);

impl BunkerBusterBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("BunkerBusterBehavior.BunkerBusterBehavior")),
        update: Some(|_, _| later("BunkerBusterBehavior.update")),
        onObjectCreated: Some(|_, _| notYet("BunkerBusterBehavior.onObjectCreated")),
        onDie: Some(|_, _, _| notYet("BunkerBusterBehavior.onDie")),
        ..ModuleClass::of::<Self>()
    };
}
