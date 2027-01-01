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

//! Translated to Rust and changed: of MissileAIUpdate.cpp and MissileAIUpdate.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct MissileAIUpdateModuleData : AIUpdateModuleData {
        /// if true, attack object, not pos
        m_tryToFollowTarget: bool = true, "TryToFollowTarget": INI::parseBool;
        /// num frames till missile runs out of motive power (0 == inf)
        m_fuelLifetime: u32, "FuelLifetime": INI::parseDurationUnsignedInt;
        /// delay in frames from when missile is 'fired', to when it starts moving
        m_ignitionDelay: u32, "IgnitionDelay": INI::parseDurationUnsignedInt;
        m_initialVel: Real, "InitialVelocity": INI::parseVelocityReal;
        m_initialDist: Real, "DistanceToTravelBeforeTurning": INI::parseReal;
        /// If I get this close to my target, start ignoring my preferred height
        m_diveDistance: Real, "DistanceToTargetBeforeDiving": INI::parseReal;
        /// FXList to do when missile 'ignites'
        m_ignitionFX: FXListRef, "IgnitionFX": parseFXList;
        /// if true, limit speed of projectile to the Weapon's info
        m_useWeaponSpeed: bool, "UseWeaponSpeed": INI::parseBool;
        /// If true, don't just stop thrusting, blow up when out of gas
        m_detonateOnNoFuel: bool, "DetonateOnNoFuel": INI::parseBool;
        m_garrisonHitKillCount: i32, "GarrisonHitKillCount": INI::parseInt;
        /// the kind(s) of units that can be collided with
        m_garrisonHitKillKindof: KindOfMaskType, "GarrisonHitKillRequiredKindOf": KindOfMaskType::parseFromINI;
        /// the kind(s) of units that CANNOT be collided with
        m_garrisonHitKillKindofNot: KindOfMaskType, "GarrisonHitKillForbiddenKindOf": KindOfMaskType::parseFromINI;
        m_garrisonHitKillFX: FXListRef, "GarrisonHitKillFX": parseFXList;
        /// How far I scatter when Jammed
        m_distanceScatterWhenJammed: Real = 75.0, "DistanceScatterWhenJammed": INI::parseReal;
        /// If I get this close to my target, guaranteed hit.
        m_lockDistance: Real = 75.0, "DistanceToTargetForLock": INI::parseReal;
        /// if true, kill() will be called, instead of KILL_SELF state, which calls destroy.
        m_detonateCallsKill: bool, "DetonateCallsKill": INI::parseBool;
        /// If I have detonated and entered the KILL-SELF state, how long do I wait before I Kill/destroy self? Just long enough for the contrail to catch up to me
        m_killSelfDelay: i32 = 3, "KillSelfDelay": signed(INI::parseDurationUnsignedInt);
    }
}
module_data!(MissileAIUpdateModuleData: AIUpdateModuleData);
