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

//! Translated to Rust and changed: of SpawnPointProductionExitUpdate.cpp and SpawnPointProductionExitUpdate.h what a module has and what the original saves of it.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpawnPointProductionExitUpdate : UpdateModule, version 1 {
        /// Who I think is in each spot.  I can validate their existence to see if I am free to exit something.
        m_spawnPointOccupier: [ObjectID; MAX_SPAWN_POINTS as usize], save;
        /// To prevent creation bugs, only init the World coords when first asked for one
        m_bonesInitialized: bool, state;
        /// How many in the array are actually live and valid
        m_spawnPointCount: i32, state;
        /// Where my little friends will be created
        m_worldCoordSpawnPoints: [Coord3D; MAX_SPAWN_POINTS as usize], state;
        /// And what direction they should face
        m_worldAngleSpawnPoints: [Real; MAX_SPAWN_POINTS as usize], state;
    }
}
class!(SpawnPointProductionExitUpdate = classes::SPAWN_POINT_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl SpawnPointProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|_, _| notYet("SpawnPointProductionExitUpdate.SpawnPointProductionExitUpdate")),
        update: Some(|_, _| later("SpawnPointProductionExitUpdate.update")),
        ..ModuleClass::of::<Self>()
    };
}
