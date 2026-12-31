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

//! Translated to Rust and changed: of DeployStyleAIUpdate.cpp and DeployStyleAIUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

fields! {
    #[derive(Clone)]
    pub struct DeployStyleAIUpdate : AIUpdateInterface, state {
        m_state: DeployStateTypes = DeployStateTypes::READY_TO_MOVE, state;
        m_frameToWaitForDeploy: u32, state;
    }
}
impl Snapshot for DeployStyleAIUpdate {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        if xferVersion(xfer, 4)? < 4 {
            return Err(xfer::Error("a saved game of an old version of the original"));
        }
        self.base.xfer(xfer)?;
        self.m_state.xfer(xfer)?;
        self.m_frameToWaitForDeploy.xfer(xfer)
    }
}
class!(DeployStyleAIUpdate = classes::DEPLOY_STYLE_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);

impl DeployStyleAIUpdate {
    pub const MODULE: ModuleClass =
        ModuleClass { update: Some(|w, this| laterThan::<AIUpdateInterface>(w, this, "DeployStyleAIUpdate.update")), ..ModuleClass::of::<Self>() };
}
