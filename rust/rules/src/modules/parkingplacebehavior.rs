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

//! Translated to Rust and changed: of ParkingPlaceBehavior.h and ParkingPlaceBehavior.cpp what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ParkingPlaceBehaviorModuleData : UpdateModuleData {
        m_healAmount: Real, "HealAmountPerSecond": INI::parseReal;
        m_numRows: i32, "NumRows": INI::parseCount;
        m_numCols: i32, "NumCols": INI::parseCount;
        m_approachHeight: Real, "ApproachHeight": INI::parseReal;
        m_landingDeckHeightOffset: Real, "LandingDeckHeightOffset": INI::parseReal;
        /// if true, each col has a runway in front of it
        m_hasRunways: bool, "HasRunways": INI::parseBool;
        /// if true, park at the hangar production spot, not the "real" parking place
        m_parkInHangars: bool, "ParkInHangars": INI::parseBool;
    }
}
module_data!(ParkingPlaceBehaviorModuleData: UpdateModuleData);
