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

//! Translated to Rust and changed: of FirestormDynamicGeometryInfoUpdate.cpp and FirestormDynamicGeometryInfoUpdate.h what a module has and what the original saves of it.

use crate::*;
use enums::*;
use fields::fields;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct FirestormDynamicGeometryInfoUpdate : DynamicGeometryInfoUpdate, version 1 {
        m_myParticleSystemID: [ParticleSystemID; MAX_FIRESTORM_SYSTEMS as usize], save;
        /// TRUE once the effects have been fired off
        m_effectsFired: bool, save;
        /// TRUE once we have placed the scorch mark
        m_scorchPlaced: bool, save;
        /// frame we last did damage on
        m_lastDamageFrame: u32, save;
    }
}
class!(FirestormDynamicGeometryInfoUpdate = classes::FIRESTORM_DYNAMIC_GEOMETRY_INFO_UPDATE, private, is DynamicGeometryInfoUpdate UpdateModule BehaviorModule);

impl FirestormDynamicGeometryInfoUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("FirestormDynamicGeometryInfoUpdate.update")), ..ModuleClass::of::<Self>() };
}
