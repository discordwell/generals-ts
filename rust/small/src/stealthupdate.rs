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

//! Translated to Rust and changed: of StealthUpdate.cpp and StealthUpdate.h what a module has and what the original saves of it.

use bitflags::DisabledMaskType;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct StealthUpdate : UpdateModule, version 2 {
        m_stealthAllowedFrame: u32, save;
        m_detectionExpiresFrame: u32, save;
        m_enabled: bool, save;
        m_pulsePhaseRate: Real = 0.2, save;
        m_pulsePhase: Real, save;
        /// The player that we want to be disguised as, and might not be yet.
        m_disguiseAsPlayerIndex: i32 = -1, save;
        /// The same for the template.
        m_disguiseAsTemplate: ThingTemplateRef, save;
        /// How many frames are left before the transition is complete. In its middle the drawable changes.
        m_disguiseTransitionFrames: u32, save;
        m_disguiseHalfpointReached: bool, save;
        /// Set while we gain the disguise, clear while we lose it.
        m_transitioningToDisguise: bool, save;
        /// We're disguised as far as other players are concerned.
        m_disguised: bool, save;
        /// 0 means forever, everything else is the number of frames before the stealth is lost.
        m_framesGranted: u32, save(since 2);
        m_nextBlackMarketCheckFrame: u32, state;
        /// Not saved: the disguise has to come back after loading.
        m_xferRestoreDisguise: bool, state;
    }
}
class!(StealthUpdate = classes::STEALTH_UPDATE, shared, is UpdateModule BehaviorModule);

impl StealthUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("StealthUpdate.StealthUpdate")),
        update: Some(|_, _| later("StealthUpdate.update")),
        disabledTypesToProcess: Some(|_, _| DisabledMaskType::bit(DisabledType::DISABLED_HELD.0)),
        loadPostProcess: Some(|_, _| notYet("StealthUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
