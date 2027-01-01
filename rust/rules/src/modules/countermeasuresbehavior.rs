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

//! Translated to Rust and changed: of CountermeasuresBehavior.cpp and CountermeasuresBehavior.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CountermeasuresBehaviorModuleData : UpdateModuleData {
        m_upgradeMuxData: UpgradeMuxData, fields;
        m_flareTemplateName: AsciiString, "FlareTemplateName": INI::parseAsciiString;
        m_flareBoneBaseName: AsciiString, "FlareBoneBaseName": INI::parseAsciiString;
        m_evasionRate: Real, "EvasionRate": INI::parsePercentToReal;
        m_volleySize: u32, "VolleySize": INI::parseUnsignedCount;
        m_volleyArcAngle: Real, "VolleyArcAngle": INI::parseAngleReal;
        m_volleyVelocityFactor: Real = 1.0, "VolleyVelocityFactor": INI::parseReal;
        m_framesBetweenVolleys: u32, "DelayBetweenVolleys": INI::parseDurationUnsignedInt;
        m_numberOfVolleys: u32, "NumberOfVolleys": INI::parseUnsignedInt;
        m_reloadFrames: u32, "ReloadTime": INI::parseDurationUnsignedInt;
        m_missileDecoyFrames: u32, "MissileDecoyDelay": INI::parseDurationUnsignedInt;
        m_countermeasureReactionFrames: u32, "ReactionLaunchLatency": INI::parseDurationUnsignedInt;
        m_mustReloadAtAirfield: bool, "MustReloadAtAirfield": INI::parseBool;
    }
}
module_data!(CountermeasuresBehaviorModuleData: UpdateModuleData);
