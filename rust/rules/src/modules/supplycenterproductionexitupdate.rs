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

//! Translated to Rust and changed: of SupplyCenterProductionExitUpdate.cpp and SupplyCenterProductionExitUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct SupplyCenterProductionExitUpdateModuleData : UpdateModuleData {
        m_unitCreatePoint: Coord3D, "UnitCreatePoint": INI::parseCoord3D;
        m_naturalRallyPoint: Coord3D, "NaturalRallyPoint": INI::parseCoord3D;
        /// The C++'s constructor forgets it, but new memory is 0 there.
        m_grantTemporaryStealthFrames: u32, "GrantTemporaryStealth": INI::parseDurationUnsignedInt;
    }
}
module_data!(SupplyCenterProductionExitUpdateModuleData: UpdateModuleData);
