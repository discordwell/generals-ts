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

//! Translated to Rust and changed: of CommandButtonHuntUpdate.cpp and CommandButtonHuntUpdate.h what a module has and what the original saves of it.

use fields::fields;
use object::*;
use text::AsciiString;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct CommandButtonHuntUpdate : UpdateModule, state {
        m_commandButtonName: AsciiString, state;
        m_commandButton: CommandButtonRef, state;
    }
}
impl Snapshot for CommandButtonHuntUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        // Which button of its command set that is, is looked up when it is asked for.
        self.m_commandButtonName.xfer(xfer)
    }
}
class!(CommandButtonHuntUpdate = classes::COMMAND_BUTTON_HUNT_UPDATE, private, is UpdateModule BehaviorModule);

impl CommandButtonHuntUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("CommandButtonHuntUpdate.CommandButtonHuntUpdate")),
        update: Some(|_, _| later("CommandButtonHuntUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
