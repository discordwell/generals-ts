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

//! Translated to Rust and changed: of DockUpdate.cpp and DockUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DockUpdateModuleData : UpdateModuleData {
        /// A positive number is an absolute, DYNAMIC_APPROACH_VECTOR_FLAG means dynamic vector
        m_numberApproachPositionsData: i32, "NumberApproachPositions": INI::parseCount;
        m_isAllowPassthrough: bool = true, "AllowsPassthrough": INI::parseBool;
    }
}
module_data!(DockUpdateModuleData: UpdateModuleData);
