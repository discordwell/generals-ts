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

//! Translated to Rust and changed: of ParkingPlaceBehavior.h and ParkingPlaceBehavior.cpp what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_HealingInfo, state {
        m_gettingHealedID: ObjectID = ObjectID::INVALID_ID, state;
        m_healStartFrame: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_RunwayInfo, state {
        m_start: Coord3D, state;
        m_end: Coord3D, state;
        m_inUseBy: ObjectID = ObjectID::INVALID_ID, state;
        m_nextInLineForTakeoff: ObjectID = ObjectID::INVALID_ID, state;
        m_wasInLine: bool, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior_ParkingPlaceInfo, state {
        m_hangarStart: Coord3D, state;
        m_hangarStartOrient: Real, state;
        m_location: Coord3D, state;
        m_prep: Coord3D, state;
        m_orientation: Real, state;
        m_runway: i32, state;
        m_door: ExitDoorType = ExitDoorType::DOOR_NONE_AVAILABLE, state;
        m_objectInSpace: ObjectID = ObjectID::INVALID_ID, state;
        m_reservedForExit: bool, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct ParkingPlaceBehavior : UpdateModule, state {
        m_heliRallyPoint: Coord3D, state;
        /// Only move to the rally point if this is true
        m_heliRallyPointExists: bool, state;
        m_nextHealFrame: u32 = 1073741823, state;
        m_spaces: Vec<ParkingPlaceBehavior_ParkingPlaceInfo>, state;
        m_runways: Vec<ParkingPlaceBehavior_RunwayInfo>, state;
        /// note, this list can vary in size, and be larger than the parking space count
        m_healing: Vec<ParkingPlaceBehavior_HealingInfo>, state;
        m_gotInfo: bool, state;
    }
}
class!(ParkingPlaceBehavior = classes::PARKING_PLACE_BEHAVIOR, private, is UpdateModule BehaviorModule);
// XFER 3

impl ParkingPlaceBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("ParkingPlaceBehavior.ParkingPlaceBehavior")),
        update: Some(|_, _| later("ParkingPlaceBehavior.update")),
        onDie: Some(|_, _, _| notYet("ParkingPlaceBehavior.onDie")),
        loadPostProcess: Some(|_, _| notYet("ParkingPlaceBehavior.loadPostProcess")),
        ..ModuleClass::unsaved::<Self>()
    };
}
