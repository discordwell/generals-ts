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

//! Translated to Rust and changed: of DynamicGeometryInfoUpdate.cpp and DynamicGeometryInfoUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct DynamicGeometryInfoUpdate : UpdateModule, version 1 {
        m_startingDelayCountdown: u32, save;
        m_timeActive: u32, save;
        m_started: bool, save;
        m_finished: bool, save;
        /// do a reverse at transition time
        m_reverseAtTransitionTime: bool, save;
        /// direction we're growing/shrinking. The C++ never sets it and only saves it.
        m_direction: DynamicGeometryInfoUpdate_DynamicGeometryDirection, save;
        /// TRUE once we've switched directions
        m_switchedDirections: bool, save;
        m_initialHeight: Real, save;
        m_initialMajorRadius: Real, save;
        m_initialMinorRadius: Real, save;
        m_finalHeight: Real, save;
        m_finalMajorRadius: Real, save;
        m_finalMinorRadius: Real, save;
    }
}
class!(DynamicGeometryInfoUpdate = classes::DYNAMIC_GEOMETRY_INFO_UPDATE, private, open, is UpdateModule BehaviorModule);

impl DynamicGeometryInfoUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| {
            let data = data::<DynamicGeometryInfoUpdateModuleData>(w, this);
            let me = own::<Self>(this);
            let it = &mut w[me];
            it.m_startingDelayCountdown = data.m_initialDelay.max(1);
            it.m_reverseAtTransitionTime = data.m_reverseAtTransitionTime;
            it.m_initialHeight = data.m_initialHeight;
            it.m_initialMajorRadius = data.m_initialMajorRadius;
            it.m_initialMinorRadius = data.m_initialMinorRadius;
            it.m_finalHeight = data.m_finalHeight;
            it.m_finalMajorRadius = data.m_finalMajorRadius;
            it.m_finalMinorRadius = data.m_finalMinorRadius
        }),
        update: Some(|_, _| later("DynamicGeometryInfoUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
