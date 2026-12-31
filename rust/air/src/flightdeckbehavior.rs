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

//! Translated to Rust and changed: of FlightDeckBehavior.h and FlightDeckBehavior.cpp what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, saved_fields, xferVersion};

pub const MAX_RUNWAYS: usize = 2;

fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior_HealingInfo, state {
        m_gettingHealedID: ObjectID = ObjectID::INVALID_ID, state;
        m_healStartFrame: u32, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior_RunwayInfo, state {
        m_start: Coord3D, state;
        m_startTransform: Matrix3D, state;
        m_end: Coord3D, state;
        m_landingStart: Coord3D, state;
        m_landingEnd: Coord3D, state;
        m_taxi: Vec<Coord3D>, state;
        m_creation: Vec<Coord3D>, state;
        m_startOrient: Real, state;
        m_inUseByForTakeoff: ObjectID = ObjectID::INVALID_ID, state;
        m_inUseByForLanding: ObjectID = ObjectID::INVALID_ID, state;
    }
}

fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior_FlightDeckInfo, state {
        m_prep: Coord3D, state;
        m_orientation: Real, state;
        m_runway: i32, state;
        m_objectInSpace: ObjectID = ObjectID::INVALID_ID, state;
    }
}

saved_fields! {
    FlightDeckBehavior_FlightDeckInfo { m_objectInSpace }
    FlightDeckBehavior_RunwayInfo { m_inUseByForTakeoff m_inUseByForLanding }
    FlightDeckBehavior_HealingInfo { m_gettingHealedID m_healStartFrame }
}
fields! {
    #[derive(Clone)]
    pub struct FlightDeckBehavior : AIUpdateInterface, state {
        m_nextHealFrame: u32 = 1073741823, state;
        m_nextCleanupFrame: u32, state;
        m_startedProductionFrame: u32 = 1073741823, state;
        m_nextAllowedProductionFrame: u32, state;
        m_designatedTarget: ObjectID = ObjectID::INVALID_ID, state;
        m_designatedPosition: Coord3D, state;
        m_thingTemplate: ThingTemplateRef, state;
        m_spaces: Vec<FlightDeckBehavior_FlightDeckInfo>, state;
        m_runways: Vec<FlightDeckBehavior_RunwayInfo>, state;
        /// note, this list can vary in size, and be larger than the parking space count
        m_healing: Vec<FlightDeckBehavior_HealingInfo>, state;
        m_nextLaunchWaveFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the ramp has completed raising.
        m_rampUpFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the catapult effect created.
        m_catapultSystemFrame: [u32; MAX_RUNWAYS], state;
        /// The frame the ramp begins to lower.
        m_lowerRampFrame: [u32; MAX_RUNWAYS], state;
        m_designatedCommand: AICommandType = AICommandType::AICMD_NO_COMMAND, state;
        m_gotInfo: bool, state;
        m_rampUp: [bool; MAX_RUNWAYS], state;
    }
}
impl Snapshot for FlightDeckBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // How many there are says its data, and where they are its model.
        xfer::resized::<u8, _>(&mut self.m_spaces, xfer)?;
        xfer::resized::<u8, _>(&mut self.m_runways, xfer)?;
        xfer::counted::<u8, _>(&mut self.m_healing, xfer)?;
        self.m_nextHealFrame.xfer(xfer)?;
        self.m_nextCleanupFrame.xfer(xfer)?;
        self.m_startedProductionFrame.xfer(xfer)?;
        self.m_nextAllowedProductionFrame.xfer(xfer)?;
        self.m_designatedTarget.xfer(xfer)?;
        self.m_designatedCommand.xfer(xfer)?;
        self.m_designatedPosition.xfer(xfer)?;
        let mut maxRunways = MAX_RUNWAYS as u32;
        maxRunways.xfer(xfer)?;
        for i in 0..MAX_RUNWAYS {
            self.m_nextLaunchWaveFrame[i].xfer(xfer)?;
            self.m_rampUpFrame[i].xfer(xfer)?;
            self.m_catapultSystemFrame[i].xfer(xfer)?;
            self.m_lowerRampFrame[i].xfer(xfer)?;
            self.m_rampUp[i].xfer(xfer)?
        }
        Ok(())
    }
}
class!(FlightDeckBehavior = classes::FLIGHT_DECK_BEHAVIOR, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl FlightDeckBehavior {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("FlightDeckBehavior.FlightDeckBehavior")),
        update: Some(|_, _| later("FlightDeckBehavior.update")),
        onDie: Some(|_, _, _| notYet("FlightDeckBehavior.onDie")),
        loadPostProcess: Some(|_, _| notYet("FlightDeckBehavior.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
