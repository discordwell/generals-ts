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

//! Translated to Rust and changed: of DefaultProductionExitUpdate.cpp and DefaultProductionExitUpdate.h what a module has and what the original saves of it.

use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DefaultProductionExitUpdate : UpdateModule, version 1 {
        /// Where units should move to after they have reached the "natural" rally point
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
    }
}
class!(DefaultProductionExitUpdate = classes::DEFAULT_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl DefaultProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("DefaultProductionExitUpdate.DefaultProductionExitUpdate")),
        update: Some(|_, _| later("DefaultProductionExitUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
