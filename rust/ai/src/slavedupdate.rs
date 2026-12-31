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

//! Translated to Rust and changed: of SlavedUpdate.cpp and SlavedUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SlavedUpdate : UpdateModule, version 1 {
        /// To whom we are enslaved
        m_slaver: ObjectID = ObjectID::INVALID_ID, save;
        /// Where we should go when not busy and still enslaved
        m_guardPointOffset: Coord3D, save;
        m_framesToWait: i32, save;
        m_repairState: RepairStates = RepairStates::REPAIRSTATE_NONE, save;
        m_repairing: bool, save;
    }
}
class!(SlavedUpdate = classes::SLAVED_UPDATE, private, is UpdateModule BehaviorModule);

impl SlavedUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("SlavedUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("SlavedUpdate.onObjectCreated")),
        ..ModuleClass::of::<Self>()
    };
}
