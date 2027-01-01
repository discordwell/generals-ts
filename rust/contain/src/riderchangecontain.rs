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

//! Translated to Rust and changed: of RiderChangeContain.cpp and RiderChangeContain.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct RiderChangeContain : TransportContain, state {
        m_extraSlotsInUse_RiderChangeContain: i32, state;
        m_frameExitNotBusy_RiderChangeContain: u32, state;
        m_scuttledOnFrame: u32, state;
        m_containing: bool, state;
    }
}
impl Snapshot for RiderChangeContain {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // Once more, in the C++ too
        self.base.m_payloadCreated.xfer(xfer)?;
        self.m_extraSlotsInUse_RiderChangeContain.xfer(xfer)?;
        self.m_frameExitNotBusy_RiderChangeContain.xfer(xfer)
    }
}
class!(RiderChangeContain = classes::RIDER_CHANGE_CONTAIN, shared, is TransportContain OpenContain UpdateModule BehaviorModule);

impl RiderChangeContain {
    pub const MODULE: ModuleClass = ModuleClass {
        update: Some(|_, _| later("RiderChangeContain.update")),
        contain: Some(&ContainModuleInterface { friend_getRider: OpenContain::getFirstContained, ..OpenContain::CONTAIN }),
        ..ModuleClass::of::<Self>()
    };
}
