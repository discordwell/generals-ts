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

//! Translated to Rust and changed: of HijackerUpdate.cpp and HijackerUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HijackerUpdate : UpdateModule, version 1 {
        m_targetID: ObjectID = ObjectID::INVALID_ID, save;
        m_ejectPos: Coord3D, save;
        m_update: bool, save;
        m_isInVehicle: bool, save;
        m_wasTargetAirborne: bool, save;
    }
}
class!(HijackerUpdate = classes::HIJACKER_UPDATE, private, is UpdateModule BehaviorModule);

impl HijackerUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("HijackerUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("HijackerUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
