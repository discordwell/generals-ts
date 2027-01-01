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

//! Translated to Rust and changed: of RebuildHoleExposeDie.cpp and RebuildHoleExposeDie.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RebuildHoleExposeDieModuleData : DieModuleData {
        /// name of hole object to create
        m_holeName: AsciiString, "HoleName": INI::parseAsciiString;
        /// max health of hole to create
        m_holeMaxHealth: Real, "HoleMaxHealth": INI::parseReal;
        /// if true, people attacking us should switch attacks to the hole when we die
        m_transferAttackers: bool = true, "TransferAttackers": INI::parseBool;
    }
}
module_data!(RebuildHoleExposeDieModuleData: DieModuleData);
