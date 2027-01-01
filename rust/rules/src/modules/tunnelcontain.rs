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

//! Translated to Rust and changed: of TunnelContain.cpp and TunnelContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct TunnelContainModuleData : OpenContainModuleData {
        /// time (in frames) something becomes fully healed. By default, takes no time to heal ppl
        m_framesForFullHeal: Real = 1.0, "TimeForFullHeal": INI::parseDurationReal;
    }
}
module_data!(TunnelContainModuleData: OpenContainModuleData, set);
impl TunnelContainModuleData {
    fn set(&mut self, _: &mut Rules) {
        self.m_allowInsideKindOf = KindOfMaskType::of([KindOfType::KINDOF_INFANTRY])
    }
}
