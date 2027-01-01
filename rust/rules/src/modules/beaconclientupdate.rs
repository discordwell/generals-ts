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

//! Translated to Rust and changed: of BeaconClientUpdate.h and BeaconClientUpdate.cpp what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct BeaconClientUpdateModuleData : BehaviorModuleData {
        m_framesBetweenRadarPulses: u32 = 30, "RadarPulseFrequency": INI::parseDurationUnsignedInt;
        m_radarPulseDuration: u32 = 15, "RadarPulseDuration": INI::parseDurationUnsignedInt;
    }
}
module_data!(BeaconClientUpdateModuleData: BehaviorModuleData);
