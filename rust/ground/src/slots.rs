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

//! Translated to Rust and changed: of TerrainLogic.cpp what others call.

use crate::{Bridge, TerrainLogic, update};

use math::basetype::Coord3D;
use object::*;
use world::{Now, W};

pub fn fill() {
    fn ground<'a>(w: &'a W) -> &'a TerrainLogic {
        w.the::<TerrainLogic>()
    }
    slots::TerrainLogic_update.fill(update);
    slots::TerrainLogic_getLayerHeight.fill(|w, x, y, layer| ground(w).getLayerHeight(w, x, y, layer));
    slots::TerrainLogic_getLayerHeightUnclipped.fill(|w, x, y, layer| ground(w).getLayerHeightUnclipped(w, x, y, layer));
    slots::TerrainLogic_isUnderwater.fill(|w, x, y| ground(w).isUnderwater(x, y));
    slots::TerrainLogic_getWaterHeight.fill(|w, x, y| ground(w).getWaterHandle(x, y).map_or(0.0, |it| ground(w).m_triggers[it].getWaterHeight()));
    slots::TerrainLogic_getGroundNormal.fill(|w, x, y| ground(w).m_map.getNormal(x, y));
    slots::TerrainLogic_getExtentIncludingBorder.fill(|w| ground(w).getExtentIncludingBorder());
    slots::TerrainLogic_getClosestWaypointOnPath.fill(|w, pos, label| {
        let ways = &ground(w).m_waypoints;
        ways.getClosestWaypointOnPath(pos, label).map(|at| ways.0[at].m_location)
    });
    slots::TerrainLogic_isCliffCell.fill(|w, x, y| ground(w).m_map.isCliffCell(x, y));
    slots::TerrainLogic_getHighestLayerForDestination.fill(|w, pos| ground(w).getHighestLayerForDestination(w, pos, false));
    slots::TerrainLogic_getLayerForDestination.fill(|w, pos| ground(w).getLayerForDestination(w, pos));
    slots::TerrainLogic_objectInteractsWithBridgeEnd.fill(|w, obj, layer| ground(w).objectInteractsWithBridgeEnd(w, obj, layer));
    slots::TerrainLogic_objectInteractsWithBridgeLayer
        .fill(|w, obj, layer, considerBridgeHealth| ground(w).objectInteractsWithBridgeLayer(w, obj, layer, considerBridgeHealth));
    slots::TerrainLogic_findClosestEdgePoint.fill(|w, to| ground(w).findClosestEdgePoint(to));
    slots::TerrainLogic_getExtent.fill(|w| ground(w).getExtent());
    slots::TerrainLogic_getExtentIncludingBorder.fill(|w| ground(w).getExtentIncludingBorder());
    slots::TerrainLogic_getMaximumPathfindExtent.fill(|w| ground(w).getMaximumPathfindExtent());
    slots::TerrainLogic_alignOnTerrain.fill(|w, angle, pos| Some(ground(w).alignOnTerrain(w, angle, pos, true).0));
    slots::TerrainLogic_isClearLineOfSight.fill(|w, pos, posOther| ground(w).m_map.isClearLineOfSight(pos, posOther));
    slots::TerrainLogic_getBridgeAttackPoints.fill(|w, bridge| ground(w).bridgeWithID(w.getID(bridge)).map(Bridge::getAttackPoints));
    slots::PolygonTrigger_pointInTrigger.fill(|w, area, pos| ground(w).pointInTrigger(area, pos));
    slots::PolygonTrigger_getCircle.fill(|w, area| {
        let area = ground(w).trigger(area)?;
        let center = area.getCenterPoint();
        Some((Coord3D { z: ground(w).getGroundHeight(center.x, center.y), ..center }, area.getRadius()))
    });
    slots::TerrainLogic_getWaypoint.fill(|w, id| {
        let all = &ground(w).m_waypoints;
        let way = &all.0[all.getWaypointByID(id)?];
        Some((way.m_location, way.m_links.iter().map(|link| all.0[*link as usize].m_id).collect()))
    });
    slots::TerrainLogic_getClosestWaypointOnPath.fill(|w, pos, label| {
        let all = &ground(w).m_waypoints;
        all.getClosestWaypointOnPath(pos, label).map(|way| all.0[way].m_location)
    });
    slots::TerrainLogic_flattenTerrain.fill(|w, building| {
        let (pos, angle, geom) = shapeOf(w, building);
        keepAltitudes(w);
        w.the_mut::<TerrainLogic>().flattenTerrain(&pos, angle, &geom)
    });
    slots::TerrainLogic_createCraterInTerrain.fill(|w, obj| {
        let (pos, _, geom) = shapeOf(w, obj);
        keepAltitudes(w);
        w.the_mut::<TerrainLogic>().createCraterInTerrain(&pos, &geom)
    })
}
/// A fault of the original: when the ground sinks, whoever stands on it and does not move counts as high above it as before. Else a hole on which its building rises again would be in the air, and no poison
/// would reach it.
fn keepAltitudes(w: &mut Now) {
    for it in w.the::<GameLogic>().objects.clone() {
        Object::keepAltitude(&mut w.be(it))
    }
}
fn shapeOf(w: &W, it: Obj) -> (math::basetype::Coord3D, Real, GeometryInfo) {
    (*w[it].getPosition(), w[it].getOrientation(), w[it].m_geometryInfo.clone())
}
