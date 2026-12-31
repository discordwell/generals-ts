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

//! Translated to Rust and changed: of QueueProductionExitUpdate.cpp and QueueProductionExitUpdate.h what a module has and what the original saves of it.

use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct QueueProductionExitUpdate : UpdateModule, version 1 {
        /// When this hits zero, I can exit again
        m_currentDelay: u32, save;
        /// Where units should move to after they have reached the "natural" rally point
        m_rallyPoint: Coord3D, save;
        /// Only move to the rally point if this is true
        m_rallyPointExists: bool, save;
        /// I can think of myself as ready when the previous guy is this far away.
        m_creationClearDistance: Real, save;
        /// how many times must I still override the delay timer
        m_currentBurstCount: u32, save;
    }
}
class!(QueueProductionExitUpdate = classes::QUEUE_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl QueueProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("QueueProductionExitUpdate.QueueProductionExitUpdate")),
        update: Some(|_, _| later("QueueProductionExitUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
