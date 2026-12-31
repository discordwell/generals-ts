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

//! Translated to Rust and changed: of HeightDieUpdate.cpp and HeightDieUpdate.h what a module has and what the original saves of it.

use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct HeightDieUpdate : UpdateModule, version 2 {
        /// TRUE once we have triggered death
        m_hasDied: bool, save;
        /// TRUE once we destroy attached systems (so we do it only once)
        m_particlesDestroyed: bool, save;
        /// we record our last position for logic that needs to know our direction of travel
        m_lastPosition: Coord3D = Coord3D { x: -1.0, y: -1.0, z: -1.0 }, save;
        /// Earliest we are allowed to think about dying
        m_earliestDeathFrame: u32 = 0xffffffff, save(since 2);
    }
}
class!(HeightDieUpdate = classes::HEIGHT_DIE_UPDATE, private, is UpdateModule BehaviorModule);

impl HeightDieUpdate {
    pub const MODULE: ModuleClass = ModuleClass { update: Some(|_, _| later("HeightDieUpdate.update")), ..ModuleClass::of::<Self>() };
}
