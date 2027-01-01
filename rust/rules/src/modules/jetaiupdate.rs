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

//! Translated to Rust and changed: of JetAIUpdate.h and JetAIUpdate.cpp what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct JetAIUpdateModuleData : AIUpdateModuleData {
        m_outOfAmmoDamagePerSecond: Real, "OutOfAmmoDamagePerSecond": INI::parsePercentToReal;
        /// percent of distance from start (100%) to end (0%) that gives us max lift. Higher value lifts off sooner.
        m_takeoffDistForMaxLift: Real, "TakeoffDistForMaxLift": INI::parsePercentToReal;
        /// in Generals only: percent of the top speed that gives us max lift
        m_takeoffSpeedForMaxLift: Real = 1.0, "TakeoffSpeedForMaxLift": INI::parsePercentToReal;
        /// how far off the ground to lift the drawable when taxiing
        m_minHeight: Real, "MinHeight": INI::parseReal;
        /// tweaking the park loc
        m_parkingOffset: Real, "ParkingOffset": INI::parseReal;
        /// our sneaky offset when attacking (or zero)
        m_sneakyOffsetWhenAttacking: Real, "SneakyOffsetWhenAttacking": INI::parseReal;
        /// if t, keeps its parking space reservation even when airborne
        m_keepsParkingSpaceWhenAirborne: bool = true, "KeepsParkingSpaceWhenAirborne": INI::parseBool;
        /// if t, needs runways to takeoff/land
        m_needsRunway: bool = true, "NeedsRunway": INI::parseBool;
        /// pre-takeoff pause
        m_takeoffPause: u32, "TakeoffPause": INI::parseDurationUnsignedInt;
        /// custom attacking loco
        m_attackingLoco: LocomotorSetType = LocomotorSetType::LOCOMOTORSET_NORMAL, "AttackLocomotorType": INI::parseIndexList(TheLocomotorSetNames);
        /// custom return-for-ammo loco
        m_returningLoco: LocomotorSetType = LocomotorSetType::LOCOMOTORSET_NORMAL, "ReturnForAmmoLocomotorType": INI::parseIndexList(TheLocomotorSetNames);
        /// if we have a custom attack loco, it persists for this long after attack is done
        m_attackLocoPersistTime: u32, "AttackLocomotorPersistTime": INI::parseDurationUnsignedInt;
        /// how long after our attack we continue immunity
        m_attackersMissPersistTime: u32, "AttackersMissPersistTime": INI::parseDurationUnsignedInt;
        /// time it takes for someone to lock-on to us.
        m_lockonTime: u32, "LockonTime": INI::parseDurationUnsignedInt;
        /// template used for lockon.
        m_lockonCursor: AsciiString, "LockonCursor": INI::parseAsciiString;
        /// how far away the lockon cursor starts.
        m_lockonInitialDist: Real = 100.0, "LockonInitialDist": INI::parseReal;
        m_lockonFreq: Real = 0.5, "LockonFreq": INI::parseReal;
        /// how many times to spin around it
        m_lockonAngleSpin: Real = 720.0, "LockonAngleSpin": INI::parseAngleReal;
        /// A Real in the C++, into which parseBool writes one byte. It is only asked whether it is 0.
        m_lockonBlinky: bool, "LockonBlinky": INI::parseBool;
        /// if we're idle for this long, return to base
        m_returnToBaseIdleTime: u32, "ReturnToBaseIdleTime": INI::parseDurationUnsignedInt;
    }
}
module_data!(JetAIUpdateModuleData: AIUpdateModuleData);
