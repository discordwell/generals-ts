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

//! Translated to Rust and changed: of AIPathfind.cpp the way of an aircraft: it just jogs around tall buildings marked with KINDOF_AIRCRAFT_PATH_AROUND.

use crate::cells::CELL_OBSTACLE;
use crate::*;
use math::basetype::{Coord2D, Coord3D};

const GROUND: PathfindLayerEnum = PathfindLayerEnum::LAYER_GROUND;

fn node(m_pos: Coord3D) -> PathNode {
    PathNode { m_pos, m_layer: GROUND, ..Default::default() }
}

/// Create an aircraft path.
pub fn getAircraftPath(w: &W, to: &Coord3D) -> Path {
    // for now, quick path objects don't pathfind, generally airborne units
    // build a trivial one-node path containing destination, then avoid buildings.
    let me = w.me();
    let ai = w[me].m_ai.map(|ai| w.mine(ai));
    let avoidObject = ai.map_or(ObjectID::INVALID_ID, |ai| AIInterface::getBuildingToNotPathAround(w, ai.idx()));
    // If it is an aircraft that circles (like raptors & migs) we need to adjust the destination to one that doesn't clip buildings.
    let checkClips = ai.is_some_and(|ai| appearance(w, ai) == Some(LocomotorAppearance::LOCO_WINGS));
    let pos = *w[me].getPosition();
    let adjDest = if checkClips { circleClipsTallBuilding(w, &pos, to, 100.0).unwrap_or(*to) } else { *to };
    let mut nodes = vec![node(Coord3D { z: to.z, ..pos }), node(adjDest)];
    let mut cur = 0;
    for _ in 0..21 {
        if cur + 1 >= nodes.len() {
            break;
        }
        if let Some(corners) = segmentIntersectsTallBuilding(w, nodes[cur].m_pos, &mut nodes[cur + 1].m_pos, avoidObject) {
            nodes.splice(cur + 1..cur + 1, corners.map(node));
            cur += 2
        }
        cur += 1
    }
    for at in 1..nodes.len() {
        let next = nodes[at].m_pos;
        nodes[at - 1].m_nextOpti = Some(at as u32);
        nodes[at - 1].setNextOptimized(&next)
    }
    Path { m_nodes: nodes, m_isOptimized: true, m_cpopCountdown: Path_MAX_CPOP, ..Default::default() }
}

/// One goes around it, if one's player knows that it stands there.
fn isTall(w: &W, it: Obj) -> bool {
    let known = &w.the::<Pathfinder>().m_known;
    Object::isKindOf(w, it, KindOfType::KINDOF_AIRCRAFT_PATH_AROUND)
        && match known.viewerOf(Object::getPlayerIndex(w, w.me().idx())) {
            Viewer::Player(player) => known.knows(player, w.getID(it)),
            Viewer::Nobody => true,
        }
}
/// Three corners by which one gets around the building that stands on the line. If it stands where the line ends, the end is moved.
fn segmentIntersectsTallBuilding(w: &W, mut fromPos: Coord3D, to: &mut Coord3D, ignoreBuilding: ObjectID) -> Option<[Coord3D; 3]> {
    let pf = w.the::<Pathfinder>();
    let mut theTallBuilding = None;
    for _ in 0..2 {
        let toPos = *to;
        let isBlocked = pf.iterateCellsAlongLine(&fromPos, &toPos, GROUND, |_, cell, _, _| {
            if pf.m_cells.getType(cell) != CELL_OBSTACLE {
                return false;
            }
            let id = pf.m_cells.getObstacleID(cell);
            let tall = w.findObjectByID(id).filter(|it| id != ignoreBuilding && isTall(w, *it));
            theTallBuilding = tall.or(theTallBuilding);
            tall.is_some()
        });
        let Some(building) = theTallBuilding.filter(|_| isBlocked) else { continue };
        // see if toPos is inside the radius of the tall building.
        let bldgPos = *w[building].getPosition();
        let radius = w[building].m_geometryInfo.m_boundingCircleRadius + 2.0 * PATHFIND_CELL_SIZE_F;
        // To its edge, if it lies inside
        let moved = |pos: &Coord3D| {
            let mut delta = Coord2D { x: pos.x - bldgPos.x, y: pos.y - bldgPos.y };
            if delta.length() as f64 > radius as f64 * 0.98 {
                return None;
            }
            if (delta.length() as f64) < 0.1 {
                delta.x = 1.0
            }
            delta.normalize();
            Some(Coord3D { x: bldgPos.x + delta.x * radius, y: bldgPos.y + delta.y * radius, z: pos.z })
        };
        if let Some(pos) = moved(&toPos) {
            *to = pos;
            continue;
        }
        fromPos = moved(&fromPos).unwrap_or(fromPos);
        let middle = computeNormalRadialOffset(&fromPos, &toPos, &bldgPos, radius);
        let first = computeNormalRadialOffset(&fromPos, &middle, &bldgPos, radius);
        let last = computeNormalRadialOffset(&middle, &toPos, &bldgPos, radius);
        return Some([first, middle, last]);
    }
    None
}
/// Beside the building, on the side of it on which the line passes
fn computeNormalRadialOffset(from: &Coord3D, to: &Coord3D, objPos: &Coord3D, radius: Real) -> Coord3D {
    let (dx, dy) = (to.x - from.x, to.y - from.y);
    let (objDx, objDy) = (objPos.x - from.x, objPos.y - from.y);
    let crossProduct = dx * objDy - dy * objDx;
    let mut normal = if crossProduct > 0.0 { Coord3D { x: dy, y: -dx, z: 0.0 } } else { Coord3D { x: -dy, y: dx, z: 0.0 } };
    normal.normalize();
    Coord3D { x: objPos.x + normal.x * radius, y: objPos.y + normal.y * radius, z: objPos.z }
}
/// Where it has to go so that its circles around the place clip no building, or None if they clip none.
fn circleClipsTallBuilding(w: &W, from: &Coord3D, to: &Coord3D, circleRadius: Real) -> Option<Coord3D> {
    let around = |pos: &Coord3D| {
        getClosestObject(w, Around::Pos(*pos), circleRadius, DistanceCalculationType::FROM_BOUNDINGSPHERE_2D, |it| isTall(w, it)).map(|(it, _)| it)
    };
    let beside = |it: Obj, to: &Coord3D| {
        let radius = w[it].m_geometryInfo.m_boundingCircleRadius + 2.0 * PATHFIND_CELL_SIZE_F;
        computeNormalRadialOffset(from, to, w[it].getPosition(), circleRadius + radius)
    };
    let tallBuilding = around(to)?;
    let adjusted = beside(tallBuilding, to);
    Some(around(&adjusted).filter(|other| *other != tallBuilding).map_or(adjusted, |other| beside(other, &adjusted)))
}
