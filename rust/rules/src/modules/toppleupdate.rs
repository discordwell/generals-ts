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

//! Translated to Rust and changed: of ToppleUpdate.cpp and ToppleUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ToppleUpdateModuleData : UpdateModuleData {
        m_toppleFX: FXListRef, "ToppleFX": parseFXList;
        m_bounceFX: FXListRef, "BounceFX": parseFXList;
        m_stumpName: AsciiString, "StumpName": INI::parseAsciiString;
        m_initialVelocityPercent: Real = 0.2, "InitialVelocityPercent": INI::parsePercentToReal;
        m_initialAccelPercent: Real = 0.01, "InitialAccelPercent": INI::parsePercentToReal;
        /// multiply the velocity by this when you bounce
        m_bounceVelocityPercent: Real = 0.3, "BounceVelocityPercent": INI::parsePercentToReal;
        m_killWhenToppled: bool = true, "KillWhenFinishedToppling": INI::parseBool;
        m_killWhenStartToppled: bool, "KillWhenStartToppling": INI::parseBool;
        m_killStumpWhenToppled: bool, "KillStumpWhenToppled": INI::parseBool;
        /// constrained to topple to my left or right only
        m_toppleLeftOrRightOnly: bool, "ToppleLeftOrRightOnly": INI::parseBool;
        m_reorientToppledRubble: bool, "ReorientToppledRubble": INI::parseBool;
    }
}
module_data!(ToppleUpdateModuleData: UpdateModuleData);
