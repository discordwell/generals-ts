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
class!(NeutronMissileSlowDeathBehavior = classes::NEUTRON_MISSILE_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);
// XFER 1

impl NeutronMissileSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("NeutronMissileSlowDeathBehavior.update")), ..ModuleClass::unsaved::<Self>() };
}
