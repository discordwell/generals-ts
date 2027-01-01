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

//! Translated to Rust and changed: of RebuildHoleBehavior.cpp and RebuildHoleBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RebuildHoleBehaviorModuleData : UpdateModuleData {
        /// delay in frames from death of object till respawn of worker
        m_workerRespawnDelay: Real, "WorkerRespawnDelay": INI::parseDurationReal;
        /// the hole recovers this % of the max hit points per second
        m_holeHealthRegenPercentPerSecond: Real = 0.1, "HoleHealthRegen%PerSecond": INI::parsePercentToReal;
        /// name of worker object
        m_workerTemplateName: AsciiString, "WorkerObjectName": INI::parseAsciiString;
    }
}
module_data!(RebuildHoleBehaviorModuleData: UpdateModuleData);
