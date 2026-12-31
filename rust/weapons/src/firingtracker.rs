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

//! Translated to Rust and changed: of FiringTracker.cpp and FiringTracker.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FiringTracker : UpdateModule, version 1 {
        /// How many times I have shot at the same thing
        m_consecutiveShots: i32, save;
        /// The thing I have shot so many times
        m_victimID: ObjectID = ObjectID::INVALID_ID, save;
        /// This is the frame I should cool down at, and is pushed back every time a shot is fired
        m_frameToStartCooldown: u32, save;
        /// Even more than AutoReload, this means it will pre-emptively reload instead of event triggering a delay after the last shot
        m_frameToForceReload: u32, state;
        /// if sound is looping, frame to stop looping it (or zero if not looping)
        m_frameToStopLoopingSound: u32, state;
        m_audioHandle: u32 = AudioHandleSpecialValues::AHSV_NoSound.0 as u32, state;
    }
}
class!(FiringTracker = classes::FIRING_TRACKER, private, is UpdateModule BehaviorModule);

impl FiringTracker {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("FiringTracker.FiringTracker")),
        update: Some(|_, _| later("FiringTracker.update")),
        phase: Some(world::PHASE_FINAL),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::ALL),
        ..ModuleClass::of::<Self>()
    };
}
