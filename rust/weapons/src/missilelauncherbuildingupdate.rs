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

//! Translated to Rust and changed: of MissileLauncherBuildingUpdate.cpp and MissileLauncherBuildingUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct MissileLauncherBuildingUpdate : SpecialPowerUpdateModule, version 1 {
        m_doorState: MissileLauncherBuildingUpdate_DoorStateType, save;
        m_timeoutState: MissileLauncherBuildingUpdate_DoorStateType, save;
        m_timeoutFrame: u32, save;
        m_specialPowerModule: Option<Idx<SpecialPowerModule>>, state;
    }
}
class!(MissileLauncherBuildingUpdate = classes::MISSILE_LAUNCHER_BUILDING_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl MissileLauncherBuildingUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("MissileLauncherBuildingUpdate.MissileLauncherBuildingUpdate")),
        update: Some(|_, _| later("MissileLauncherBuildingUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("MissileLauncherBuildingUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
