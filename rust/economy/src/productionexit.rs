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

//! Translated to Rust and changed: what QueueProductionExitUpdate.cpp, DefaultProductionExitUpdate.cpp and SupplyCenterProductionExitUpdate.cpp have in common: points of a building in the world, and how somebody new stands there.

use enums::*;
use math::basetype::Coord3D;
use math::matrix3d::Matrix3D;
use object::*;
use world::{Idx, Now};

/// A point that the INI file says relative to the building, in the world
pub fn placeOf(w: &W, building: Obj, point: &Coord3D) -> Coord3D {
    let at = Matrix3D::Transform_Vector(w[building].getTransformMatrix(), &vector(point));
    Coord3D { x: at.X, y: at.Y, z: at.Z }
}
/// The place in front of the door. `offset`: two cells further, so that the next one has room behind him
pub fn naturalRallyPoint(w: &W, building: Obj, point: &Coord3D, offset: bool) -> Coord3D {
    let mut p = vector(point);
    if offset {
        let mut further = p;
        further.Normalize();
        p += further * (2.0 * PATHFIND_CELL_SIZE_F)
    }
    placeOf(w, building, &Coord3D { x: p.X, y: p.Y, z: p.Z })
}
/// He is there, looks where the building looks, and the path finder knows him.
pub fn putInto(w: &mut Now, newObj: Obj, at: &Coord3D, angle: Real) {
    let mut him = w.be(newObj);
    setPosition(&mut him, at);
    setOrientation(&mut him, angle);
    Pathfinder_addObjectToPathfindMap(w, newObj)
}
/// To a player's rally point, or as near as he can stand there. Whoever does not drive or walk goes on from the door by himself.
pub fn withRallyPoint(w: &mut Now, newObj: Obj, path: &mut Vec<Coord3D>, rallyPoint: Coord3D) {
    let mut w = w.be(newObj);
    let Some(ai) = w[newObj].m_ai.map(|ai| w.mine(ai)) else { return };
    let mut to = rallyPoint;
    if AIUpdateInterface::isDoingGroundMovement(&w, ai) {
        let set = AIUpdateInterface::getLocomotorSet(&w, ai);
        if Pathfinder_adjustDestination(&mut w, set, &mut to, None) {
            path.push(to)
        }
    }
}
pub fn sendOut(w: &mut Now, newObj: Obj, path: Vec<Coord3D>, building: Obj) {
    let mut w = w.be(newObj);
    if let Some(ai) = w[newObj].m_ai.map(|ai| w.mine(ai)) {
        AIUpdateInterface::aiFollowExitProductionPath(&mut w, ai, path, Some(building), CommandSourceType::CMD_FROM_AI)
    }
}
/// TerrainLogic::getGroundHeight
pub fn getGroundHeight(w: &W, x: Real, y: Real) -> Real {
    TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND)
}
/// Object::isUsingAirborneLocomotor, for the one whose turn it is: does he fly?
pub fn isUsingAirborneLocomotor(w: &W) -> bool {
    let ai = w[w.me()].m_ai.map(|ai| w.mine(ai));
    let air = LocomotorSurfaceType::LOCOMOTORSURFACE_AIR.0 as u32;
    ai.and_then(|ai| AIUpdateInterface::getCurLocomotor(w, ai)).is_some_and(|loco| rules(w).TheLocomotorStore[loco.m_template].m_surfaces & air != 0)
}
/// Whose module it is
pub fn buildingOf(w: &W, this: Idx<BehaviorModule>) -> Obj {
    w.owner(this).unwrap_or_else(|| unreachable!("a module without an object"))
}

use ai::AIUpdateInterfaceMembers;
