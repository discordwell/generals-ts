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

//! Translated to Rust and changed: of JetAIUpdate.h and JetAIUpdate.cpp what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct JetAIUpdate : AIUpdateInterface, state {
        /// remember this, so that if our producer dies, we have a place to circle aimlessly
        m_producerLocation: Coord3D, state;
        m_attackLocoExpireFrame: u32, state;
        m_attackersMissExpireFrame: u32, state;
        /// if nonzero, return to base at this frame when we are idle, even if not out of ammo
        m_returnToBaseFrame: u32, state;
        /// object(s) currently targeting us, if any
        m_targetedBy: Vec<ObjectID>, state;
        m_untargetableExpireFrame: u32, state;
        m_flags: i32, state;
        m_enginesOn: bool = true, state;
        m_mostRecentCommand: AICommandParmsStorage, state;
        /// The template of what is seen over whom it aims at
        m_lockonDrawable: ThingTemplateRef, state;
        m_landingPosForHelipadStuff: Coord3D, state;
    }
}
class!(JetAIUpdate = classes::JET_AI_UPDATE, shared, is AIUpdateInterface UpdateModule BehaviorModule);
// XFER 2

impl JetAIUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("JetAIUpdate.JetAIUpdate")),
        update: Some(|_, _| later("JetAIUpdate.update")),
        onObjectCreated: Some(|_, _| notYet("JetAIUpdate.onObjectCreated")),
        onDelete: Some(|_, _| notYet("JetAIUpdate.onDelete")),
        loadPostProcess: Some(|_, _| notYet("JetAIUpdate.loadPostProcess")),
        ..ModuleClass::unsaved::<Self>()
    };
}
