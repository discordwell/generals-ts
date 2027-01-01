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

//! Translated to Rust and changed: SpawnPointProductionExitUpdate.cpp: whoever is made here stands at a bone of the building that has the name of a spawn point, as long as one is free, and stays there.
//!
//! The original works the places out once and keeps them. A building does not move, so here they are asked for each time.

use enums::*;
use fields::fields;
use math::basetype::Coord3D;
use object::*;

fields! {
    #[derive(Clone)]
    pub struct SpawnPointProductionExitUpdate : UpdateModule, version 1 {
        /// Who I think is in each spot.  I can validate their existence to see if I am free to exit something.
        m_spawnPointOccupier: [ObjectID; MAX_SPAWN_POINTS as usize], save;
    }
}
class!(SpawnPointProductionExitUpdate = classes::SPAWN_POINT_PRODUCTION_EXIT_UPDATE, private, is UpdateModule BehaviorModule);

impl SpawnPointProductionExitUpdate {
    pub const MODULE: ModuleClass = ModuleClass {
        constructor: Some(|w, this| constructAsleep(w, this, UPDATE_SLEEP_FOREVER)),
        update: Some(|_, _| UPDATE_SLEEP_FOREVER),
        exit: Some(&Self::EXIT),
        ..ModuleClass::of::<Self>()
    };
    const EXIT: ExitInterface = ExitInterface {
        reserveDoorForExit: |w, this, _, _| {
            if Self::freePlace(w, own(this)).is_some() { ExitDoorType::DOOR_1 } else { ExitDoorType::DOOR_NONE_AVAILABLE }
        },
        exitObjectViaDoor: |w, this, newObj, _| Self::exitObjectViaDoor(w, own(this), newObj),
        exitObjectByBudding: |_, _, _, _| {},
        ..ExitInterface::ALWAYS
    };

    /// The first spot in which nobody stands who is still there, and where it lies: revalidateOccupiers
    fn freePlace(w: &mut Now, this: Idx<Self>) -> Option<(usize, math::matrix3d::Matrix3D)> {
        let me = w.owner::<_, Object>(this)?;
        let name = &data::<SpawnPointProductionExitUpdateModuleData>(w, this).m_spawnPointBoneNameData;
        let places = Object::getMultiLogicalBonePosition(w, me, name, MAX_SPAWN_POINTS as usize, true);
        let occupiers = w[this].m_spawnPointOccupier.map(|id| if w.findObjectByID(id).is_some() { id } else { ObjectID::INVALID_ID });
        w[this].m_spawnPointOccupier = occupiers;
        let free = occupiers.iter().take(places.len()).position(|id| *id == ObjectID::INVALID_ID)?;
        Some((free, places[free]))
    }
    fn exitObjectViaDoor(w: &mut Now, this: Idx<Self>, newObj: Obj) {
        let (Some(me), Some((spot, place))) = (w.owner::<_, Object>(this), Self::freePlace(w, this)) else { return };
        // record him as taking this spot
        w[this].m_spawnPointOccupier[spot] = w.getID(newObj);
        let (at, layer) = (place.Get_Translation(), w[me].m_layer);
        // make sure the point is on the terrain
        let createPoint = Coord3D { x: at.X, y: at.Y, z: TerrainLogic_getLayerHeight(w, at.X, at.Y, layer) };
        setPosition(&mut w.be(newObj), &createPoint);
        setOrientation(&mut w.be(newObj), place.Get_Z_Rotation());
        Object_setLayer(&mut w.be(newObj), layer);
        Pathfinder_addObjectToPathfindMap(w, newObj);
        // You are stuck here, little man.
        Object_setDisabledUntil(w, newObj, DisabledType::DISABLED_HELD, object::FOREVER)
    }
}
