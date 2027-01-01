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

//! Translated to Rust and changed: of PartitionManager.cpp what others call.

use crate::areas::reactToTransformChange;
use crate::exact::makeDirty;
use crate::{
    PartitionManager, Shape, findPositionAround, geomCollidesWithGeom, handlePartitionCellMaintenance, registerObject, unRegisterObject, update, updatePlayer,
    values,
};
use enums::*;
use math::basetype::Coord3D;
use object::*;
use world::W;

pub fn fill() {
    slots::Object_reactToTransformChange.fill(reactToTransformChange);
    slots::PartitionManager_update.fill(update);
    slots::PartitionManager_registerObject.fill(registerObject);
    slots::PartitionManager_unRegisterObject.fill(unRegisterObject);
    slots::PartitionManager_updatePlayer.fill(updatePlayer);
    slots::PartitionManager_makeDirty.fill(|w, it| if w.isExact() { makeDirty(w, it, true) } else { handlePartitionCellMaintenance(w, it) });
    slots::PartitionManager_iterate.fill(|w, around, maxDist, dc, of, each| w.the::<PartitionManager>().iterate(w, around, maxDist, dc, of, each));
    slots::PartitionManager_closest.fill(|w, around, maxDist, dc, of, allow| w.the::<PartitionManager>().closest(w, around, maxDist, dc, of, allow));
    slots::PartitionManager_objectsInRange
        .fill(|w, pos, maxDist| iterateObjectsInRange(w, Around::Pos(*pos), maxDist, DistanceCalculationType::FROM_CENTER_2D, |_| true));
    slots::PartitionManager_doesCollide.fill(doesCollide);
    slots::PartitionManager_iteratePotentialCollisions.fill(iteratePotentialCollisions);
    slots::PartitionManager_geomCollidesWithGeom
        .fill(|_, pos1, geom1, angle1, pos2, geom2, angle2| geomCollidesWithGeom(&Shape::new(pos1, geom1, angle1), &Shape::new(pos2, geom2, angle2)));
    slots::PartitionManager_getGroundOrStructureHeight.fill(getGroundOrStructureHeight);

    fn manager<'a>(w: &'a mut Now) -> &'a mut PartitionManager {
        w.the_mut()
    }
    slots::PartitionManager_findPositionAround.fill(findPositionAround);
    slots::PartitionManager_highestTerrainAlongLine.fill(|w, from, to| w.the::<PartitionManager>().highestTerrainAlongLine(from, to));
    slots::PartitionManager_getMostValuableLocation.fill(values::getMostValuableLocation);
    slots::PartitionManager_getNearestGroupWithValue.fill(values::getNearestGroupWithValue);
    slots::TerrainLogic_setActiveBoundary.fill(values::setActiveBoundary);
    slots::Object_handlePartitionCellMaintenance.fill(handlePartitionCellMaintenance);
    slots::Object_onPartitionCellChange.fill(handlePartitionCellMaintenance);
    slots::Object_getShroudedStatus.fill(|w, it, player| w.the::<PartitionManager>().getShroudedStatus(w, it, player));
    slots::PartitionManager_manyLooks.fill(PartitionManager::manyLooks);
    slots::PartitionManager_doShroudReveal.fill(|w, pos, radius, players| manager(w).doShroudReveal(pos, radius, Players(players)));
    slots::PartitionManager_undoShroudReveal.fill(|w, pos, radius, players| manager(w).undoShroudReveal(pos, radius, Players(players)));
    slots::PartitionManager_doShroudCover.fill(|w, pos, radius, players| manager(w).doShroudCover(pos, radius, Players(players)));
    slots::PartitionManager_undoShroudCover.fill(|w, pos, radius, players| manager(w).undoShroudCover(pos, radius, Players(players)));
    slots::PartitionManager_revealMapForPlayer.fill(|w, player| manager(w).revealMapForPlayer(player));
    slots::PartitionManager_revealMapForPlayerPermanently.fill(|w, player| manager(w).revealMapForPlayerPermanently(player));
    slots::PartitionManager_undoRevealMapForPlayerPermanently.fill(|w, player| manager(w).undoRevealMapForPlayerPermanently(player));
    slots::PartitionManager_shroudMapForPlayer.fill(|w, player| manager(w).shroudMapForPlayer(player));
    slots::PartitionManager_getShroudStatusForPlayer.fill(|w, player, loc| {
        let (clear, explored) = w.the::<PartitionManager>().whoKnows(loc);
        if clear.has(player) {
            CellShroudStatus::CELLSHROUD_CLEAR
        } else if explored.has(player) {
            CellShroudStatus::CELLSHROUD_FOGGED
        } else {
            CellShroudStatus::CELLSHROUD_SHROUDED
        }
    })
}

/// just a little slop
pub(crate) const SLOP: Real = 1.1;

/// return the Objects that would collide with the given geometry.
fn iteratePotentialCollisions(w: &W, pos: &Coord3D, geom: &GeometryInfo, angle: Real, use2D: bool) -> Vec<Obj> {
    let dc = if use2D { DistanceCalculationType::FROM_BOUNDINGSPHERE_2D } else { DistanceCalculationType::FROM_BOUNDINGSPHERE_3D };
    let shape = Shape::new(pos, geom, angle);
    let all = iterateObjectsInRange(w, Around::Pos(*pos), geom.m_boundingSphereRadius * SLOP, dc, |it| geomCollidesWithGeom(&shape, &Shape::of(&w[it])));
    all.into_iter().map(|(it, _)| it).collect()
}
/// Whether `other` is one of those, for the place and the shape of `one`. The original passes 0 for the angle, as if he looked east, and its search goes by cells, of which something round that is no larger than one has only its own: so he can stand in it and is not found.
fn doesCollide(w: &W, one: Obj, other: Obj) -> bool {
    if w.isExact() {
        // The original searches for all whom he touches. When that happens inside of another search, that one passes by whoever was met here: a hunter does not see who stands right beside him.
        return iteratePotentialCollisions(w, w[one].getPosition(), &w[one].m_geometryInfo, 0.0, false).contains(&other);
    }
    let (pos, geom, his) = (w[one].getPosition(), &w[one].m_geometryInfo, &w[other]);
    let (maxDist, dc) = (geom.m_boundingSphereRadius * SLOP, DistanceCalculationType::FROM_BOUNDINGSPHERE_3D);
    geomCollidesWithGeom(&Shape::new(pos, geom, 0.0), &Shape::of(his))
        && w.the::<PartitionManager>().isRegistered(other)
        && distance(dc, pos, None, his.getPosition(), Some(&his.m_geometryInfo)).0 < maxDist * maxDist
}

fn getGroundOrStructureHeight(w: &W, x: Real, y: Real) -> Real {
    let ground = TerrainLogic_getLayerHeight(w, x, y, PathfindLayerEnum::LAYER_GROUND);
    // scan all objects in the radius of our extent and find the tallest height among them
    const RANGE: Real = 1.0;
    let isStructure = |it: Obj| Object::isKindOf(w, it, KindOfType::KINDOF_STRUCTURE);
    let all = iterateObjectsInRange(w, Around::Pos(Coord3D { x, y, z: ground }), RANGE, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, isStructure);
    ground
        + all
            .iter()
            .map(|(it, _)| w[*it].m_geometryInfo.getMaxHeightAbovePosition())
            .fold(0.0, |tallest, height| if height > tallest { height } else { tallest })
}
