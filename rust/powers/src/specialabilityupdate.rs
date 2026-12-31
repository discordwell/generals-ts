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

//! Translated to Rust and changed: of SpecialAbilityUpdate.cpp and SpecialAbilityUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpecialAbilityUpdate : SpecialPowerUpdateModule, version 1 {
        m_active: bool, save;
        m_prepFrames: u32, save;
        /// Used for packing/unpacking unit before or after using ability.
        m_animFrames: u32, save;
        m_targetID: ObjectID = ObjectID::INVALID_ID, save;
        m_targetPos: Coord3D, save;
        m_locationCount: i32, save;
        m_specialObjectIDList: Vec<ObjectID>, save;
        /// The size of m_specialObjectIDList
        m_specialObjectEntries: u32, save;
        m_noTargetCommand: bool, save;
        m_packingState: SpecialAbilityUpdate_PackingState = SpecialAbilityUpdate_PackingState::STATE_NONE, save;
        m_facingInitiated: bool, save;
        m_facingComplete: bool, save;
        m_withinStartAbilityRange: bool, save;
        /// smaller targets cause this flag to toggle, making the particle effect more sparse
        m_doDisableFXParticles: bool = true, save;
        /// used to track the accelerating flash of the capture FX
        m_captureFlashPhase: Real, save;
    }
}
class!(SpecialAbilityUpdate = classes::SPECIAL_ABILITY_UPDATE, private, is SpecialPowerUpdateModule UpdateModule BehaviorModule);

impl SpecialAbilityUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SpecialAbilityUpdate.SpecialAbilityUpdate")),
        update: Some(|_, _| later("SpecialAbilityUpdate.update")),
        loadPostProcess: Some(|_, _| notYet("SpecialAbilityUpdate.loadPostProcess")),
        ..ModuleClass::of::<Self>()
    };
}
