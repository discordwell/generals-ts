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

//! Translated to Rust and changed: of DynamicGeometryInfoUpdate.cpp and DynamicGeometryInfoUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DynamicGeometryInfoUpdateModuleData : BehaviorModuleData {
        m_initialDelay: u32, "InitialDelay": INI::parseDurationUnsignedInt;
        m_initialHeight: Real, "InitialHeight": INI::parseReal;
        m_initialMajorRadius: Real, "InitialMajorRadius": INI::parseReal;
        m_initialMinorRadius: Real, "InitialMinorRadius": INI::parseReal;
        m_finalHeight: Real, "FinalHeight": INI::parseReal;
        m_finalMajorRadius: Real, "FinalMajorRadius": INI::parseReal;
        m_finalMinorRadius: Real, "FinalMinorRadius": INI::parseReal;
        m_transitionTime: u32 = 1, "TransitionTime": INI::parseDurationUnsignedInt;
        /// reverse directions once transition time is reached
        m_reverseAtTransitionTime: bool, "ReverseAtTransitionTime": INI::parseBool;
    }
}
module_data!(DynamicGeometryInfoUpdateModuleData: BehaviorModuleData);
