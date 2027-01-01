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

//! Translated to Rust and changed: of MobMemberSlavedUpdate.cpp and MobMemberSlavedUpdate.h what INI files say.

use super::*;

pub const DEFAULT_MUST_CATCH_UP_RADIUS: i32 = 50;
pub const DEFAULT_NO_NEED_TO_CATCH_UP_RADIUS: i32 = 25;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MobMemberSlavedUpdateModuleData : UpdateModuleData {
        /// Distance from master I'm allowed when he's idle. If I go too far away, I'll come back.
        m_mustCatchUpRadius: i32 = DEFAULT_MUST_CATCH_UP_RADIUS, "MustCatchUpRadius": INI::parseInt;
        /// Allowable wander distance from master while guarding master.
        m_noNeedToCatchUpRadius: i32 = DEFAULT_NO_NEED_TO_CATCH_UP_RADIUS, "NoNeedToCatchUpRadius": INI::parseInt;
        m_squirrellinessRatio: Real, "Squirrelliness": INI::parseReal;
        /// after this many times outside the catchup radius, I die. Not frames: he looks after himself so often, whatever a game has for steps.
        m_catchUpCrisisBailTime: u32 = 999999, "CatchUpCrisisBailTime": INI::parseUnsignedInt;
    }
}
module_data!(MobMemberSlavedUpdateModuleData: UpdateModuleData);
