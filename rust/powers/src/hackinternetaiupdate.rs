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

//! Translated to Rust and changed: of HackInternetAIUpdate.cpp and HackInternetAIUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct HackInternetAIUpdate : AIUpdateInterface, state {
        m_hasPendingCommand: bool, state;
        m_pendingCommand: AICommandParmsStorage, state;
    }
}
impl Snapshot for HackInternetAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_hasPendingCommand.xfer(xfer)?;
        if self.m_hasPendingCommand { self.m_pendingCommand.xfer(xfer) } else { Ok(()) }
    }
}
class!(HackInternetAIUpdate = classes::HACK_INTERNET_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl HackInternetAIUpdate {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "HackInternetAIUpdate.update")), ..ModuleClass::of::<Self>() };
}
