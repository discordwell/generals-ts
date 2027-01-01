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

//! Translated to Rust and changed: of RepairDockUpdate.cpp and RepairDockUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RepairDockUpdateModuleData : DockUpdateModuleData {
        /// time (in frames) something becomes fully repaired. 1 frame, instant heal by default (keeps away from divide by 0's)
        m_framesForFullHeal: Real = 1.0, "TimeForFullHeal": INI::parseDurationReal;
    }
}
module_data!(RepairDockUpdateModuleData: DockUpdateModuleData);
