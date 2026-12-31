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

//! Translated to Rust and changed: of NeutronMissileSlowDeathUpdate.cpp and NeutronMissileSlowDeathUpdate.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use object::*;
use xfer::{Saved, Snapshot, Xfer, xferVersion};

const MAX_NEUTRON_BLASTS: usize = NeutronBlast::MAX_NEUTRON_BLASTS.0 as usize;

fields! {
    #[derive(Clone)]
    pub struct NeutronMissileSlowDeathBehavior : SlowDeathBehavior, state {
        /// frame we were activated on
        m_activationFrame: u32, state;
        m_scorchPlaced: bool, state;
        m_completedBlasts: [bool; MAX_NEUTRON_BLASTS], state;
        m_completedScorchBlasts: [bool; MAX_NEUTRON_BLASTS], state;
    }
}
impl Snapshot for NeutronMissileSlowDeathBehavior {
    fn xfer(&mut self, xfer: &mut dyn Xfer) -> xfer::Result<()> {
        xferVersion(xfer, 1)?;
        self.base.xfer(xfer)?;
        self.m_activationFrame.xfer(xfer)?;
        xfer::fixed::<u8, _, _>(&mut self.m_completedBlasts, xfer)?;
        xfer::each(&mut self.m_completedScorchBlasts, xfer)?;
        self.m_scorchPlaced.xfer(xfer)
    }
}
class!(NeutronMissileSlowDeathBehavior = classes::NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl NeutronMissileSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("NeutronMissileSlowDeathBehavior.update")), ..ModuleClass::of::<Self>() };
}
