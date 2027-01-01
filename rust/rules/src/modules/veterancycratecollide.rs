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

//! Translated to Rust and changed: of VeterancyCrateCollide.cpp and VeterancyCrateCollide.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct VeterancyCrateCollideModuleData : CrateCollideModuleData {
        m_rangeOfEffect: u32, "EffectRange": INI::parseUnsignedInt;
        m_addsOwnerVeterancy: bool, "AddsOwnerVeterancy": INI::parseBool;
        m_isPilot: bool, "IsPilot": INI::parseBool;
    }
}
module_data!(VeterancyCrateCollideModuleData: CrateCollideModuleData);
