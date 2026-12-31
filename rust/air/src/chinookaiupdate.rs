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

//! Translated to Rust and changed: of ChinookAIUpdate.cpp and ChinookAIUpdate.h what a module has and what the original saves of it.

use economy::SupplyTruckAIUpdate;
use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct ChinookAIUpdate : SupplyTruckAIUpdate, state {
        m_hasPendingCommand: bool, state;
        /// yep, that's right, even if we start "on ground"
        m_flightStatus: ChinookFlightStatus = ChinookFlightStatus::CHINOOK_FLYING, state;
        m_airfieldForHealing: ObjectID = ObjectID::INVALID_ID, state;
        m_originalPos: Coord3D, state;
        m_pendingCommand: AICommandParmsStorage, state;
    }
}
impl Snapshot for ChinookAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        let version = xferVersion(xfer, 2)?;
        self.base.xfer(xfer)?;
        self.m_hasPendingCommand.xfer(xfer)?;
        if self.m_hasPendingCommand {
            self.m_pendingCommand.xfer(xfer)?
        }
        self.m_flightStatus.xfer(xfer)?;
        self.m_airfieldForHealing.xfer(xfer)?;
        if version >= 2 { self.m_originalPos.xfer(xfer) } else { Ok(()) }
    }
}
class!(ChinookAIUpdate = classes::CHINOOK_AI_UPDATE, shared, is SupplyTruckAIUpdate AIUpdateInterface UpdateModule BehaviorModule);

impl ChinookAIUpdate {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "ChinookAIUpdate.update")), ..ModuleClass::of::<Self>() };
}
