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

//! Translated to Rust and changed: of HeightDieUpdate.cpp and HeightDieUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct HeightDieUpdateModuleData : UpdateModuleData {
        /// die at this height above terrain
        m_targetHeightAboveTerrain: Real, "TargetHeight": INI::parseReal;
        /// target height considers terrain AND structure height underneath us
        m_targetHeightIncludesStructures: bool, "TargetHeightIncludesStructures": INI::parseBool;
        /// don't detonate unless moving in downward z dir
        m_onlyWhenMovingDown: bool, "OnlyWhenMovingDown": INI::parseBool;
        /// HACK, destroy any attached particle system of object when below this height
        m_destroyAttachedParticlesAtHeight: Real = -1.0, "DestroyAttachedParticlesAtHeight": INI::parseReal;
        m_snapToGroundOnDeath: bool, "SnapToGroundOnDeath": INI::parseBool;
        /// Don't explode before this time
        m_initialDelay: u32, "InitialDelay": INI::parseDurationUnsignedInt;
    }
}
module_data!(HeightDieUpdateModuleData: UpdateModuleData);
