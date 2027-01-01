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

//! Translated to Rust and changed: of DumbProjectileBehavior.cpp and DumbProjectileBehavior.h what INI files say.

use super::*;

const DEFAULT_MAX_LIFESPAN: u32 = 10 * LOGICFRAMES_PER_SECOND as u32;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct DumbProjectileBehaviorModuleData : UpdateModuleData {
        /// The first airborne control point will be this high above the highest intervening terrain
        m_firstHeight: Real, "FirstHeight": INI::parseReal;
        /// And the second, this.
        m_secondHeight: Real, "SecondHeight": INI::parseReal;
        /// The first point will be this percent along the target line
        m_firstPercentIndent: Real, "FirstPercentIndent": INI::parsePercentToReal;
        /// And the second, this.
        m_secondPercentIndent: Real, "SecondPercentIndent": INI::parsePercentToReal;
        m_maxLifespan: u32 = DEFAULT_MAX_LIFESPAN, "MaxLifespan": INI::parseDurationUnsignedInt;
        m_tumbleRandomly: bool, "TumbleRandomly": INI::parseBool;
        m_orientToFlightPath: bool = true, "OrientToFlightPath": INI::parseBool;
        m_detonateCallsKill: bool, "DetonateCallsKill": INI::parseBool;
        m_garrisonHitKillCount: i32, "GarrisonHitKillCount": INI::parseInt;
        /// the kind(s) of units that can be collided with
        m_garrisonHitKillKindof: KindOfMaskType, "GarrisonHitKillRequiredKindOf": KindOfMaskType::parseFromINI;
        /// the kind(s) of units that CANNOT be collided with
        m_garrisonHitKillKindofNot: KindOfMaskType, "GarrisonHitKillForbiddenKindOf": KindOfMaskType::parseFromINI;
        m_garrisonHitKillFX: FXListRef, "GarrisonHitKillFX": parseFXList;
        m_flightPathAdjustDistPerFrame: Real, "FlightPathAdjustDistPerSecond": INI::parseVelocityReal;
    }
}
module_data!(DumbProjectileBehaviorModuleData: UpdateModuleData);
