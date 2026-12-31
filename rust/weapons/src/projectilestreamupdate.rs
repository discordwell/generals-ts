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

//! Translated to Rust and changed: of ProjectileStreamUpdate.cpp and ProjectileStreamUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct ProjectileStreamUpdate : UpdateModule, version 2 {
        /// The C++'s constructor sets a local array of this name instead, but new memory is 0 there, which is INVALID_ID.
        m_projectileIDs: [ObjectID; MAX_PROJECTILE_STREAM as usize], save;
        m_nextFreeIndex: i32, save;
        m_firstValidIndex: i32, save;
        m_owningObject: ObjectID = ObjectID::INVALID_ID, save;
        /// Need to insert a hole if target changes, so track target ID and target position
        m_targetObject: ObjectID = ObjectID::INVALID_ID, save(since 2);
        m_targetPosition: Coord3D, save(since 2);
    }
}
class!(ProjectileStreamUpdate = classes::PROJECTILE_STREAM_UPDATE, private, is UpdateModule BehaviorModule);

impl ProjectileStreamUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("ProjectileStreamUpdate.update")), ..ModuleClass::of::<Self>() };
}
