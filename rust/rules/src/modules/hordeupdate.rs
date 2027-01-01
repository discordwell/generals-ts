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

//! Translated to Rust and changed: of HordeUpdate.cpp and HordeUpdate.h what INI files say.

use super::*;

const DEFAULT_UPDATE_RATE: u32 = LOGICFRAMES_PER_SECOND as u32;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct HordeUpdateModuleData : BehaviorModuleData {
        /// how often to recheck our horde status
        m_updateRate: u32 = DEFAULT_UPDATE_RATE, "UpdateRate": INI::parseDurationUnsignedInt;
        /// the kind(s) of units that count towards horde-ness
        m_kindof: KindOfMaskType, "KindOf": KindOfMaskType::parseFromINI;
        /// min count to get "horde" status
        m_minCount: i32, "Count": INI::parseInt;
        /// min dist to contribute to horde-ness
        m_minDist: Real, "Radius": INI::parseReal;
        /// if true, only allied units count towards hordeness
        m_alliesOnly: bool = true, "AlliesOnly": INI::parseBool;
        /// if true, only exact same type of units count towards hordeness
        m_exactMatch: bool, "ExactMatch": INI::parseBool;
        /// If I am this close to another guy who is a true hordesman, it'll rub off on me
        m_rubOffRadius: Real = 20.0, "RubOffRadius": INI::parseReal;
        /// what to do if we get horde-ness
        m_action: HordeActionType = HordeActionType::HORDEACTION_HORDE, "Action": INI::parseIndexList(TheHordeActionTypeNames);
        m_allowedNationalism: bool = true, "AllowedNationalism": INI::parseBool;
        /// name(s) of the flag subobj
        m_flagSubObjNames: Vec<AsciiString>, "FlagSubObjectNames": INI::parseAsciiStringVector;
    }
}
module_data!(HordeUpdateModuleData: BehaviorModuleData);
