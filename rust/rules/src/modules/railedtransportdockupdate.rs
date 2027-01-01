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

//! Translated to Rust and changed: of RailedTransportDockUpdate.cpp and RailedTransportDockUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RailedTransportDockUpdateModuleData : DockUpdateModuleData {
        /// how long it takes to pull object inside once they're at the dock action point
        m_pullInsideDurationInFrames: u32, "PullInsideDuration": INI::parseDurationUnsignedInt;
        /// how long it takes to push object outside when we're unloading
        m_pushOutsideDurationInFrames: u32, "PushOutsideDuration": INI::parseDurationUnsignedInt;
        /// The maximum distance the docking unit must be within in order to cheat and dock.
        m_toleranceDistance: Real = 50.0, "ToleranceDistance": INI::parseReal;
    }
}
module_data!(RailedTransportDockUpdateModuleData: DockUpdateModuleData);
