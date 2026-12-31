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

//! Translated to Rust and changed: of HelicopterSlowDeathUpdate.cpp and HelicopterSlowDeathUpdate.h what a module has and what the original saves of it.

use crate::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HelicopterSlowDeathBehavior : SlowDeathBehavior, version 1 {
        m_orbitDirection: i32 = 1, save;
        /// angle of the direction "forward" we want to move in our downspin which is independent of the actual direction angle of the object
        m_forwardAngle: Real, save;
        /// the speed we're travelling forward in our spiral orbit
        m_forwardSpeed: Real, save;
        /// rads per frame that we change our facing direction
        m_selfSpin: Real, save;
        /// TRUE when our self spin rate is increasing towards the MaxSelfSpin
        m_selfSpinTowardsMax: bool, save;
        m_lastSelfSpinUpdateFrame: u32, save;
        m_bladeFlyOffFrame: u32, save;
        m_hitGroundFrame: u32, save;
    }
}
class!(HelicopterSlowDeathBehavior = classes::HELICOPTER_SLOW_DEATH_BEHAVIOR, private, is SlowDeathBehavior UpdateModule BehaviorModule);

impl HelicopterSlowDeathBehavior {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("HelicopterSlowDeathBehavior.update")), ..ModuleClass::of::<Self>() };
}
