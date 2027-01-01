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

//! Translated to Rust and changed: of DozerAIUpdate.cpp and DozerAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DozerAIUpdateModuleData : AIUpdateModuleData {
        /// how many health points per second the dozer repairs at
        m_repairHealthPercentPerSecond: Real, "RepairHealthPercentPerSecond": INI::parsePercentToReal;
        /// after this many frames, a dozer will try to find something to do on its own
        m_boredTime: Real, "BoredTime": INI::parseDurationReal;
        /// range the dozers try to auto repair when they're bored
        m_boredRange: Real, "BoredRange": INI::parseReal;
    }
}
module_data!(DozerAIUpdateModuleData: AIUpdateModuleData);
