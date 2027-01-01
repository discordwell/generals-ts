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

//! Translated to Rust and changed: of ParachuteContain.cpp and ParachuteContain.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct ParachuteContainModuleData : OpenContainModuleData {
        m_pitchRateMax: Real, "PitchRateMax": INI::parseAngularVelocityReal;
        m_rollRateMax: Real, "RollRateMax": INI::parseAngularVelocityReal;
        m_lowAltitudeDamping: Real = 0.2, "LowAltitudeDamping": INI::parseReal;
        /// deploy the parachute when we have traveled this far
        m_paraOpenDist: Real, "ParachuteOpenDist": INI::parseReal;
        m_freeFallDamagePercent: Real = 0.5, "FreeFallDamagePercent": INI::parsePercentToReal;
        m_killWhenLandingInWaterSlop: Real = 10.0, "KillWhenLandingInWaterSlop": INI::parseReal;
        m_parachuteOpenSound: AsciiString, "ParachuteOpenSound": parseAudioEventRTS;
    }
}
module_data!(ParachuteContainModuleData: OpenContainModuleData);
