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

//! Translated to Rust and changed: of RailroadGuideAIUpdate.cpp and RailroadGuideAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct RailroadBehaviorModuleData : PhysicsBehaviorModuleData {
        m_carriageTemplateNameData: Vec<AsciiString>, "CarriageTemplateName": INI::parseAsciiStringVectorAppend;
        /// prefix to use for waypoint start and end points we'll look for
        m_pathPrefixName: AsciiString, "PathPrefixName": INI::parseAsciiString;
        m_CrashFXTemplateName: AsciiString, "CrashFXTemplateName": INI::parseAsciiString;
        m_isLocomotive: bool, "IsLocomotive": INI::parseBool;
        m_runningGarrisonSpeedMax: Real = 1.0, "RunningGarrisonSpeedMax": perFrame(INI::parseReal);
        m_killSpeedMin: Real = 1.0, "KillSpeedMin": perFrame(INI::parseReal);
        m_speedMax: Real = 4.0, "SpeedMax": perFrame(INI::parseReal);
        m_acceleration: Real = 1.01, "Acceleration": INI::parseReal;
        m_braking: Real = 0.99, "Braking": INI::parseReal;
        m_friction: Real = 0.97, "Friction": INI::parseReal;
        m_waitAtStationTime: u32 = 150, "WaitAtStationTime": INI::parseDurationUnsignedInt;
        m_runningSound: AsciiString, "RunningSound": parseAudioEventRTS;
        m_clicketyClackSound: AsciiString, "ClicketyClackSound": parseAudioEventRTS;
        m_bigMetalImpactDefaultSound: AsciiString, "BigMetalBounceSound": parseAudioEventRTS;
        m_smallMetalImpactDefaultSound: AsciiString, "SmallMetalBounceSound": parseAudioEventRTS;
        m_meatyImpactDefaultSound: AsciiString, "MeatyBounceSound": parseAudioEventRTS;
        m_whistleSound: AsciiString, "WhistleSound": parseAudioEventRTS;
    }
}
module_data!(RailroadBehaviorModuleData: PhysicsBehaviorModuleData);
