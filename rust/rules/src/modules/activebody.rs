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

//! Translated to Rust and changed: of ActiveBody.cpp and ActiveBody.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ActiveBodyModuleData : BodyModuleData {
        m_maxHealth: Real, "MaxHealth": INI::parseReal;
        m_initialHealth: Real, "InitialHealth": INI::parseReal;
        /// Subdual damage will never accumulate past this
        m_subdualDamageCap: Real, "SubdualDamageCap": INI::parseReal;
        /// Every this often, we drop subdual damage...
        m_subdualDamageHealRate: u32, "SubdualDamageHealRate": INI::parseDurationUnsignedInt;
        /// by this much.
        m_subdualDamageHealAmount: Real, "SubdualDamageHealAmount": INI::parseReal;
    }
}
module_data!(ActiveBodyModuleData: BodyModuleData);
