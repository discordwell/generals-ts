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

//! Translated to Rust and changed: of RadarUpdate.cpp and RadarUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct RadarUpdate : UpdateModule, version 1 {
        /// radar will be done extending on this frame
        m_extendDoneFrame: u32, save;
        /// true when extend is all done
        m_extendComplete: bool, save;
        /// true when radar is actually online and generating radar information.
        m_radarActive: bool, save;
    }
}
class!(RadarUpdate = classes::RADAR_UPDATE, private, is UpdateModule BehaviorModule);

impl RadarUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("RadarUpdate.update")), ..ModuleClass::of::<Self>() };
}
