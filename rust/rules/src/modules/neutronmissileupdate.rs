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

//! Translated to Rust and changed: of NeutronMissileUpdate.cpp and NeutronMissileUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct NeutronMissileUpdateModuleData : UpdateModuleData {
        m_initialDist: Real, "DistanceToTravelBeforeTurning": INI::parseReal;
        m_maxTurnRate: Real = 999.0, "MaxTurnRate": INI::parseAngularVelocityReal;
        m_forwardDamping: Real, "ForwardDamping": INI::parseReal;
        m_relativeSpeed: Real = 1.0, "RelativeSpeed": INI::parseReal;
        /// aim first for dest+offset, then dest
        m_targetFromDirectlyAbove: Real, "TargetFromDirectlyAbove": INI::parseReal;
        m_specialAccelFactor: Real = 1.0, "SpecialAccelFactor": INI::parseReal;
        m_specialSpeedTime: u32, "SpecialSpeedTime": INI::parseDurationUnsignedInt;
        m_specialSpeedHeight: Real, "SpecialSpeedHeight": INI::parseReal;
        m_specialJitterDistance: Real, "SpecialJitterDistance": INI::parseReal;
        /// FXList to do when missile 'launches'
        m_launchFX: FXListRef, "LaunchFX": parseFXList;
        /// FXList to do when missile 'ignites'
        m_ignitionFX: FXListRef, "IgnitionFX": parseFXList;
        m_deliveryDecalTemplate: RadiusDecalTemplate, "DeliveryDecal": parseRadiusDecalTemplate;
        m_deliveryDecalRadius: Real, "DeliveryDecalRadius": INI::parseReal;
    }
}
module_data!(NeutronMissileUpdateModuleData: UpdateModuleData);
