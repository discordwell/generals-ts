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

//! Translated to Rust and changed: of CrateCollide.cpp and CrateCollide.h what INI files say.

use super::*;

fields! {
    in Rules;
    #[derive(Clone)]
    pub struct CrateCollideModuleData : CollideModuleData {
        /// the kind(s) of units that can be collided with
        m_kindof: KindOfMaskType, "RequiredKindOf": KindOfMaskType::parseFromINI;
        /// the kind(s) of units that CANNOT be collided with
        m_kindofnot: KindOfMaskType, "ForbiddenKindOf": KindOfMaskType::parseFromINI;
        /// This crate cannot be picked up by the player of the dead thing that made it.
        m_isForbidOwnerPlayer: bool, "ForbidOwnerPlayer": INI::parseBool;
        /// This crate can be picked up by a Building (bypassing AI requirement)
        m_isBuildingPickup: bool, "BuildingPickup": INI::parseBool;
        /// Can this crate only be picked up by a human player? (Mission thing)
        m_isHumanOnlyPickup: bool, "HumanOnly": INI::parseBool;
        /// Can only be picked up by a unit whose player has this science
        m_pickupScience: ScienceType = ScienceType::SCIENCE_INVALID, "PickupScience": parseScience;
        /// FXList to play when activated
        m_executeFX: FXListRef, "ExecuteFX": parseFXList;
        /// Anim2D to play at crate location
        m_executionAnimationTemplate: AsciiString, "ExecuteAnimation": INI::parseAsciiString;
        m_executeAnimationDisplayTimeInSeconds: Real, "ExecuteAnimationTime": INI::parseReal;
        /// rise animation up while playing
        m_executeAnimationZRisePerSecond: Real, "ExecuteAnimationZRise": INI::parseReal;
        /// Read from the INI, but nobody asks for it.
        m_executeAnimationFades: bool = true, "ExecuteAnimationFades": INI::parseBool;
    }
}
module_data!(CrateCollideModuleData: CollideModuleData);
